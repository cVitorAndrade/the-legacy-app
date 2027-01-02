import {
  extractFullMatchPolicy,
  type ContractMatchOutcomeKind,
  type MatchConflictVerdict,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../../domain/entities/match-report.entity';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import {
  MatchConflictRepository,
  MatchRepository,
} from '../../../domain/repositories/match.repository';
import { MatchReport } from '../../../domain/entities/match-report.entity';
import { compareMatchReportsThreeLayers } from '../../../domain/services/match-comparison.service';
import { evaluateConflictArbitrationEligibility } from '../../../domain/services/match-permissions.policy';
import { validateMatchReportSubmission } from '../../../domain/services/match-report-validator.service';
import {
  MatchActionForbiddenError,
  MatchConflictNotFoundError,
  MatchConflictOfInterestError,
  MatchConflictVerdictForbiddenError,
  MatchFederationNotFoundError,
  MatchNotFoundError,
  MatchReportValidationFailedError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
  MatchVersionConflictError,
  MatchWalkoverForbiddenError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import {
  buildKnockoutLegContext,
  buildOfficialAppearancesFromProposed,
  buildOfficialEventsFromProposed,
  countNeutralArbitratorsForMatch,
} from '../../services/match-context-helper';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

export interface ResolveMatchConflictRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly conflictId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedMatchVersion: number;
  readonly expectedConflictVersion: number;
  readonly verdict: MatchConflictVerdict;
  readonly justification: string;
  /** Usado quando `verdict === 'custom_score'` (ou para editar complementos em Layer 2). */
  readonly customScore?: {
    readonly homeScore: number;
    readonly awayScore: number;
    readonly penaltiesHome?: number | null;
    readonly penaltiesAway?: number | null;
    readonly wentToExtraTime?: boolean;
    readonly events?: readonly ProposedMatchEventInput[];
    readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
    readonly motmPlayerId?: string | null;
    readonly technicalStats?: JsonObject | null;
  };
  readonly ipAddress?: string | null;
}

export interface ResolveMatchConflictResponse {
  readonly conflictId: string;
  readonly matchId: string;
  readonly verdict: MatchConflictVerdict;
  readonly isSelfArbitration: boolean;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly version: number;
  readonly irregularSuspendedPlayerIds: string[];
}

/**
 * Regra: MAT-AUT-01, MAT-RPT-01, MAT-WO-01 (A18-02, A18-09, Decisões D1 e D2)
 * Sala de Arbitragem de Conflitos:
 * - Bloqueia conflito de interesse de `commissioner`/`admin` (destravando apenas `owner` único com `isSelfArbitration: true`);
 * - Restringe `commissioner` a vereditos esportivos (`accept_home`, `accept_away`, `custom_score`, `homologate_without_complement`);
 * - `custom_score` permite editar eventos, pênaltis, MOTM e notas/appearances completos;
 * - Conflito exclusivo de Layer 2 trava Layer 1 e oferece `homologate_without_complement`;
 * - Bloqueia `wo_double` em `KNOCKOUT` e limpa `technicalStats`/`motm`/`appearances` em qualquer W.O.
 */
