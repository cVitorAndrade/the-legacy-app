import {
  extractFullMatchPolicy,
  isPlayedMatchOutcome,
  type FullMatchPolicy,
} from '@repo/contracts';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { AdvanceCompetitionKnockoutStageUseCase } from 'src/modules/competition/application/use-cases/advance-competition-knockout-stage/advance-competition-knockout-stage.use-case';
import { CompleteCompetitionStageUseCase } from 'src/modules/competition/application/use-cases/complete-competition-stage/complete-competition-stage.use-case';
import { RecalculateStageStandingsUseCase } from 'src/modules/competition/application/use-cases/recalculate-stage-standings/recalculate-stage-standings.use-case';
import { SyncKnockoutTieOutcomeUseCase } from 'src/modules/competition/application/use-cases/sync-knockout-tie-outcome/sync-knockout-tie-outcome.use-case';
import {
  EconomyDisabledError,
  PayrollAlreadyBilledError,
  PayrollDisabledError,
} from 'src/modules/finance/application/errors/finance.errors';
import { BillPayrollRoundUseCase } from 'src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import { SettleMatchFinancialsUseCase } from 'src/modules/finance/application/use-cases/match-financial-settlement/match-financial-settlement.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { MatchEvent } from '../../domain/entities/match-event.entity';
import { MatchPlayerAppearance } from '../../domain/entities/match-player-appearance.entity';
import { MatchRound } from '../../domain/entities/match-round.entity';
import { Match } from '../../domain/entities/match.entity';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
  PlayerSuspensionRepository,
} from '../../domain/repositories/match.repository';
import {
  computeYellowCardAccumulationState,
  evaluateMatchDisciplineEffects,
  type ConfirmedMatchForDisciplineTimeline,
} from '../../domain/services/match-discipline.service';
import {
  computeExtendedClosesAt,
  computeGraceEndsAt,
  evaluateMatchExpirationDecision,
} from '../../domain/services/round-timeline.service';
import {
  MatchClubReadRecord,
  MatchCompetitionMetaRecord,
  MatchFederationReadPort,
  MatchKnockoutTieMetaRecord,
  MatchSeasonRecord,
} from '../ports/match-federation-read.port';
import { MatchRoundClosedHookPort } from '../ports/match-round-closed-hook.port';
import {
  MatchTimerJobData,
  MatchTimerScheduler,
} from '../ports/match-timer-scheduler.port';
import {
  buildOfficialAppearancesFromProposed,
  buildOfficialEventsFromProposed,
} from './match-context-helper';

const SWEEP_INTERVAL_MS = 60_000;
const SWEEP_BATCH_LIMIT = 50;
/** Cooldown para rodadas que permanecem em grace/extended aguardando decisão admin, evitando hot-loop e starvation. */
const STUCK_ROUND_SWEEP_COOLDOWN_MS = 15 * 60_000;

export interface MatchConfirmedEffectsInput {
  readonly federationId: string;
  readonly season: MatchSeasonRecord;
  readonly competition: MatchCompetitionMetaRecord;
  readonly policy: FullMatchPolicy;
  readonly match: Match;
  readonly events: readonly MatchEvent[];
  readonly appearances: readonly MatchPlayerAppearance[];
  readonly clubsById: ReadonlyMap<string, MatchClubReadRecord>;
  readonly settlementRevision: number;
  readonly actorUserId: string | null;
  readonly actorRole: 'owner' | 'admin' | 'commissioner' | 'member' | 'system';
  readonly ipAddress?: string | null;
  /** Em retificações, não executa novamente o fechamento automático de rodada já fechada. */
  readonly isRectification?: boolean;
}

export interface MatchConfirmedEffectsOutput {
  readonly irregularSuspendedPlayerIds: string[];
  readonly roundClosedId: string | null;
  readonly nextRoundOpened: MatchRound | null;
  readonly payrollAutoBilled: boolean;
  readonly stage2Advanced: boolean;
  readonly competitionFinished: boolean;
}

/**
 * Orquestrador transacional do ciclo de vida pós-homologação de partidas e timers BullMQ.
 * Regras: MAT-RPT-01, MAT-PRZ-01, MAT-WO-01, MAT-DIS-01, MAT-RET-01, FIN-SAL-01, CMP-FMT-01, CMP-CAL-02, TRN-EVO-01.
 */
