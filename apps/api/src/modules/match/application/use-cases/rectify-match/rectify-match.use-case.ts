import {
  extractFullMatchPolicy,
  type ContractMatchOutcomeKind,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ReverseMatchFinancialsUseCase } from 'src/modules/finance/application/use-cases/match-financial-settlement/match-financial-settlement.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  ProposedMatchEventInput,
  ProposedPlayerAppearanceInput,
} from '../../../domain/entities/match-report.entity';
import { MatchRepository } from '../../../domain/repositories/match.repository';
import { canActorRectifyMatch } from '../../../domain/services/match-permissions.policy';
import { validateMatchReportSubmission } from '../../../domain/services/match-report-validator.service';
import {
  MatchFederationNotFoundError,
  MatchNotFoundError,
  MatchRectificationForbiddenError,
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
} from '../../services/match-context-helper';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

export interface RectifyMatchRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedVersion: number;
  readonly justification: string;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly penaltiesHome?: number | null;
  readonly penaltiesAway?: number | null;
  readonly events?: readonly ProposedMatchEventInput[];
  readonly appearances?: readonly ProposedPlayerAppearanceInput[] | null;
  readonly motmPlayerId?: string | null;
  readonly technicalStats?: JsonObject | null;
  readonly ipAddress?: string | null;
}

export interface RectifyMatchResponse {
  readonly matchId: string;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly reversedLedgerEntriesCount: number;
  readonly rectifiedAt: string;
  readonly version: number;
  readonly irregularSuspendedPlayerIds: string[];
}

/**
 * Regra: MAT-RET-01, MAT-AUT-01, FIN-LED-01, FIN-LED-02, PLT-AUD-01 (A18-05, Decisão #2)
 * Retificação administrativa de partida já confirmada (inclusive conversão de `wo_double` automático em `wo_home`/`wo_away` ou placar real):
 * - Exclusivo `owner`/`admin` (vedado a `commissioner`);
 * - Permitido estritamente enquanto `season.status === 'active'` (temporadas `finished` são imutáveis);
 * - Estorna lançamentos financeiros anteriores via `category: 'reversal'` (sem mutar ledger) e relança os novos;
 * - Recalcula classificação (`StageStanding`) / eliminatória (`KnockoutTie`) e disciplina (`PlayerSuspension`);
 * - Grava trilha `before`/`after` em `audit_logs`.
 */