@Injectable()
export class ResolveMatchConflictUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: ResolveMatchConflictRequest,
  ): Promise<ResolveMatchConflictResponse> {
    const trimmedJustification = request.justification.trim();
    if (trimmedJustification.length < 3 || trimmedJustification.length > 1000) {
      throw new MatchReportValidationFailedError(
        'Informe uma justificativa de arbitragem entre 3 e 1000 caracteres.',
      );
    }

    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let nextRoundToSchedule: MatchRound | null = null;

    const response = await this.transactionManager.execute(async () => {
      const [match, conflict] = await Promise.all([
        this.matchRepository.lockMatchForUpdate(
          request.federationId,
          request.matchId,
        ),
        this.conflictRepository.findById(
          request.federationId,
          request.conflictId,
        ),
      ]);

      if (!match) {
        throw new MatchNotFoundError(request.matchId);
      }
      if (!conflict || conflict.matchId !== match.id) {
        throw new MatchConflictNotFoundError(request.conflictId);
      }
      if (match.version !== request.expectedMatchVersion) {
        throw new MatchVersionConflictError('partida');
      }
      if (conflict.version !== request.expectedConflictVersion) {
        throw new MatchVersionConflictError('arbitragem');
      }
      if (match.status !== 'conflict' || conflict.status !== 'open') {
        throw new MatchStatusInvalidError(
          'Apenas conflitos abertos de partidas em arbitragem podem ser julgados.',
        );
      }

      const [
        seasons,
        competitions,
        clubs,
        reports,
        roster,
        tiesMap,
        tieMatches,
        staffMembers,
      ] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(request.federationId),
        this.federationReadPort.listSeasonCompetitions(
          request.federationId,
          match.seasonId,
        ),
        this.federationReadPort.listSeasonClubs(
          request.federationId,
          match.seasonId,
        ),
        this.matchRepository.findReportsByMatch(request.federationId, match.id),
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
        this.federationReadPort.listFederationStaffMembers(
          request.federationId,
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

      const neutralCount = countNeutralArbitratorsForMatch({
        staffMembers,
        policy,
        match,
        excludeUserId: request.actorUserId,
      });

      const eligibility = evaluateConflictArbitrationEligibility({
        policy,
        actor: {
          userId: request.actorUserId,
          role: request.actorRole,
          clubId: request.actorClubId,
        },
        match,
        conflictScope: conflict.scope,
        verdict: request.verdict,
        neutralArbitratorsCount: neutralCount,
      });

      if (!eligibility.allowed) {
        if (eligibility.reasonCode === 'CONFLICT_OF_INTEREST') {
          throw new MatchConflictOfInterestError(eligibility.reasonMessage);
        }
        if (eligibility.reasonCode === 'COMMISSIONER_WO_FORBIDDEN') {
          throw new MatchConflictVerdictForbiddenError(
            eligibility.reasonMessage ??
              'Comissário não pode aplicar veredito de W.O.',
          );
        }
        throw new MatchActionForbiddenError(eligibility.reasonMessage);
      }

      // Regra: MAT-WO-01 — bloqueia wo_double em KNOCKOUT
      if (match.isKnockout && request.verdict === 'wo_double') {
        throw new MatchWalkoverForbiddenError(
          'W.O. duplo não é permitido em fases eliminatórias (KNOCKOUT). Defina qual clube avança.',
        );
      }

      const reportsById = new Map(reports.map((r) => [r.id, r]));
      const primaryReport =
        reports.find((r) => r.reportRole === 'primary') ?? reports[0] ?? null;
      const homeReport = conflict.homeReportId
        ? (reportsById.get(conflict.homeReportId) ?? null)
        : null;
      const awayReport = conflict.awayReportId
        ? (reportsById.get(conflict.awayReportId) ?? null)
        : null;

      let finalHomeScore: number;
      let finalAwayScore: number;
      let finalPenaltiesHome: number | null = null;
      let finalPenaltiesAway: number | null = null;
      let finalOutcomeKind: ContractMatchOutcomeKind = 'normal';
      let finalEvents: readonly ProposedMatchEventInput[] = [];
      let finalAppearances: readonly ProposedPlayerAppearanceInput[] | null =
        null;
      let finalMotmPlayerId: string | null = null;
      let finalTechnicalStats: JsonObject | null = null;

      if (
        request.verdict === 'wo_home' ||
        request.verdict === 'wo_away' ||
        request.verdict === 'wo_double'
      ) {
        if (conflict.scope === 'layer2') {
          throw new MatchConflictVerdictForbiddenError(
            'Conflito exclusivo de Layer 2 preserva o placar oficial já aceito; não aceita W.O.',
          );
        }
        // Regra: A18-09 — W.O. limpa integralmente eventos, MOTM, appearances e technicalStats
        finalOutcomeKind = request.verdict;
        finalHomeScore =
          request.verdict === 'wo_home' ? policy.woDefaultWinnerGoals : 0;
        finalAwayScore =
          request.verdict === 'wo_away' ? policy.woDefaultWinnerGoals : 0;
        finalPenaltiesHome = null;
        finalPenaltiesAway = null;
        finalEvents = [];
        finalAppearances = null;
        finalMotmPlayerId = null;
        finalTechnicalStats = null;
      } else if (request.verdict === 'homologate_without_complement') {
        if (conflict.scope !== 'layer2' || !primaryReport) {
          throw new MatchConflictVerdictForbiddenError(
            'Este veredito só se aplica a conflitos exclusivos de Layer 2.',
          );
        }
        // Trava Layer 1 da súmula primária e descarta complementos divergentes de Layer 2
        finalHomeScore = primaryReport.homeScore;
        finalAwayScore = primaryReport.awayScore;
        finalPenaltiesHome = primaryReport.penaltiesHome;
        finalPenaltiesAway = primaryReport.penaltiesAway;
        finalOutcomeKind =
          finalPenaltiesHome !== null
            ? 'penalties'
            : match.outcomeKind === 'extra_time'
              ? 'extra_time'
              : 'normal';
        finalEvents = primaryReport.proposedEvents.map((ev) => ({
          ...ev,
          relatedPlayerId: null,
          playerId: ev.type === 'own_goal' ? null : ev.playerId,
        }));
        finalAppearances =
          policy.playerRatingsMode === 'required'
            ? primaryReport.proposedAppearances
            : null;
        finalMotmPlayerId = null;
        finalTechnicalStats = null;
      } else if (
        request.verdict === 'accept_home' ||
        request.verdict === 'accept_away'
      ) {
        const chosen =
          request.verdict === 'accept_home' ? homeReport : awayReport;
        if (!chosen) {
          throw new MatchReportValidationFailedError(
            `Não há súmula do ${request.verdict === 'accept_home' ? 'mandante' : 'visitante'} vinculada a este conflito.`,
          );
        }
        if (chosen.isWalkoverRequest) {
          // Regra: MAT-AUT-01, MAT-WO-01 — comissário não pode aplicar/homologar W.O. nem via accept_home/accept_away
          if (request.actorRole === FederationMemberRole.COMMISSIONER) {
            throw new MatchConflictVerdictForbiddenError(
              'Comissários não têm permissão para homologar pedidos de W.O. Encaminhe para um dono ou administrador.',
            );
          }
          finalOutcomeKind =
            chosen.walkoverWinnerSide === 'away' ? 'wo_away' : 'wo_home';
          finalHomeScore = chosen.homeScore;
          finalAwayScore = chosen.awayScore;
          finalEvents = [];
          finalAppearances = null;
          finalMotmPlayerId = null;
          finalTechnicalStats = null;
        } else {
          finalHomeScore = chosen.homeScore;
          finalAwayScore = chosen.awayScore;
          finalPenaltiesHome = chosen.penaltiesHome;
          finalPenaltiesAway = chosen.penaltiesAway;
          // Nunca herda outcomeKind 'wo_*' de um relato anterior ao homologar partida efetivamente jogada
          finalOutcomeKind =
            finalPenaltiesHome !== null
              ? 'penalties'
              : match.outcomeKind === 'extra_time'
                ? 'extra_time'
                : 'normal';
          finalEvents = chosen.proposedEvents;
          finalAppearances = chosen.proposedAppearances;
          finalMotmPlayerId = chosen.motmPlayerId;
          finalTechnicalStats = chosen.technicalStatsJson;
        }
      } else {
        // `custom_score` — valida placar + eventos + pênaltis + MOTM + appearances completos (A18-09, D2a)
        const cs = request.customScore;
        if (!cs) {
          throw new MatchReportValidationFailedError(
            'Informe os dados de customScore ao aplicar o veredito de Placar Arbitrado.',
          );
        }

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

        const validation = validateMatchReportSubmission({
          policy,
          homeClubId: match.homeClubId,
          awayClubId: match.awayClubId,
          homeScore: cs.homeScore,
          awayScore: cs.awayScore,
          penaltiesHome: cs.penaltiesHome ?? null,
          penaltiesAway: cs.penaltiesAway ?? null,
          wentToExtraTime: cs.wentToExtraTime ?? false,
          isWalkoverRequest: false,
          walkoverWinnerSide: null,
          proposedEvents: cs.events ?? [],
          proposedAppearances: cs.appearances ?? null,
          motmPlayerId: cs.motmPlayerId ?? null,
          hasTechnicalStats:
            cs.technicalStats !== undefined &&
            cs.technicalStats !== null &&
            Object.keys(cs.technicalStats).length > 0,
          linkedAttachmentScreenTypes: [],
          requireProofForActor: false,
          homeRosterPlayerIds: homeRosterIds,
          awayRosterPlayerIds: awayRosterIds,
          knockoutContext,
        });
        if (!validation.valid) {
          throw new MatchReportValidationFailedError(
            validation.issues[0]?.message ??
              'Dados inválidos no placar arbitrado.',
            { issues: validation.issues },
          );
        }

        // Regra: MAT-RPT-01 (A18-09) — em conflito exclusivo de Layer 2, TODA a Camada 1 (placar, pênaltis, marcadores e cartões) permanece travada!
        if (conflict.scope === 'layer2' && primaryReport) {
          const syntheticCustomReport = new MatchReport(
            {
              federationId: request.federationId,
              seasonId: season.id,
              matchId: match.id,
              submittedByUserId: request.actorUserId,
              submittedByClubId: null,
              reportRole: 'counter',
              homeScore: cs.homeScore,
              awayScore: cs.awayScore,
              penaltiesHome: cs.penaltiesHome ?? null,
              penaltiesAway: cs.penaltiesAway ?? null,
              proposedEvents: validation.normalizedEvents,
              proposedAppearances: cs.appearances ?? null,
              motmPlayerId: cs.motmPlayerId ?? null,
              technicalStatsJson: cs.technicalStats ?? null,
              note: null,
              isWalkoverRequest: false,
              walkoverWinnerSide: null,
              method: 'manual',
              idempotencyKey: `custom-check:${conflict.id}`,
              submittedAt: this.clock.now(),
              createdAt: this.clock.now(),
            },
            'synthetic-check',
          );
          const layer1Check = compareMatchReportsThreeLayers({
            policy,
            primary: primaryReport,
            secondary: syntheticCustomReport,
          });
          if (layer1Check.verdict === 'conflict_layer1') {
            throw new MatchConflictVerdictForbiddenError(
              'Em conflitos exclusivos de Layer 2, placar, pênaltis, marcadores e cartões (Camada 1) já aceitos não podem ser alterados.',
            );
          }
        }

        finalHomeScore = cs.homeScore;
        finalAwayScore = cs.awayScore;
        finalPenaltiesHome = cs.penaltiesHome ?? null;
        finalPenaltiesAway = cs.penaltiesAway ?? null;
        finalOutcomeKind = validation.derivedOutcomeKind;
        finalEvents = validation.normalizedEvents;
        finalAppearances = cs.appearances ?? null;
        finalMotmPlayerId = cs.motmPlayerId ?? null;
        finalTechnicalStats = cs.technicalStats ?? null;
      }

      const now = this.clock.now();
      const resolvedConflict = conflict.resolve({
        resolvedByUserId: request.actorUserId,
        isSelfArbitration: eligibility.isSelfArbitration,
        verdict: request.verdict,
        justification: trimmedJustification,
        officialEvents: finalEvents,
        now,
      });

      const conflictSaved =
        await this.conflictRepository.saveWithOptimisticLock(
          resolvedConflict,
          conflict.version,
        );
      if (!conflictSaved) {
        throw new MatchVersionConflictError('arbitragem');
      }

      const confirmedMatch = match.withUpdate({
        homeScore: finalHomeScore,
        awayScore: finalAwayScore,
        penaltiesHome: finalPenaltiesHome,
        penaltiesAway: finalPenaltiesAway,
        outcomeKind: finalOutcomeKind,
        status: 'confirmed',
        autoApprovalAt: null,
        confirmedAt: now,
        motmPlayerId: finalMotmPlayerId,
        technicalStatsJson: finalTechnicalStats,
        updatedAt: now,
      });
      const matchSaved = await this.matchRepository.saveWithOptimisticLock(
        confirmedMatch,
        match.version,
      );
      if (!matchSaved) {
        throw new MatchVersionConflictError('partida');
      }

      const officialEvents = buildOfficialEventsFromProposed({
        federationId: request.federationId,
        seasonId: season.id,
        matchId: match.id,
        proposedEvents: finalEvents,
        now,
        generateId: () => this.random.uuid(),
      });
      await this.matchRepository.replaceEventsForMatch(
        request.federationId,
        match.id,
        officialEvents,
      );

      const officialAppearances = buildOfficialAppearancesFromProposed({
        federationId: request.federationId,
        seasonId: season.id,
        matchId: match.id,
        proposedAppearances: finalAppearances,
        motmPlayerId: finalMotmPlayerId,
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
        match: confirmedMatch,
        events: officialEvents,
        appearances: officialAppearances,
        clubsById,
        settlementRevision: 1,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
      });
      nextRoundToSchedule = effects.nextRoundOpened;

      // Regra: PLT-AUD-01, MAT-AUT-01 — registra isSelfArbitration explicitamente em audit_logs
      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'MATCH_CONFLICT_RESOLVED',
        entityType: 'MatchConflict',
        entityId: conflict.id,
        before: {
          status: conflict.status,
          scope: conflict.scope,
        },
        after: {
          matchId: match.id,
          verdict: request.verdict,
          isSelfArbitration: eligibility.isSelfArbitration,
          homeScore: finalHomeScore,
          awayScore: finalAwayScore,
          outcomeKind: finalOutcomeKind,
          justification: trimmedJustification,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        conflictId: resolvedConflict.id,
        matchId: confirmedMatch.id,
        verdict: request.verdict,
        isSelfArbitration: eligibility.isSelfArbitration,
        outcomeKind: finalOutcomeKind,
        homeScore: finalHomeScore,
        awayScore: finalAwayScore,
        version: confirmedMatch.version,
        irregularSuspendedPlayerIds: effects.irregularSuspendedPlayerIds,
      };
    });

    if (nextRoundToSchedule) {
      await this.orchestrator.scheduleRoundTimersPostCommit(
        nextRoundToSchedule,
      );
    }

    return response;
  }
}