@Injectable()
export class MatchLifecycleOrchestratorService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(MatchLifecycleOrchestratorService.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private isSweeping = false;
  private readonly stuckRoundCooldownUntilMs = new Map<string, number>();

  constructor(
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly suspensionRepository: PlayerSuspensionRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly completeCompetitionStageUseCase: CompleteCompetitionStageUseCase,
    private readonly recalculateStageStandingsUseCase: RecalculateStageStandingsUseCase,
    private readonly syncKnockoutTieOutcomeUseCase: SyncKnockoutTieOutcomeUseCase,
    private readonly advanceCompetitionKnockoutStageUseCase: AdvanceCompetitionKnockoutStageUseCase,
    private readonly settleMatchFinancialsUseCase: SettleMatchFinancialsUseCase,
    private readonly billPayrollRoundUseCase: BillPayrollRoundUseCase,
    private readonly roundClosedHook: MatchRoundClosedHookPort,
    private readonly timerScheduler: MatchTimerScheduler,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly envConfig: EnvConfig,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  clearRoundSweepBackoff(roundId: string): void {
    this.stuckRoundCooldownUntilMs.delete(roundId);
  }

  onModuleInit(): void {
    this.timerScheduler.registerHandler(async (job) => {
      await this.handleTimerJob(job);
    });

    if (this.envConfig.getNodeEnv() === 'test') {
      return;
    }

    this.sweepTimer = setInterval(() => {
      void this.sweepDueTimers().catch((error: unknown) => {
        this.logger.warn(
          `Erro no sweeper periódico de timers de partidas/rodadas: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    }, SWEEP_INTERVAL_MS);
    if (typeof this.sweepTimer.unref === 'function') {
      this.sweepTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  /**
   * Executa todos os efeitos colaterais ACID de uma partida homologada DENTRO da transação corrente:
   * 1. Atualiza classificação (`StageStanding`) ou eliminatória (`KnockoutTie`);
   * 2. Aplica disciplina (`PlayerSuspension` + marcação `flaggedSuspendedIrregular` em `appearances`);
   * 3. Liquida bônus/penalidades/multas no ledger (`SettleMatchFinancialsUseCase`);
   * 4. Verifica fechamento automático da rodada → dispara `BillPayrollRoundUseCase` (`auto_round_close`)
   *    isoladamente por divisão em ligas + `MatchRoundClosedHookPort` + `autoOpenNextRound`;
   * 5. Verifica conclusão da Stage 1 → dispara `AdvanceCompetitionKnockoutStageUseCase` (2 fases) ou encerra competição (1 fase).
   */
  async applyConfirmedMatchEffectsInTx(
    input: MatchConfirmedEffectsInput,
  ): Promise<MatchConfirmedEffectsOutput> {
    const {
      federationId,
      season,
      competition,
      policy,
      match,
      events,
      appearances,
      clubsById,
      settlementRevision,
      actorUserId,
      actorRole,
      ipAddress,
      isRectification = false,
    } = input;

    const now = this.clock.now();
    const stage = competition.stages.find((s) => s.id === match.stageId);
    const stageType = stage?.type ?? 'LEAGUE';

    // 1. Atualiza classificação ou eliminatória
    let competitionFinished = false;
    if (stageType === 'KNOCKOUT' && match.knockoutTieId) {
      const tieOutcome = await this.syncKnockoutTieOutcomeUseCase.execute({
        federationId,
        competitionId: competition.id,
        stageId: match.stageId,
        knockoutTieId: match.knockoutTieId,
      });
      competitionFinished = tieOutcome.competitionFinished;
    } else if (stageType === 'LEAGUE' || stageType === 'GROUP_STAGE') {
      await this.recalculateStageStandingsUseCase.execute({
        federationId,
        competitionId: competition.id,
        stageId: match.stageId,
      });
    }

    // 2. Disciplina & escalação irregular (`MAT-DIS-01`)
    const [activeSuspensionsBefore, seasonCardEvents, seasonMatches] =
      await Promise.all([
        this.suspensionRepository.listActiveForClubs({
          federationId,
          seasonId: season.id,
          clubIds: [match.homeClubId, match.awayClubId],
          competitionId:
            policy.cardCountScope === 'per_competition' ? competition.id : null,
        }),
        this.matchRepository.findCardEventsBySeason(
          federationId,
          season.id,
          policy.cardCountScope === 'per_competition'
            ? competition.id
            : undefined,
        ),
        this.matchRepository.listBySeason(
          federationId,
          season.id,
          policy.cardCountScope === 'per_competition'
            ? competition.id
            : undefined,
        ),
      ]);

    const stageTypeById = new Map<
      string,
      'LEAGUE' | 'GROUP_STAGE' | 'KNOCKOUT'
    >();
    for (const s of competition.stages) {
      stageTypeById.set(s.id, s.type);
    }

    const hasKnockoutInTimeline = seasonMatches.some(
      (m) => m.status === 'confirmed' && m.knockoutTieId !== null,
    );
    const knockoutTiesById: Map<string, MatchKnockoutTieMetaRecord> =
      hasKnockoutInTimeline
        ? await this.federationReadPort.listKnockoutTiesBySeason(
            federationId,
            season.id,
          )
        : new Map<string, MatchKnockoutTieMetaRecord>();

    const timelineBeforeMatch: ConfirmedMatchForDisciplineTimeline[] =
      seasonMatches
        .filter((m) => m.status === 'confirmed' && m.id !== match.id)
        .map((m) => ({
          id: m.id,
          competitionId: m.competitionId,
          stageId: m.stageId,
          stageType: stageTypeById.get(m.stageId) ?? 'LEAGUE',
          roundNumber: m.roundNumber,
          knockoutRoundId: m.knockoutTieId
            ? (knockoutTiesById.get(m.knockoutTieId)?.roundId ?? null)
            : null,
          homeClubId: m.homeClubId,
          awayClubId: m.awayClubId,
          outcomeKind: m.outcomeKind,
          confirmedAt: m.confirmedAt ?? m.updatedAt,
        }));
    const cardEventsBeforeMatch = seasonCardEvents.filter(
      (ev) => ev.matchId !== match.id,
    );

    const yellowBeforeHome = computeYellowCardAccumulationState({
      policy,
      clubId: match.homeClubId,
      competitionId: competition.id,
      confirmedMatchesInScope: timelineBeforeMatch,
      cardEventsInScope: cardEventsBeforeMatch,
    });
    const yellowBeforeAway = computeYellowCardAccumulationState({
      policy,
      clubId: match.awayClubId,
      competitionId: competition.id,
      confirmedMatchesInScope: timelineBeforeMatch,
      cardEventsInScope: cardEventsBeforeMatch,
    });
    const yellowCountBeforeByPlayer = new Map<string, number>();
    for (const [playerId, snap] of yellowBeforeHome.entries()) {
      yellowCountBeforeByPlayer.set(playerId, snap.yellowCardsAccumulated);
    }
    for (const [playerId, snap] of yellowBeforeAway.entries()) {
      yellowCountBeforeByPlayer.set(playerId, snap.yellowCardsAccumulated);
    }

    const disciplineEffects = evaluateMatchDisciplineEffects({
      policy,
      federationId,
      seasonId: season.id,
      competitionId: competition.id,
      matchId: match.id,
      homeClubId: match.homeClubId,
      awayClubId: match.awayClubId,
      outcomeKind: match.outcomeKind,
      events,
      appearances,
      activeSuspensionsBeforeMatch: activeSuspensionsBefore,
      yellowCountBeforeMatchByPlayer: yellowCountBeforeByPlayer,
      now,
      generateId: () => this.random.uuid(),
    });

    // Em retificação, remove suspensões anteriores geradas por esta partida antes de recriar
    if (isRectification) {
      await this.suspensionRepository.deleteBySourceMatch(
        federationId,
        match.id,
      );
    }

    if (!isRectification && disciplineEffects.suspensionsToServe.length > 0) {
      await this.suspensionRepository.saveMany(
        disciplineEffects.suspensionsToServe,
      );
    }
    if (disciplineEffects.newSuspensions.length > 0) {
      await this.suspensionRepository.createMany(
        disciplineEffects.newSuspensions,
      );
    }

    // Marca irregularidades em `match_player_appearances` se detectadas
    if (
      disciplineEffects.irregularSuspendedPlayerIds.length > 0 &&
      appearances.length > 0
    ) {
      const irregularSet = new Set(
        disciplineEffects.irregularSuspendedPlayerIds,
      );
      const flaggedAppearances = appearances.map((app) =>
        irregularSet.has(app.playerId) && !app.flaggedSuspendedIrregular
          ? new MatchPlayerAppearance(
              {
                federationId: app.federationId,
                seasonId: app.seasonId,
                matchId: app.matchId,
                clubId: app.clubId,
                playerId: app.playerId,
                isStarter: app.isStarter,
                participated: app.participated,
                playedPosition: app.playedPosition,
                isGoalkeeperAppearance: app.isGoalkeeperAppearance,
                rating: app.rating,
                isMotm: app.isMotm,
                flaggedSuspendedIrregular: true,
                source: app.source,
                createdAt: app.createdAt,
                updatedAt: now,
              },
              app.id,
            )
          : app,
      );
      await this.matchRepository.replaceAppearancesForMatch(
        federationId,
        match.id,
        flaggedAppearances,
      );
    }

    // 3. Liquidação financeira da partida (`SettleMatchFinancialsUseCase`)
    const homeClub = clubsById.get(match.homeClubId);
    const awayClub = clubsById.get(match.awayClubId);
    await this.settleMatchFinancialsUseCase.execute({
      federationId,
      seasonId: season.id,
      competitionId: competition.id,
      competitionKind: competition.kind,
      competitionName: competition.name,
      matchId: match.id,
      roundNumber: match.roundNumber,
      settlementRevision,
      outcomeKind: match.outcomeKind,
      homeClubId: match.homeClubId,
      awayClubId: match.awayClubId,
      homeClubName: homeClub?.name ?? 'Mandante',
      awayClubName: awayClub?.name ?? 'Visitante',
      homeClubFrozen: homeClub?.isEconomyFrozen ?? true,
      awayClubFrozen: awayClub?.isEconomyFrozen ?? true,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      penaltiesHome: match.penaltiesHome,
      penaltiesAway: match.penaltiesAway,
      actorUserId,
      actorRole,
      ipAddress: ipAddress ?? null,
    });

    // 3b. Regra: MAT-WO-01 — alerta de limite de W.O.s por clube na temporada (unificado para W.O. direto, arbitragem e auto_wo)
    if (
      policy.woSeasonLimitEnabled &&
      (match.outcomeKind === 'wo_home' ||
        match.outcomeKind === 'wo_away' ||
        match.outcomeKind === 'wo_double')
    ) {
      const offendingClubIds =
        match.outcomeKind === 'wo_double'
          ? [match.homeClubId, match.awayClubId]
          : match.outcomeKind === 'wo_home'
            ? [match.awayClubId]
            : [match.homeClubId];
      const seasonMatches = await this.matchRepository.listBySeason(
        federationId,
        season.id,
      );
      for (const offenderId of offendingClubIds) {
        const woCount = seasonMatches.filter(
          (m) =>
            m.status === 'confirmed' &&
            ((m.outcomeKind === 'wo_home' && m.awayClubId === offenderId) ||
              (m.outcomeKind === 'wo_away' && m.homeClubId === offenderId) ||
              (m.outcomeKind === 'wo_double' &&
                (m.homeClubId === offenderId || m.awayClubId === offenderId))),
        ).length;
        if (woCount >= policy.woSeasonLimitCount) {
          await this.recordAuditLogUseCase.execute({
            federationId,
            actorUserId,
            actorRole:
              actorRole === 'system'
                ? null
                : (actorRole as FederationMemberRole),
            action: 'MATCH_WO_LIMIT_REACHED',
            entityType: 'Club',
            entityId: offenderId,
            after: {
              clubId: offenderId,
              clubName: clubsById.get(offenderId)?.name ?? 'Clube',
              matchId: match.id,
              woCountInSeason: woCount,
              woSeasonLimitCount: policy.woSeasonLimitCount,
              outcomeKind: match.outcomeKind,
            },
            ipAddress: ipAddress ?? null,
          });
        }
      }
    }

    // 4. Fechamento automático de rodada (isolado por divisão em ligas — `MAT-PRZ-01`, `FIN-SAL-01`, `D5a`)
    let roundClosedId: string | null = null;
    let nextRoundOpened: MatchRound | null = null;
    let payrollAutoBilled = false;

    if (!isRectification && match.competitionRoundId) {
      const roundClosure = await this.tryAutoCloseRoundInTx({
        federationId,
        season,
        competition,
        roundId: match.competitionRoundId,
        actorUserId,
        actorRole,
        ipAddress: ipAddress ?? null,
      });
      roundClosedId = roundClosure.closedRoundId;
      nextRoundOpened = roundClosure.nextRoundOpened;
      payrollAutoBilled = roundClosure.payrollAutoBilled;
    }

    // 5. Conclusão de Stage 1 → Avanço automático para Stage 2 ou encerramento via CompleteCompetitionStageUseCase
    let stage2Advanced = false;
    if (
      !isRectification &&
      stage &&
      (stageType === 'LEAGUE' || stageType === 'GROUP_STAGE')
    ) {
      const unconfirmedInStage =
        await this.matchRepository.countUnconfirmedInStage(
          federationId,
          stage.id,
        );
      if (unconfirmedInStage === 0) {
        const hasPendingKnockoutStage2 = competition.stages.some(
          (s) => s.type === 'KNOCKOUT' && s.status === 'pending',
        );
        const mappedRole =
          actorRole === 'owner'
            ? FederationMemberRole.OWNER
            : actorRole === 'admin'
              ? FederationMemberRole.ADMIN
              : null;
        if (hasPendingKnockoutStage2) {
          await this.advanceCompetitionKnockoutStageUseCase.execute({
            federationId,
            competitionId: competition.id,
            actorUserId,
            actorRole: mappedRole,
            ipAddress: ipAddress ?? null,
          });
          stage2Advanced = true;
        } else if (competition.status === 'active') {
          const completion = await this.completeCompetitionStageUseCase.execute(
            {
              federationId,
              competitionId: competition.id,
              stageId: stage.id,
              finishCompetitionIfLastStage: true,
              actorUserId,
              actorRole: mappedRole,
              ipAddress: ipAddress ?? null,
            },
          );
          competitionFinished = completion.competitionFinished;
        }
      }
    }

    return {
      irregularSuspendedPlayerIds:
        disciplineEffects.irregularSuspendedPlayerIds,
      roundClosedId,
      nextRoundOpened,
      payrollAutoBilled,
      stage2Advanced,
      competitionFinished,
    };
  }

  /**
   * Regra: MAT-PRZ-01, FIN-SAL-01, TRN-EVO-01, CMP-CAL-02 (A15-04, A18-05, D5a)
   * Fecha automaticamente a rodada quando 0 jogos restam sem confirmação:
   * - Dispara `BillPayrollRoundUseCase` com `source: 'auto_round_close'` isolado por divisão (apenas ligas);
   * - Dispara `MatchRoundClosedHookPort` (para treinos na Onda 9);
   * - Abre a próxima rodada caso `autoOpenNextRound === true`, preservando intacto o `closesAt` original.
   */
  async tryAutoCloseRoundInTx(params: {
    readonly federationId: string;
    readonly season: MatchSeasonRecord;
    readonly competition: MatchCompetitionMetaRecord;
    readonly roundId: string;
    readonly actorUserId: string | null;
    readonly actorRole?:
      | 'owner'
      | 'admin'
      | 'commissioner'
      | 'member'
      | 'system';
    readonly ipAddress?: string | null;
    readonly force?: boolean;
  }): Promise<{
    readonly closedRoundId: string | null;
    readonly nextRoundOpened: MatchRound | null;
    readonly payrollAutoBilled: boolean;
  }> {
    const {
      federationId,
      season,
      competition,
      roundId,
      actorUserId,
      actorRole = 'system',
      ipAddress,
      force = false,
    } = params;

    const lockedRound = await this.roundRepository.lockRoundForUpdate(
      federationId,
      roundId,
    );
    if (!lockedRound || lockedRound.status === 'closed') {
      return {
        closedRoundId: null,
        nextRoundOpened: null,
        payrollAutoBilled: false,
      };
    }

    if (!force) {
      const remaining = await this.matchRepository.countUnconfirmedInRound(
        federationId,
        lockedRound.id,
      );
      if (remaining > 0) {
        return {
          closedRoundId: null,
          nextRoundOpened: null,
          payrollAutoBilled: false,
        };
      }
    }

    const now = this.clock.now();
    const opensAt = lockedRound.opensAt ?? now;
    const closedAt = now.getTime() < opensAt.getTime() ? opensAt : now;

    // Regra: FIN-SAL-01 (A15-04, D5a) — folha salarial automática apenas em ligas/divisões (nunca copas)
    let payrollAutoBilled = false;
    let payrollBilledAt = lockedRound.payrollBilledAt;
    if (
      competition.kind === 'league' &&
      season.status === 'active' &&
      payrollBilledAt === null
    ) {
      const billingResult = await this.billDivisionPayrollIdempotently({
        federationId,
        seasonId: season.id,
        divisionCompetitionId: competition.id,
        roundNumber: lockedRound.roundNumber,
        actorUserId,
        ipAddress: ipAddress ?? null,
      });
      if (billingResult) {
        payrollAutoBilled = true;
        payrollBilledAt = now;
      }
    }

    // Dispara hook de domínio para treinos (consumido na Onda 9)
    let trainingProcessedAt = lockedRound.trainingProcessedAt;
    if (competition.kind === 'league' && trainingProcessedAt === null) {
      await this.roundClosedHook.onDivisionRoundClosed({
        federationId,
        seasonId: season.id,
        divisionCompetitionId: competition.id,
        stageId: lockedRound.stageId,
        roundId: lockedRound.id,
        roundNumber: lockedRound.roundNumber,
        closedAt,
      });
      trainingProcessedAt = now;
    }

    const closedRound = lockedRound.withUpdate({
      opensAt,
      status: 'closed',
      closedAt,
      payrollBilledAt,
      trainingProcessedAt,
      updatedAt: now,
    });
    const saved = await this.roundRepository.saveWithOptimisticLock(
      closedRound,
      lockedRound.version,
    );
    if (!saved) {
      return {
        closedRoundId: null,
        nextRoundOpened: null,
        payrollAutoBilled: false,
      };
    }

    const auditActorRole: FederationMemberRole | null =
      actorRole === 'owner'
        ? FederationMemberRole.OWNER
        : actorRole === 'admin'
          ? FederationMemberRole.ADMIN
          : actorRole === 'commissioner'
            ? FederationMemberRole.COMMISSIONER
            : actorRole === 'member'
              ? FederationMemberRole.MEMBER
              : null;

    await this.recordAuditLogUseCase.execute({
      federationId,
      actorUserId,
      actorRole: auditActorRole,
      action: 'ROUND_CLOSED',
      entityType: 'CompetitionRound',
      entityId: closedRound.id,
      after: {
        competitionId: competition.id,
        competitionName: competition.name,
        roundNumber: closedRound.roundNumber,
        forced: force,
        payrollAutoBilled,
        closedAt: closedAt.toISOString(),
      },
      ipAddress: ipAddress ?? null,
    });

    // Regra: CMP-CAL-02 — se `autoOpenNextRound === true`, libera próxima rodada mantendo intacto o `closesAt` original
    let nextRoundOpened: MatchRound | null = null;
    const autoOpenNextRound =
      competition.scheduleConfig['autoOpenNextRound'] === true;
    const roundDateModel = competition.scheduleConfig['roundDateModel'];
    if (
      autoOpenNextRound &&
      roundDateModel !== 'manual' &&
      roundDateModel !== 'none'
    ) {
      const nextRound = await this.roundRepository.findNextRoundInStage(
        federationId,
        lockedRound.stageId,
        lockedRound.roundNumber,
      );
      if (nextRound && nextRound.status === 'pending') {
        const nextOpensAt =
          nextRound.closesAt && now.getTime() >= nextRound.closesAt.getTime()
            ? (nextRound.opensAt ?? now)
            : now;
        const openedNext = nextRound.withUpdate({
          opensAt: nextOpensAt,
          status: 'open',
          updatedAt: now,
        });
        const nextSaved = await this.roundRepository.saveWithOptimisticLock(
          openedNext,
          nextRound.version,
        );
        if (nextSaved) {
          nextRoundOpened = openedNext;
        }
      }
    }

    return {
      closedRoundId: closedRound.id,
      nextRoundOpened,
      payrollAutoBilled,
    };
  }

  private async billDivisionPayrollIdempotently(params: {
    readonly federationId: string;
    readonly seasonId: string;
    readonly divisionCompetitionId: string;
    readonly roundNumber: number;
    readonly actorUserId: string | null;
    readonly ipAddress: string | null;
  }): Promise<boolean> {
    try {
      await this.billPayrollRoundUseCase.execute({
        federationId: params.federationId,
        actorUserId: params.actorUserId,
        actorName: 'Sistema The Legacy (Fechamento Automático de Rodada)',
        actorRole: 'system',
        ipAddress: params.ipAddress,
        roundNumber: params.roundNumber,
        divisionCompetitionId: params.divisionCompetitionId,
        source: 'auto_round_close',
        clientIdempotencyKey: `auto-round-payroll:${params.federationId}:${params.seasonId}:${params.divisionCompetitionId}:r${params.roundNumber}`,
      });
      return true;
    } catch (error: unknown) {
      // Regra: FIN-SAL-01 — se economia/folha estiver desligada ou a rodada já foi cobrada manualmente pelo admin, segue sem dar rollback
      if (
        error instanceof EconomyDisabledError ||
        error instanceof PayrollDisabledError
      ) {
        return false;
      }
      if (error instanceof PayrollAlreadyBilledError) {
        return true;
      }
      throw error;
    }
  }

  /**
   * Agendamento pós-commit dos timers BullMQ da rodada (`open → grace → expire → extended`).
   */
  async scheduleRoundTimersPostCommit(
    round: MatchRound,
    correlationId?: string,
  ): Promise<void> {
    this.clearRoundSweepBackoff(round.id);
    await this.timerScheduler.cancelRoundTimers(round.id);
    if (round.status === 'closed' || round.status === 'pending') {
      return;
    }
    if (round.status === 'open' && round.closesAt) {
      await this.timerScheduler.scheduleRoundLifecycleTimer({
        kind: 'round_grace_start',
        federationId: round.federationId,
        seasonId: round.seasonId,
        roundId: round.id,
        runAt: round.closesAt,
        correlationId,
      });
    } else if (
      round.status === 'grace' &&
      (round.graceEndsAt ?? round.closesAt)
    ) {
      await this.timerScheduler.scheduleRoundLifecycleTimer({
        kind: 'round_expire_eval',
        federationId: round.federationId,
        seasonId: round.seasonId,
        roundId: round.id,
        runAt: round.graceEndsAt ?? round.closesAt!,
        correlationId,
      });
    } else if (round.status === 'extended' && round.extendedClosesAt) {
      await this.timerScheduler.scheduleRoundLifecycleTimer({
        kind: 'round_extended_expire',
        federationId: round.federationId,
        seasonId: round.seasonId,
        roundId: round.id,
        runAt: round.extendedClosesAt,
        correlationId,
      });
    }
  }

  async scheduleMatchAutoApprovalPostCommit(
    match: Match,
    correlationId?: string,
  ): Promise<void> {
    if (match.status === 'pending_approval' && match.autoApprovalAt) {
      await this.timerScheduler.scheduleMatchAutoApproval({
        federationId: match.federationId,
        seasonId: match.seasonId,
        matchId: match.id,
        runAt: match.autoApprovalAt,
        correlationId,
      });
    } else {
      await this.timerScheduler.cancelMatchAutoApproval(match.id);
    }
  }

  async handleTimerJob(job: MatchTimerJobData): Promise<void> {
    if (job.kind === 'match_auto_approval') {
      await this.processMatchAutoApproval(job.federationId, job.matchId);
      return;
    }
    await this.processRoundTimerTransition(job.federationId, job.roundId);
  }

  async sweepDueTimers(): Promise<{
    readonly autoApprovedMatches: number;
    readonly processedRounds: number;
  }> {
    if (this.isSweeping) {
      return { autoApprovedMatches: 0, processedRounds: 0 };
    }
    this.isSweeping = true;
    try {
      const now = this.clock.now();
      const nowMs = now.getTime();
      const excludedRoundIds: string[] = [];
      for (const [roundId, untilMs] of this.stuckRoundCooldownUntilMs) {
        if (untilMs > nowMs) {
          excludedRoundIds.push(roundId);
        } else {
          this.stuckRoundCooldownUntilMs.delete(roundId);
        }
      }

      const [dueMatches, dueRounds] = await Promise.all([
        this.matchRepository.findDueAutoApprovalMatches(now, SWEEP_BATCH_LIMIT),
        this.roundRepository.findDueRoundsForTransition(
          now,
          SWEEP_BATCH_LIMIT,
          excludedRoundIds,
        ),
      ]);

      let autoApprovedMatches = 0;
      for (const candidate of dueMatches) {
        try {
          const done = await this.processMatchAutoApproval(
            candidate.federationId,
            candidate.id,
          );
          if (done) autoApprovedMatches += 1;
        } catch (error: unknown) {
          this.logger.warn(
            `Falha ao processar auto-aprovação da partida ${candidate.id}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }

      let processedRounds = 0;
      for (const roundCandidate of dueRounds) {
        try {
          const done = await this.processRoundTimerTransition(
            roundCandidate.federationId,
            roundCandidate.id,
          );
          if (done) {
            processedRounds += 1;
            this.stuckRoundCooldownUntilMs.delete(roundCandidate.id);
          } else {
            // Evita hot-loop e starvation em rodadas grace/extended aguardando ação admin
            this.stuckRoundCooldownUntilMs.set(
              roundCandidate.id,
              nowMs + STUCK_ROUND_SWEEP_COOLDOWN_MS,
            );
          }
        } catch (error: unknown) {
          this.logger.warn(
            `Falha ao processar transição da rodada ${roundCandidate.id}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }

      return { autoApprovedMatches, processedRounds };
    } finally {
      this.isSweeping = false;
    }
  }

  /**
   * Regra: MAT-PRZ-01 — Homologa automaticamente uma partida em `pending_approval`
   * cujo `autoApprovalAt <= now` sob `approvalMode === 'auto_timed'`.
   */
  async processMatchAutoApproval(
    federationId: string,
    matchId: string,
  ): Promise<boolean> {
    const now = this.clock.now();
    const fedMeta =
      await this.federationReadPort.findFederationMeta(federationId);
    if (!fedMeta) return false;

    let nextRoundToSchedule: MatchRound | null = null;
    const processed = await this.transactionManager.execute(async () => {
      const match = await this.matchRepository.lockMatchForUpdate(
        federationId,
        matchId,
      );
      if (
        !match ||
        match.status !== 'pending_approval' ||
        !match.autoApprovalAt ||
        match.autoApprovalAt.getTime() > now.getTime()
      ) {
        return false;
      }

      const [seasons, competitions, clubs, reports] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(federationId),
        this.federationReadPort.listSeasonCompetitions(
          federationId,
          match.seasonId,
        ),
        this.federationReadPort.listSeasonClubs(federationId, match.seasonId),
        this.matchRepository.findReportsByMatch(federationId, match.id),
      ]);
      const season = seasons.find((s) => s.id === match.seasonId);
      const competition = competitions.find(
        (c) => c.id === match.competitionId,
      );
      if (!season || season.status !== 'active' || !competition) {
        return false;
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );
      // Regra: MAT-PRZ-01 — em modo manual, nunca homologa automaticamente
      if (policy.approvalMode !== 'auto_timed') {
        return false;
      }

      const primaryReport =
        reports.find((r) => r.reportRole === 'complement') ??
        reports.find((r) => r.reportRole === 'primary') ??
        reports[reports.length - 1];
      if (!primaryReport) return false;

      const outcomeKind = primaryReport.isWalkoverRequest
        ? primaryReport.walkoverWinnerSide === 'away'
          ? 'wo_away'
          : 'wo_home'
        : primaryReport.penaltiesHome !== null
          ? 'penalties'
          : match.outcomeKind;

      const confirmedMatch = match.withUpdate({
        homeScore: primaryReport.homeScore,
        awayScore: primaryReport.awayScore,
        penaltiesHome: primaryReport.penaltiesHome,
        penaltiesAway: primaryReport.penaltiesAway,
        outcomeKind,
        status: 'confirmed',
        registrationMethod: primaryReport.method,
        autoApprovalAt: null,
        confirmedAt: now,
        motmPlayerId: primaryReport.isWalkoverRequest
          ? null
          : primaryReport.motmPlayerId,
        technicalStatsJson: primaryReport.isWalkoverRequest
          ? null
          : primaryReport.technicalStatsJson,
        updatedAt: now,
      });

      const saved = await this.matchRepository.saveWithOptimisticLock(
        confirmedMatch,
        match.version,
      );
      if (!saved) return false;

      const officialEvents: MatchEvent[] = primaryReport.isWalkoverRequest
        ? []
        : buildOfficialEventsFromProposed({
            federationId,
            seasonId: season.id,
            matchId: match.id,
            proposedEvents: primaryReport.proposedEvents,
            now,
            generateId: () => this.random.uuid(),
          });

      await this.matchRepository.replaceEventsForMatch(
        federationId,
        match.id,
        officialEvents,
      );

      const officialAppearances: MatchPlayerAppearance[] =
        primaryReport.isWalkoverRequest
          ? []
          : buildOfficialAppearancesFromProposed({
              federationId,
              seasonId: season.id,
              matchId: match.id,
              proposedAppearances: primaryReport.proposedAppearances,
              motmPlayerId: primaryReport.motmPlayerId,
              now,
              generateId: () => this.random.uuid(),
            });

      await this.matchRepository.replaceAppearancesForMatch(
        federationId,
        match.id,
        officialAppearances,
      );

      const clubsById = new Map(clubs.map((c) => [c.id, c]));
      const effects = await this.applyConfirmedMatchEffectsInTx({
        federationId,
        season,
        competition,
        policy,
        match: confirmedMatch,
        events: officialEvents,
        appearances: officialAppearances,
        clubsById,
        settlementRevision: 1,
        actorUserId: null,
        actorRole: 'system',
      });
      nextRoundToSchedule = effects.nextRoundOpened;

      await this.recordAuditLogUseCase.execute({
        federationId,
        actorUserId: null,
        actorRole: null,
        action: 'MATCH_CONFIRMED',
        entityType: 'Match',
        entityId: match.id,
        after: {
          mode: 'auto_approval_timeout',
          homeScore: confirmedMatch.homeScore,
          awayScore: confirmedMatch.awayScore,
          outcomeKind: confirmedMatch.outcomeKind,
        },
      });

      return true;
    });

    if (processed && nextRoundToSchedule) {
      await this.scheduleRoundTimersPostCommit(nextRoundToSchedule);
    }

    return processed;
  }

  /**
   * Regra: MAT-PRZ-01, MAT-WO-01, FED-MEM-07 (Decisões #1 e #2 validadas)
   * Executa a máquina de estados temporal da rodada (`open → grace → extended | auto_wo | mark_not_played | notify_admin`).
   */
  async processRoundTimerTransition(
    federationId: string,
    roundId: string,
  ): Promise<boolean> {
    const now = this.clock.now();
    const fedMeta =
      await this.federationReadPort.findFederationMeta(federationId);
    if (!fedMeta) return false;

    const roundsToSchedule: MatchRound[] = [];

    const transitioned = await this.transactionManager.execute(async () => {
      const round = await this.roundRepository.lockRoundForUpdate(
        federationId,
        roundId,
      );
      if (
        !round ||
        round.status === 'pending' ||
        round.status === 'closed' ||
        round.closesAt === null
      ) {
        return false;
      }

      const [seasons, competitions, clubs] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(federationId),
        this.federationReadPort.listSeasonCompetitions(
          federationId,
          round.seasonId,
        ),
        this.federationReadPort.listSeasonClubs(federationId, round.seasonId),
      ]);
      const season = seasons.find((s) => s.id === round.seasonId);
      const competition = competitions.find(
        (c) => c.id === round.competitionId,
      );
      if (!season || season.status !== 'active' || !competition) {
        return false;
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      // Passo 1: `open` venceu `closesAt` → entra em `grace` (ou avalia diretamente se `postRoundGraceHours === 0`)
      let activeRound = round;
      if (
        activeRound.status === 'open' &&
        activeRound.closesAt &&
        now.getTime() >= activeRound.closesAt.getTime()
      ) {
        const graceEndsAt =
          activeRound.graceEndsAt ??
          computeGraceEndsAt(activeRound.closesAt, policy.postRoundGraceHours);
        const graceRound = activeRound.withUpdate({
          graceEndsAt,
          status: 'grace',
          updatedAt: now,
        });
        const saved = await this.roundRepository.saveWithOptimisticLock(
          graceRound,
          activeRound.version,
        );
        if (!saved) return false;
        activeRound = graceRound;

        // Se ainda há tempo de carência, agenda a avaliação final e encerra
        if (graceEndsAt && now.getTime() < graceEndsAt.getTime()) {
          roundsToSchedule.push(activeRound);
          return true;
        }
      }

      // Passo 2: Avaliação de expiração em `grace` (`graceEndsAt <= now`) ou `extended` (`extendedClosesAt <= now`)
      const isGraceDue =
        activeRound.status === 'grace' &&
        (activeRound.graceEndsAt ?? activeRound.closesAt) !== null &&
        now.getTime() >=
          (activeRound.graceEndsAt ?? activeRound.closesAt)!.getTime();
      const isExtendedDue =
        activeRound.status === 'extended' &&
        activeRound.extendedClosesAt !== null &&
        now.getTime() >= activeRound.extendedClosesAt.getTime();

      if (!isGraceDue && !isExtendedDue) {
        return false;
      }

      const roundMatches = await this.matchRepository.listByRound(
        federationId,
        activeRound.id,
      );
      const scheduledMatches = roundMatches.filter(
        (m) => m.status === 'scheduled',
      );

      // Se existem jogos `scheduled` em `grace` e a política é `extend_once` (e ainda não foi prorrogada) → prorroga 1 única vez!
      if (
        isGraceDue &&
        policy.expireAction === 'extend_once' &&
        activeRound.extendedClosesAt === null &&
        scheduledMatches.length > 0
      ) {
        const extendedClosesAt = computeExtendedClosesAt(
          activeRound,
          policy.expireExtendHours,
        );
        if (extendedClosesAt) {
          const extendedRound = activeRound.withUpdate({
            extendedClosesAt,
            status: 'extended',
            updatedAt: now,
          });
          const saved = await this.roundRepository.saveWithOptimisticLock(
            extendedRound,
            activeRound.version,
          );
          if (saved) {
            await this.recordAuditLogUseCase.execute({
              federationId,
              actorUserId: null,
              actorRole: null,
              action: 'ROUND_EXTENDED',
              entityType: 'CompetitionRound',
              entityId: extendedRound.id,
              after: {
                mode: 'auto_extend_once',
                closesAt: extendedRound.closesAt?.toISOString() ?? null,
                extendedClosesAt: extendedClosesAt.toISOString(),
              },
            });
            roundsToSchedule.push(extendedRound);
            return true;
          }
        }
      }

      // Avalia cada partida `scheduled` conforme Decisões #1 e #2 (protegendo `pending_approval`/`conflict`, `KNOCKOUT`, `registerMode: admin` e clubes congelados)
      const clubsById = new Map(clubs.map((c) => [c.id, c]));
      let anyMatchMutated = false;

      for (const match of scheduledMatches) {
        const homeClub = clubsById.get(match.homeClubId);
        const awayClub = clubsById.get(match.awayClubId);
        const decision = evaluateMatchExpirationDecision({
          policy,
          match,
          homeClubFrozen: homeClub?.isEconomyFrozen ?? true,
          awayClubFrozen: awayClub?.isEconomyFrozen ?? true,
          isExtendedExpiration: isExtendedDue,
        });

        if (
          decision.action !== 'auto_wo_double' &&
          decision.action !== 'mark_not_played'
        ) {
          continue;
        }

        const lockedMatch = await this.matchRepository.lockMatchForUpdate(
          federationId,
          match.id,
        );
        if (!lockedMatch || lockedMatch.status !== 'scheduled') {
          continue;
        }

        const isWoDouble = decision.action === 'auto_wo_double';
        const resolvedMatch = lockedMatch.withUpdate({
          homeScore: isWoDouble ? 0 : null,
          awayScore: isWoDouble ? 0 : null,
          penaltiesHome: null,
          penaltiesAway: null,
          outcomeKind: isWoDouble ? 'wo_double' : 'not_played',
          status: 'confirmed',
          registrationMethod: 'manual',
          autoApprovalAt: null,
          confirmedAt: now,
          motmPlayerId: null,
          technicalStatsJson: null,
          updatedAt: now,
        });

        const matchSaved = await this.matchRepository.saveWithOptimisticLock(
          resolvedMatch,
          lockedMatch.version,
        );
        if (!matchSaved) continue;

        anyMatchMutated = true;
        await this.matchRepository.replaceEventsForMatch(
          federationId,
          resolvedMatch.id,
          [],
        );
        await this.matchRepository.replaceAppearancesForMatch(
          federationId,
          resolvedMatch.id,
          [],
        );

        const effects = await this.applyConfirmedMatchEffectsInTx({
          federationId,
          season,
          competition,
          policy,
          match: resolvedMatch,
          events: [],
          appearances: [],
          clubsById,
          settlementRevision: 1,
          actorUserId: null,
          actorRole: 'system',
        });
        if (effects.nextRoundOpened) {
          roundsToSchedule.push(effects.nextRoundOpened);
        }

        await this.recordAuditLogUseCase.execute({
          federationId,
          actorUserId: null,
          actorRole: null,
          action: isWoDouble ? 'MATCH_WALKOVER_APPLIED' : 'MATCH_CONFIRMED',
          entityType: 'Match',
          entityId: resolvedMatch.id,
          after: {
            mode: 'round_expiration_auto',
            outcomeKind: resolvedMatch.outcomeKind,
            homeScore: resolvedMatch.homeScore,
            awayScore: resolvedMatch.awayScore,
          },
        });
      }

      // Caso não restem jogos pendentes (inclusive se já estavam todos confirmados), fecha a rodada
      if (!anyMatchMutated) {
        const closure = await this.tryAutoCloseRoundInTx({
          federationId,
          season,
          competition,
          roundId: activeRound.id,
          actorUserId: null,
        });
        if (closure.nextRoundOpened) {
          roundsToSchedule.push(closure.nextRoundOpened);
        }
        return closure.closedRoundId !== null;
      }

      return true;
    });

    for (const r of roundsToSchedule) {
      await this.scheduleRoundTimersPostCommit(r);
    }

    return transitioned;
  }
}

export { isPlayedMatchOutcome };
