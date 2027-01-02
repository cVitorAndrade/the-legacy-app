import {
  extractFullMatchPolicy,
  type ContractMatchRegistrationMethod,
  type MatchConflictScope,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  MatchConflict,
  type ConflictDiscrepancyItem,
} from '../../../domain/entities/match-conflict.entity';
import {
  MatchReport,
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../../domain/entities/match-report.entity';
import { Match } from '../../../domain/entities/match.entity';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import { compareMatchReportsThreeLayers } from '../../../domain/services/match-comparison.service';
import {
  canActorContestPendingReport,
  type MatchPermissionTarget,
} from '../../../domain/services/match-permissions.policy';
import { validateMatchReportSubmission } from '../../../domain/services/match-report-validator.service';
import { isMatchDeadlineExpired } from '../../../domain/services/round-timeline.service';
import {
  MatchActionForbiddenError,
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
  buildKnockoutLegContext,
  validatePendingAttachmentsForActor,
} from '../../services/match-context-helper';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

export interface OpenMatchConflictRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedVersion: number;
  readonly idempotencyKey: string;
  readonly reason: string;
  /** Quando o técnico contesta apenas campos opcionais (Layer 2) do complemento recebido. */
  readonly scopeOverride?: MatchConflictScope;
  /** Relato alternativo opcional do adversário (validado integralmente quando informado). */
  readonly counterReport?: {
    readonly homeScore: number;
    readonly awayScore: number;
    readonly penaltiesHome?: number | null;
    readonly penaltiesAway?: number | null;
    readonly wentToExtraTime?: boolean;
    readonly events?: readonly ProposedMatchEventInput[];
    readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
    readonly motmPlayerId?: string | null;
    readonly technicalStats?: JsonObject | null;
    readonly note?: string | null;
    readonly method: ContractMatchRegistrationMethod;
    readonly attachmentIds?: readonly string[];
  };
  readonly ipAddress?: string | null;
}

export interface OpenMatchConflictResponse {
  readonly conflictId: string;
  readonly matchId: string;
  readonly scope: MatchConflictScope;
  readonly counterReportId: string | null;
  readonly discrepancies: readonly ConflictDiscrepancyItem[];
  readonly version: number;
}

/**
 * Regra: MAT-RPT-01, MAT-AUT-01 (A18-03)
 * Abre conflito de arbitragem sobre uma súmula pendente (`pending_approval`):
 * - Exige `canActorContestPendingReport` (proíbe autor abrir conflito contra a própria súmula);
 * - Valida integralmente `counterReport` com `validateMatchReportSubmission` (sem aceitar dados inválidos).
 */