@Injectable()
export class RectifyMatchUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly reverseMatchFinancialsUseCase: ReverseMatchFinancialsUseCase,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(request: RectifyMatchRequest): Promise<RectifyMatchResponse> {
    const trimmedJustification = request.justification.trim();
    if (trimmedJustification.length < 3 || trimmedJustification.length > 1000) {
      throw new MatchReportValidationFailedError(
        'Informe uma justificativa entre 3 e 1000 caracteres para retificar a partida.',
      );
    }

    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    return this.transactionManager.execute(async () => {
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
      if (match.status !== 'confirmed') {
        throw new MatchStatusInvalidError(
          'A retificação administrativa aplica-se apenas a partidas já confirmadas.',
        );
      }

      const [seasons, competitions, clubs, roster, tiesMap, tieMatches] =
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
      if (!season) {
        throw new MatchNotFoundError(request.matchId);
      }
      if (season.status !== 'active') {
        throw new MatchSeasonReadOnlyError(
          'Partidas de temporadas encerradas são imutáveis e não podem ser retificadas.',
        );
      }

      if (
        !canActorRectifyMatch(
          {
            userId: request.actorUserId,
            role: request.actorRole,
            clubId: request.actorClubId,
          },
          season.status,
        )
      ) {
        throw new MatchRectificationForbiddenError(
          'Apenas Dono e Administradores podem retificar partidas confirmadas.',
        );
      }

      const competition = competitions.find(
        (c) => c.id === match.competitionId,
      );
      if (!competition) {
        throw new MatchNotFoundError(request.matchId);
      }

      if (
        match.isKnockout &&
        (request.outcomeKind === 'wo_double' ||
          request.outcomeKind === 'not_played')
      ) {
        throw new MatchWalkoverForbiddenError(
          'W.O. duplo e "Não realizada" são proibidos em fases eliminatórias (KNOCKOUT).',
        );
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      let finalOutcomeKind = request.outcomeKind;
      let finalHomeScore = request.homeScore;
      let finalAwayScore = request.awayScore;
      let finalPenaltiesHome: number | null = request.penaltiesHome ?? null;
      let finalPenaltiesAway: number | null = request.penaltiesAway ?? null;
      let finalEvents: readonly ProposedMatchEventInput[] = [];
      let finalAppearances: readonly ProposedPlayerAppearanceInput[] | null =
        null;
      let finalMotmPlayerId: string | null = null;
      let finalTechnicalStats: JsonObject | null = null;

      if (
        request.outcomeKind === 'wo_home' ||
        request.outcomeKind === 'wo_away' ||
        request.outcomeKind === 'wo_double' ||
        request.outcomeKind === 'not_played'
      ) {
        finalHomeScore =
          request.outcomeKind === 'not_played'
            ? null
            : request.outcomeKind === 'wo_home'
              ? policy.woDefaultWinnerGoals
              : 0;
        finalAwayScore =
          request.outcomeKind === 'not_played'
            ? null
            : request.outcomeKind === 'wo_away'
              ? policy.woDefaultWinnerGoals
              : 0;
        finalPenaltiesHome = null;
        finalPenaltiesAway = null;
        finalEvents = [];
        finalAppearances = null;
        finalMotmPlayerId = null;
        finalTechnicalStats = null;
      } else {
        if (finalHomeScore === null || finalAwayScore === null) {
          throw new MatchReportValidationFailedError(
            'Informe placar válido para retificação de partida jogada.',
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
          homeScore: finalHomeScore,
          awayScore: finalAwayScore,
          penaltiesHome: finalPenaltiesHome,
          penaltiesAway: finalPenaltiesAway,
          wentToExtraTime: request.outcomeKind === 'extra_time',
          isWalkoverRequest: false,
          walkoverWinnerSide: null,
          proposedEvents: request.events ?? [],
          proposedAppearances: request.appearances ?? null,
          motmPlayerId: request.motmPlayerId ?? null,
          hasTechnicalStats:
            request.technicalStats !== undefined &&
            request.technicalStats !== null &&
            Object.keys(request.technicalStats).length > 0,
          linkedAttachmentScreenTypes: [],
          requireProofForActor: false,
          homeRosterPlayerIds: homeRosterIds,
          awayRosterPlayerIds: awayRosterIds,
          knockoutContext,
        });
        if (!validation.valid) {
          throw new MatchReportValidationFailedError(
            validation.issues[0]?.message ?? 'Dados inválidos na retificação.',
            { issues: validation.issues },
          );
        }

        finalEvents = validation.normalizedEvents;
        finalAppearances = request.appearances ?? null;
        finalMotmPlayerId = request.motmPlayerId ?? null;
        finalTechnicalStats = request.technicalStats ?? null;
        finalOutcomeKind = validation.derivedOutcomeKind;
      }

      // Regra: MAT-RET-01 — bloqueia retificação de Stage 1 caso a Stage 2 (KNOCKOUT) já possua partidas iniciadas/confirmadas
      const currentStage = competition.stages.find(
        (s) => s.id === match.stageId,
      );
      if (
        currentStage &&
        (currentStage.type === 'LEAGUE' || currentStage.type === 'GROUP_STAGE')
      ) {
        const startedKnockoutStages = competition.stages.filter(
          (s) =>
            s.type === 'KNOCKOUT' &&
            s.order > currentStage.order &&
            s.status !== 'pending',
        );
        if (startedKnockoutStages.length > 0) {
          const startedStageIds = new Set(
            startedKnockoutStages.map((s) => s.id),
          );
          const compMatches = await this.matchRepository.listBySeason(
            request.federationId,
            season.id,
            competition.id,
          );
          const hasStage2Progress = compMatches.some(
            (m) => startedStageIds.has(m.stageId) && m.status !== 'scheduled',
          );
          if (hasStage2Progress) {
            throw new MatchRectificationForbiddenError(
              'Não é possível retificar partida da 1ª fase porque a fase eliminatória seguinte já possui partidas em andamento ou confirmadas.',
            );
          }
        }
      }

      const beforeSnapshot = {
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        penaltiesHome: match.penaltiesHome,
        penaltiesAway: match.penaltiesAway,
        outcomeKind: match.outcomeKind,
        motmPlayerId: match.motmPlayerId,
      };

      const now = this.clock.now();
      const nextRevision = match.version + 1;

      // 1. Estorno compensatório append-only dos lançamentos financeiros anteriores desta partida (FIN-LED-01/02)
      const reversal = await this.reverseMatchFinancialsUseCase.execute({
        federationId: request.federationId,
        seasonId: season.id,
        matchId: match.id,
        rectificationRevision: nextRevision,
        reason: trimmedJustification,
        actorUserId: request.actorUserId,
        actorRole:
          request.actorRole === FederationMemberRole.OWNER ? 'owner' : 'admin',
        ipAddress: request.ipAddress ?? null,
      });

      // 2. Atualiza partida, eventos e appearances
      const rectified = match.withUpdate({
        homeScore: finalHomeScore,
        awayScore: finalAwayScore,
        penaltiesHome: finalPenaltiesHome,
        penaltiesAway: finalPenaltiesAway,
        outcomeKind: finalOutcomeKind,
        status: 'confirmed',
        confirmedAt: match.confirmedAt ?? now,
        rectifiedAt: now,
        rectifiedByUserId: request.actorUserId,
        motmPlayerId: finalMotmPlayerId,
        technicalStatsJson: finalTechnicalStats,
        updatedAt: now,
      });
      const saved = await this.matchRepository.saveWithOptimisticLock(
        rectified,
        match.version,
      );
      if (!saved) {
        throw new MatchVersionConflictError();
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

      // 3. Recalcula classificação / eliminatória, disciplina e relança os novos lançamentos financeiros
      const clubsById = new Map(clubs.map((c) => [c.id, c]));
      const effects = await this.orchestrator.applyConfirmedMatchEffectsInTx({
        federationId: request.federationId,
        season,
        competition,
        policy,
        match: rectified,
        events: officialEvents,
        appearances: officialAppearances,
        clubsById,
        settlementRevision: nextRevision,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
        isRectification: true,
      });

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'MATCH_RECTIFIED',
        entityType: 'Match',
        entityId: match.id,
        before: beforeSnapshot,
        after: {
          homeScore: finalHomeScore,
          awayScore: finalAwayScore,
          penaltiesHome: finalPenaltiesHome,
          penaltiesAway: finalPenaltiesAway,
          outcomeKind: request.outcomeKind,
          motmPlayerId: finalMotmPlayerId,
          justification: trimmedJustification,
          reversedLedgerEntriesCount: reversal.reversedCount,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        matchId: rectified.id,
        outcomeKind: rectified.outcomeKind,
        homeScore: rectified.homeScore,
        awayScore: rectified.awayScore,
        reversedLedgerEntriesCount: reversal.reversedCount,
        rectifiedAt: now.toISOString(),
        version: rectified.version,
        irregularSuspendedPlayerIds: effects.irregularSuspendedPlayerIds,
      };
    });
  }
}
