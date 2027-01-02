import {
  extractFullMatchPolicy,
  type ContractMatchOutcomeKind,
  type ContractMatchStatus,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  MatchReport,
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../../domain/entities/match-report.entity';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import { Match } from '../../../domain/entities/match.entity';
import {
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import { applyLayer2ComplementToPrimaryReport } from '../../../domain/services/match-comparison.service';
import { validateMatchReportSubmission } from '../../../domain/services/match-report-validator.service';
import {
  canActorComplementPendingReport,
  canActorConfirmPendingReport,
  isActorParticipantInMatch,
  isMatchAdminRole,
  type MatchPermissionTarget,
} from '../../../domain/services/match-permissions.policy';
import { isMatchDeadlineExpired } from '../../../domain/services/round-timeline.service';
import {
  MatchActionForbiddenError,
  MatchComplementAlreadySubmittedError,
  MatchFederationNotFoundError,
  MatchIdempotencyConflictError,
  MatchNotFoundError,
  MatchReportValidationFailedError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
  MatchVersionConflictError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import {
  buildOfficialAppearancesFromProposed,
  buildOfficialEventsFromProposed,
  validatePendingAttachmentsForActor,
} from '../../services/match-context-helper';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

const HOUR_MS = 60 * 60 * 1000;

export interface ConfirmMatchReportRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedVersion: number;
  readonly idempotencyKey?: string;
  readonly mode: 'confirm' | 'confirm_and_complement';
  readonly complement?: {
    readonly events?: readonly ProposedMatchEventInput[];
    readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
    readonly motmPlayerId?: string | null;
    readonly technicalStats?: JsonObject | null;
    readonly note?: string | null;
    readonly attachmentIds?: readonly string[];
  };
  readonly ipAddress?: string | null;
}

export interface ConfirmMatchReportResponse {
  readonly matchId: string;
  readonly status: ContractMatchStatus;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly autoApprovalAt: string | null;
  readonly complementSubmitted: boolean;
  readonly complementedFields: string[];
  readonly version: number;
  readonly irregularSuspendedPlayerIds: string[];
}

/**
 * Regra: MAT-RPT-01, MAT-PRZ-01, MAT-AUT-01 (A18-02, A18-03)
 * - `confirm`: homologa a súmula pendente (adversário sob `auto_timed`, ou `owner`/`admin` sob `manual`/terceiros; bloqueia auto-homologação da própria súmula);
 * - `confirm_and_complement`: fluxo 1× travando Layer 1, complementando Layer 2 com autoria por campo e devolvendo em janela única de `autoApprovalHours` (ou fila `manual`).
 */
@Injectable()
export class ConfirmMatchReportUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: ConfirmMatchReportRequest,
  ): Promise<ConfirmMatchReportResponse> {
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let matchForTimer: Match | null = null;
    let nextRoundToSchedule: MatchRound | null = null;

    const result = await this.transactionManager.execute(async () => {
      const match = await this.matchRepository.lockMatchForUpdate(
        request.federationId,
        request.matchId,
      );
      if (!match) {
        throw new MatchNotFoundError(request.matchId);
      }
      if (match.version !== request.expectedVersion) {
        throw new MatchVersionConflictError();
      }
      if (match.status !== 'pending_approval') {
        throw new MatchStatusInvalidError(
          'Somente partidas aguardando confirmação podem ser confirmadas ou complementadas.',
        );
      }

      const [seasons, competitions, clubs, round, reports, roster] =
        await Promise.all([
          this.federationReadPort.listSeasonsByFederation(request.federationId),
          this.federationReadPort.listSeasonCompetitions(
            request.federationId,
            match.seasonId,
          ),
          this.federationReadPort.listSeasonClubs(
            request.federationId,
            match.seasonId,
          ),
          match.competitionRoundId
            ? this.roundRepository.findById(
                request.federationId,
                match.competitionRoundId,
              )
            : Promise.resolve(null),
          this.matchRepository.findReportsByMatch(
            request.federationId,
            match.id,
          ),
          this.federationReadPort.listSeasonClubPlayers(
            request.federationId,
            match.seasonId,
            [match.homeClubId, match.awayClubId],
          ),
        ]);

      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }
      const competition = competitions.find(
        (c) => c.id === match.competitionId,
      );
      if (!competition) {
        throw new MatchNotFoundError(request.matchId);
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const primaryReport =
        reports.find((r) => r.reportRole === 'primary') ?? reports[0] ?? null;
      const complementReport =
        reports.find((r) => r.reportRole === 'complement') ?? null;
      const activeReport = complementReport ?? primaryReport;
      if (!primaryReport || !activeReport) {
        throw new MatchStatusInvalidError(
          'Nenhuma súmula pendente encontrada para esta partida.',
        );
      }

      const now = this.clock.now();
      const actor = {
        userId: request.actorUserId,
        role: request.actorRole,
        clubId: request.actorClubId,
      };
      const target: MatchPermissionTarget = {
        homeClubId: match.homeClubId,
        awayClubId: match.awayClubId,
        status: match.status,
        isKnockout: match.isKnockout,
        roundIsOpen: round === null || round.isOpenForPlay,
        isDeadlineExpired: isMatchDeadlineExpired(round, now),
        primaryReportSubmittedByClubId: activeReport.submittedByClubId,
        primaryReportSubmittedByUserId: activeReport.submittedByUserId,
        hasComplementSubmitted: match.complementSubmittedAt !== null,
      };

      // =========================================================================
      // FLUXO 1x "Confirmar e complementar" (Layer 1 travado, Layer 2 complementado)
      // =========================================================================
      if (request.mode === 'confirm_and_complement') {
        if (match.complementSubmittedAt !== null || complementReport !== null) {
          throw new MatchComplementAlreadySubmittedError();
        }
        if (primaryReport.isWalkoverRequest) {
          throw new MatchReportValidationFailedError(
            'Não é possível complementar estatísticas em um pedido de W.O.',
          );
        }
        if (!canActorComplementPendingReport(actor, target)) {
          throw new MatchActionForbiddenError(
            'Somente o técnico adversário pode enviar um complemento opcional sobre a súmula primária.',
          );
        }

        const idempotencyKey =
          request.idempotencyKey?.trim() ||
          `complement:${request.federationId}:${match.id}:${request.actorUserId}`;
        const existingByKey =
          await this.matchRepository.findReportByIdempotencyKey(
            request.federationId,
            idempotencyKey,
          );
        if (existingByKey) {
          throw new MatchIdempotencyConflictError(idempotencyKey);
        }

        const applied = applyLayer2ComplementToPrimaryReport({
          policy,
          primary: primaryReport,
          complement: {
            events: request.complement?.events,
            appearances: request.complement?.appearances,
            motmPlayerId: request.complement?.motmPlayerId,
            technicalStatsJson: request.complement?.technicalStats,
          },
        });
        if (!applied.ok) {
          throw new MatchReportValidationFailedError(
            applied.errorMessage ?? 'Complemento inválido para Layer 2.',
          );
        }

        // Regra: MAT-RPT-01, MAT-EVT-01, PLT-TEN-01 — revalida elenco, gol contra adversário, MOTM e appearances completos no domínio
        const homeRosterIds = new Set(
          roster
            .filter((p) => p.clubId === match.homeClubId)
            .map((p) => p.playerId),
        );
        const awayRosterIds = new Set(
          roster
            .filter((p) => p.clubId === match.awayClubId)
            .map((p) => p.playerId),
        );
        const mergedValidation = validateMatchReportSubmission({
          policy,
          homeClubId: match.homeClubId,
          awayClubId: match.awayClubId,
          homeScore: primaryReport.homeScore,
          awayScore: primaryReport.awayScore,
          penaltiesHome: primaryReport.penaltiesHome,
          penaltiesAway: primaryReport.penaltiesAway,
          wentToExtraTime: match.outcomeKind === 'extra_time',
          isWalkoverRequest: false,
          walkoverWinnerSide: null,
          proposedEvents: applied.mergedEvents,
          proposedAppearances: applied.mergedAppearances,
          motmPlayerId: applied.mergedMotmPlayerId,
          hasTechnicalStats: applied.mergedTechnicalStats !== null,
          linkedAttachmentScreenTypes: [],
          requireProofForActor: false,
          homeRosterPlayerIds: homeRosterIds,
          awayRosterPlayerIds: awayRosterIds,
          knockoutContext: null,
        });
        if (!mergedValidation.valid) {
          throw new MatchReportValidationFailedError(
            mergedValidation.issues[0]?.message ??
              'Complemento inválido: jogadores, notas ou eventos violam as regras da partida.',
            { issues: mergedValidation.issues },
          );
        }

        const pendingAttachments = await validatePendingAttachmentsForActor({
          matchRepository: this.matchRepository,
          federationId: request.federationId,
          matchId: match.id,
          actorUserId: request.actorUserId,
          attachmentIds: request.complement?.attachmentIds ?? [],
        });

        const newComplementReport = new MatchReport(
          {
            federationId: request.federationId,
            seasonId: season.id,
            matchId: match.id,
            submittedByUserId: request.actorUserId,
            submittedByClubId: actor.clubId,
            reportRole: 'complement',
            homeScore: primaryReport.homeScore,
            awayScore: primaryReport.awayScore,
            penaltiesHome: primaryReport.penaltiesHome,
            penaltiesAway: primaryReport.penaltiesAway,
            proposedEvents: applied.mergedEvents,
            proposedAppearances: applied.mergedAppearances,
            motmPlayerId: applied.mergedMotmPlayerId,
            technicalStatsJson: applied.mergedTechnicalStats,
            note: request.complement?.note ?? null,
            isWalkoverRequest: false,
            walkoverWinnerSide: null,
            method: primaryReport.method,
            idempotencyKey,
            submittedAt: now,
            createdAt: now,
          },
          this.random.uuid(),
        );
        await this.matchRepository.createReport(newComplementReport);

        if (pendingAttachments.length > 0) {
          await this.matchRepository.linkAttachmentsToReport({
            federationId: request.federationId,
            matchId: match.id,
            reportId: newComplementReport.id,
            attachmentIds: pendingAttachments.map((a) => a.id),
            updatedAt: now,
          });
        }

        // Regra: MAT-RPT-01 — devolve em janela única de `autoApprovalHours` (ou fila `manual`)
        const autoApprovalAt =
          policy.approvalMode === 'auto_timed'
            ? new Date(now.getTime() + policy.autoApprovalHours * HOUR_MS)
            : null;
        const updatedMatch = match.withUpdate({
          status: 'pending_approval',
          autoApprovalAt,
          complementSubmittedAt: now,
          complementSubmittedByUserId: request.actorUserId,
          motmPlayerId: applied.mergedMotmPlayerId,
          technicalStatsJson: applied.mergedTechnicalStats,
          updatedAt: now,
        });
        const saved = await this.matchRepository.saveWithOptimisticLock(
          updatedMatch,
          match.version,
        );
        if (!saved) throw new MatchVersionConflictError();
        matchForTimer = updatedMatch;

        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          action: 'MATCH_REPORT_COMPLEMENTED',
          entityType: 'Match',
          entityId: match.id,
          after: {
            complementReportId: newComplementReport.id,
            complementedFields: applied.complementedFields,
            primaryReportAuthorUserId: primaryReport.submittedByUserId,
            complementAuthorUserId: request.actorUserId,
          },
          ipAddress: request.ipAddress ?? null,
        });

        return {
          matchId: updatedMatch.id,
          status: 'pending_approval' as ContractMatchStatus,
          outcomeKind: updatedMatch.outcomeKind,
          autoApprovalAt: autoApprovalAt?.toISOString() ?? null,
          complementSubmitted: true,
          complementedFields: applied.complementedFields,
          version: updatedMatch.version,
          irregularSuspendedPlayerIds: [],
        };
      }

      // =========================================================================
      // FLUXO "Confirmar como está" (Homologação oficial)
      // =========================================================================
      if (!canActorConfirmPendingReport(policy, actor, target)) {
        throw new MatchActionForbiddenError(
          policy.approvalMode === 'manual'
            ? 'Esta federação exige aprovação administrativa manual para homologar partidas.'
            : 'Você não tem permissão para confirmar esta súmula (ou não pode auto-homologar sua própria súmula).',
        );
      }

      const outcomeKind: ContractMatchOutcomeKind =
        activeReport.isWalkoverRequest
          ? activeReport.walkoverWinnerSide === 'away'
            ? 'wo_away'
            : 'wo_home'
          : activeReport.penaltiesHome !== null
            ? 'penalties'
            : match.outcomeKind;

      const confirmed = match.withUpdate({
        homeScore: activeReport.homeScore,
        awayScore: activeReport.awayScore,
        penaltiesHome: activeReport.penaltiesHome,
        penaltiesAway: activeReport.penaltiesAway,
        outcomeKind,
        status: 'confirmed',
        registrationMethod: activeReport.method,
        autoApprovalAt: null,
        confirmedAt: now,
        motmPlayerId: activeReport.isWalkoverRequest
          ? null
          : activeReport.motmPlayerId,
        technicalStatsJson: activeReport.isWalkoverRequest
          ? null
          : activeReport.technicalStatsJson,
        updatedAt: now,
      });

      const saved = await this.matchRepository.saveWithOptimisticLock(
        confirmed,
        match.version,
      );
      if (!saved) throw new MatchVersionConflictError();

      const officialEvents = activeReport.isWalkoverRequest
        ? []
        : buildOfficialEventsFromProposed({
            federationId: request.federationId,
            seasonId: season.id,
            matchId: match.id,
            proposedEvents: activeReport.proposedEvents,
            now,
            generateId: () => this.random.uuid(),
          });
      await this.matchRepository.replaceEventsForMatch(
        request.federationId,
        match.id,
        officialEvents,
      );

      const officialAppearances = activeReport.isWalkoverRequest
        ? []
        : buildOfficialAppearancesFromProposed({
            federationId: request.federationId,
            seasonId: season.id,
            matchId: match.id,
            proposedAppearances: activeReport.proposedAppearances,
            motmPlayerId: activeReport.motmPlayerId,
            now,
            generateId: () => this.random.uuid(),
          });
      await this.matchRepository.replaceAppearancesForMatch(
        request.federationId,
        match.id,
        officialAppearances,
      );

      const clubsById = new Map(clubs.map((c) => [c.id, c]));
      const effects = await this.orchestrator.applyConfirmedMatchEffectsInTx({
        federationId: request.federationId,
        season,
        competition,
        policy,
        match: confirmed,
        events: officialEvents,
        appearances: officialAppearances,
        clubsById,
        settlementRevision: 1,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
      });
      nextRoundToSchedule = effects.nextRoundOpened;
      matchForTimer = confirmed;

      const confirmedByThirdPartyAdmin =
        isMatchAdminRole(request.actorRole) &&
        !isActorParticipantInMatch(actor, match);

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'MATCH_CONFIRMED',
        entityType: 'Match',
        entityId: match.id,
        after: {
          mode: confirmedByThirdPartyAdmin
            ? 'admin_confirmed'
            : 'opponent_confirmed',
          homeScore: confirmed.homeScore,
          awayScore: confirmed.awayScore,
          outcomeKind: confirmed.outcomeKind,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        matchId: confirmed.id,
        status: 'confirmed' as ContractMatchStatus,
        outcomeKind: confirmed.outcomeKind,
        autoApprovalAt: null,
        complementSubmitted: false,
        complementedFields: [],
        version: confirmed.version,
        irregularSuspendedPlayerIds: effects.irregularSuspendedPlayerIds,
      };
    });

    if (matchForTimer) {
      await this.orchestrator.scheduleMatchAutoApprovalPostCommit(
        matchForTimer,
      );
    }
    if (nextRoundToSchedule) {
      await this.orchestrator.scheduleRoundTimersPostCommit(
        nextRoundToSchedule,
      );
    }

    return result;
  }
}