@Injectable()
export class OpenMatchConflictUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: OpenMatchConflictRequest,
  ): Promise<OpenMatchConflictResponse> {
    const trimmedReason = request.reason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 1000) {
      throw new MatchReportValidationFailedError(
        'Informe um motivo de contestação entre 3 e 1000 caracteres.',
      );
    }

    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let matchForTimer: Match | null = null;

    const response = await this.transactionManager.execute(async () => {
      // Regra: consistencia-e-concorrencia — checa replay idempotente ANTES do lock/versão (igual a SubmitMatchReportUseCase)
      const idempotencyKey = request.idempotencyKey.trim();
      if (idempotencyKey.length > 0) {
        const dup = await this.matchRepository.findReportByIdempotencyKey(
          request.federationId,
          idempotencyKey,
        );
        if (dup) {
          const [currentMatch, existingOpen] = await Promise.all([
            this.matchRepository.findById(
              request.federationId,
              request.matchId,
            ),
            this.conflictRepository.findOpenByMatch(
              request.federationId,
              request.matchId,
            ),
          ]);
          if (
            dup.matchId === request.matchId &&
            dup.submittedByUserId === request.actorUserId &&
            currentMatch &&
            existingOpen
          ) {
            return {
              conflictId: existingOpen.id,
              matchId: currentMatch.id,
              scope: existingOpen.scope,
              counterReportId: dup.id,
              discrepancies: existingOpen.discrepancies,
              version: currentMatch.version,
            };
          }
          throw new MatchIdempotencyConflictError(idempotencyKey);
        }
      }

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
          'Somente partidas com súmula pendente podem ser contestadas.',
        );
      }

      const [seasons, round, reports, roster, tiesMap, tieMatches] =
        await Promise.all([
          this.federationReadPort.listSeasonsByFederation(request.federationId),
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
          this.federationReadPort.listKnockoutTiesBySeason(
            request.federationId,
            match.seasonId,
          ),
          match.knockoutTieId
            ? this.matchRepository.listByKnockoutTie(
                request.federationId,
                match.knockoutTieId,
              )
            : Promise.resolve([]),
        ]);

      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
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
      const reportBeingContested = complementReport ?? primaryReport;

      if (!primaryReport || !reportBeingContested) {
        throw new MatchStatusInvalidError(
          'Nenhuma súmula pendente encontrada para contestar.',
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
        primaryReportSubmittedByClubId: reportBeingContested.submittedByClubId,
        primaryReportSubmittedByUserId: reportBeingContested.submittedByUserId,
        hasComplementSubmitted: match.complementSubmittedAt !== null,
      };

      // Regra: MAT-RPT-01 (A18-03) — impede o próprio autor de contestar sua própria súmula
      if (!canActorContestPendingReport(actor, target)) {
        throw new MatchActionForbiddenError(
          'Somente o clube adversário pode contestar a súmula pendente.',
        );
      }

      // Regra: MAT-RPT-01 (A18-03) — escopo derivado estritamente pelo servidor (ignora `scopeOverride` inseguro do cliente)
      let counterReport: MatchReport | null = null;
      let scope: MatchConflictScope =
        complementReport !== null ? 'layer2' : 'layer1';
      let discrepancies: ConflictDiscrepancyItem[] = [
        {
          layer: scope,
          field: 'contest',
          summary: trimmedReason,
        },
      ];

      if (request.counterReport) {
        const pendingAttachments = await validatePendingAttachmentsForActor({
          matchRepository: this.matchRepository,
          federationId: request.federationId,
          matchId: match.id,
          actorUserId: request.actorUserId,
          attachmentIds: request.counterReport.attachmentIds ?? [],
        });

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
        const knockoutContext = buildKnockoutLegContext({
          match,
          tie: match.knockoutTieId
            ? (tiesMap.get(match.knockoutTieId) ?? null)
            : null,
          tieMatches,
        });

        // Regra: A18-03 — sempre valida `counterReport` na borda de domínio!
        const validation = validateMatchReportSubmission({
          policy,
          homeClubId: match.homeClubId,
          awayClubId: match.awayClubId,
          homeScore: request.counterReport.homeScore,
          awayScore: request.counterReport.awayScore,
          penaltiesHome: request.counterReport.penaltiesHome ?? null,
          penaltiesAway: request.counterReport.penaltiesAway ?? null,
          wentToExtraTime: request.counterReport.wentToExtraTime ?? false,
          isWalkoverRequest: false,
          walkoverWinnerSide: null,
          proposedEvents: request.counterReport.events ?? [],
          proposedAppearances: request.counterReport.appearances ?? null,
          motmPlayerId: request.counterReport.motmPlayerId ?? null,
          hasTechnicalStats:
            request.counterReport.technicalStats !== undefined &&
            request.counterReport.technicalStats !== null &&
            Object.keys(request.counterReport.technicalStats).length > 0,
          linkedAttachmentScreenTypes: pendingAttachments.map(
            (a) => a.screenType,
          ),
          requireProofForActor: true,
          homeRosterPlayerIds: homeRosterIds,
          awayRosterPlayerIds: awayRosterIds,
          knockoutContext,
        });
        if (!validation.valid) {
          throw new MatchReportValidationFailedError(
            validation.issues[0]?.message ??
              'Dados inválidos na contrassúmula enviada.',
            { issues: validation.issues },
          );
        }

        counterReport = new MatchReport(
          {
            federationId: request.federationId,
            seasonId: season.id,
            matchId: match.id,
            submittedByUserId: request.actorUserId,
            submittedByClubId: actor.clubId,
            reportRole: 'counter',
            homeScore: request.counterReport.homeScore,
            awayScore: request.counterReport.awayScore,
            penaltiesHome: request.counterReport.penaltiesHome ?? null,
            penaltiesAway: request.counterReport.penaltiesAway ?? null,
            proposedEvents: validation.normalizedEvents,
            proposedAppearances: request.counterReport.appearances ?? null,
            motmPlayerId: request.counterReport.motmPlayerId ?? null,
            technicalStatsJson: request.counterReport.technicalStats ?? null,
            note: request.counterReport.note ?? trimmedReason,
            isWalkoverRequest: false,
            walkoverWinnerSide: null,
            method: request.counterReport.method,
            idempotencyKey,
            submittedAt: now,
            createdAt: now,
          },
          this.random.uuid(),
        );
        await this.matchRepository.createReport(counterReport);

        if (pendingAttachments.length > 0) {
          await this.matchRepository.linkAttachmentsToReport({
            federationId: request.federationId,
            matchId: match.id,
            reportId: counterReport.id,
            attachmentIds: pendingAttachments.map((a) => a.id),
            updatedAt: now,
          });
        }

        const comparison = compareMatchReportsThreeLayers({
          policy,
          primary: reportBeingContested,
          secondary: counterReport,
        });
        if (complementReport === null && comparison.conflictScope) {
          scope = comparison.conflictScope;
        }
        if (comparison.discrepancies.length > 0) {
          discrepancies = comparison.discrepancies;
        }
      }

      // Quando Clube A contesta complemento de B sem counterReport, preserva primaryReport como o relato do Clube A!
      const opponentReport =
        counterReport ??
        (complementReport !== null && primaryReport !== reportBeingContested
          ? primaryReport
          : null);

      const homeReportId =
        reportBeingContested.submittedByClubId === match.homeClubId
          ? reportBeingContested.id
          : opponentReport?.submittedByClubId === match.homeClubId
            ? opponentReport.id
            : null;
      const awayReportId =
        reportBeingContested.submittedByClubId === match.awayClubId
          ? reportBeingContested.id
          : opponentReport?.submittedByClubId === match.awayClubId
            ? opponentReport.id
            : null;

      const conflict = new MatchConflict(
        {
          federationId: request.federationId,
          seasonId: season.id,
          matchId: match.id,
          scope,
          homeReportId,
          awayReportId,
          openedByUserId: request.actorUserId,
          openedByClubId: actor.clubId,
          reason: trimmedReason,
          discrepancies,
          status: 'open',
          openedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );
      await this.conflictRepository.create(conflict);

      const conflictMatch = match.withUpdate({
        status: 'conflict',
        autoApprovalAt: null,
        updatedAt: now,
      });
      const saved = await this.matchRepository.saveWithOptimisticLock(
        conflictMatch,
        match.version,
      );
      if (!saved) throw new MatchVersionConflictError();
      matchForTimer = conflictMatch;

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'MATCH_CONFLICT_OPENED',
        entityType: 'MatchConflict',
        entityId: conflict.id,
        after: {
          matchId: match.id,
          scope: conflict.scope,
          reason: trimmedReason,
          discrepanciesCount: discrepancies.length,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        conflictId: conflict.id,
        matchId: conflictMatch.id,
        scope: conflict.scope,
        counterReportId: counterReport?.id ?? null,
        discrepancies: conflict.discrepancies,
        version: conflictMatch.version,
      };
    });

    if (matchForTimer) {
      await this.orchestrator.scheduleMatchAutoApprovalPostCommit(
        matchForTimer,
      );
    }

    return response;
  }
}
