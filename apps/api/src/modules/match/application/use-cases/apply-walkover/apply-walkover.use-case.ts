import { extractFullMatchPolicy } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import { Match } from '../../../domain/entities/match.entity';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import { canActorApplyDirectWalkover } from '../../../domain/services/match-permissions.policy';
import { isMatchDeadlineExpired } from '../../../domain/services/round-timeline.service';
import {
  MatchActionForbiddenError,
  MatchFederationNotFoundError,
  MatchNotFoundError,
  MatchReportValidationFailedError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
  MatchVersionConflictError,
  MatchWalkoverForbiddenError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

export type DirectWalkoverOutcome =
  | 'wo_home'
  | 'wo_away'
  | 'wo_double'
  | 'not_played';

export interface ApplyWalkoverRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedVersion: number;
  readonly outcomeKind: DirectWalkoverOutcome;
  readonly justification: string;
  readonly ipAddress?: string | null;
}

export interface ApplyWalkoverResponse {
  readonly matchId: string;
  readonly outcomeKind: DirectWalkoverOutcome;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly version: number;
  readonly woLimitAlertClubs: ReadonlyArray<{
    readonly clubId: string;
    readonly clubName: string;
    readonly woCount: number;
    readonly limit: number;
  }>;
}

/**
 * Regra: MAT-WO-01, MAT-AUT-01, MAT-DIS-01, PLT-AUD-01 (A07-08, A18-02, A18-06)
 * Aplicação administrativa direta de W.O. (`wo_home`, `wo_away`, `wo_double`) ou `not_played`:
 * - Exclusivo `owner`/`admin` (vedado a `commissioner` e sem bypass no próprio jogo antes da expiração);
 * - Bloqueia `wo_double` e `not_played` em `KNOCKOUT`;
 * - Zera eventos, appearances, MOTM e technicalStats;
 * - Retorna alerta quando algum clube atinge `woSeasonLimitCount` (sem expulsão automática).
 */
@Injectable()
export class ApplyWalkoverUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(request: ApplyWalkoverRequest): Promise<ApplyWalkoverResponse> {
    const trimmedJustification = request.justification.trim();
    if (trimmedJustification.length < 3 || trimmedJustification.length > 1000) {
      throw new MatchReportValidationFailedError(
        'Informe uma justificativa entre 3 e 1000 caracteres para aplicar W.O./não realizada.',
      );
    }

    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    let matchForTimer: Match | null = null;
    let nextRoundToSchedule: MatchRound | null = null;

    const response = await this.transactionManager.execute(async () => {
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
      if (match.status === 'confirmed') {
        throw new MatchStatusInvalidError(
          'Partida já confirmada. Utilize a retificação administrativa para alterá-la.',
        );
      }

      const [seasons, competitions, clubs, round, openConflict] =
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
          this.conflictRepository.findOpenByMatch(
            request.federationId,
            match.id,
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

      const now = this.clock.now();
      const canApply = canActorApplyDirectWalkover(
        {
          userId: request.actorUserId,
          role: request.actorRole,
          clubId: request.actorClubId,
        },
        {
          homeClubId: match.homeClubId,
          awayClubId: match.awayClubId,
          status: match.status,
          isDeadlineExpired: isMatchDeadlineExpired(round, now),
        },
      );
      if (!canApply) {
        throw new MatchActionForbiddenError(
          'Apenas Dono ou Administradores podem aplicar W.O. oficial (e sem bypass no próprio jogo antes da expiração).',
        );
      }

      // Regra: MAT-WO-01 — KNOCKOUT proíbe wo_double e not_played sem decisão de avanço
      if (
        match.isKnockout &&
        (request.outcomeKind === 'wo_double' ||
          request.outcomeKind === 'not_played')
      ) {
        throw new MatchWalkoverForbiddenError(
          'Em fases eliminatórias (KNOCKOUT), W.O. duplo e "Não realizada" são proibidos — defina qual clube avança.',
        );
      }

      if (openConflict) {
        throw new MatchStatusInvalidError(
          'Esta partida possui um conflito aberto; aplique o veredito de W.O. diretamente pela Sala de Arbitragem.',
        );
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const homeScore =
        request.outcomeKind === 'not_played'
          ? null
          : request.outcomeKind === 'wo_home'
            ? policy.woDefaultWinnerGoals
            : 0;
      const awayScore =
        request.outcomeKind === 'not_played'
          ? null
          : request.outcomeKind === 'wo_away'
            ? policy.woDefaultWinnerGoals
            : 0;

      const confirmed = match.withUpdate({
        homeScore,
        awayScore,
        penaltiesHome: null,
        penaltiesAway: null,
        outcomeKind: request.outcomeKind,
        status: 'confirmed',
        registrationMethod: 'manual',
        autoApprovalAt: null,
        confirmedAt: now,
        motmPlayerId: null,
        technicalStatsJson: null,
        updatedAt: now,
      });
      const saved = await this.matchRepository.saveWithOptimisticLock(
        confirmed,
        match.version,
      );
      if (!saved) {
        throw new MatchVersionConflictError();
      }
      matchForTimer = confirmed;

      await this.matchRepository.replaceEventsForMatch(
        request.federationId,
        match.id,
        [],
      );
      await this.matchRepository.replaceAppearancesForMatch(
        request.federationId,
        match.id,
        [],
      );

      const clubsById = new Map(clubs.map((c) => [c.id, c]));
      const effects = await this.orchestrator.applyConfirmedMatchEffectsInTx({
        federationId: request.federationId,
        season,
        competition,
        policy,
        match: confirmed,
        events: [],
        appearances: [],
        clubsById,
        settlementRevision: 1,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
      });
      nextRoundToSchedule = effects.nextRoundOpened;

      // Rastreamento `woSeasonLimitCount` (alerta sem expulsão automática — MAT-WO-01)
      const woLimitAlertClubs: Array<{
        clubId: string;
        clubName: string;
        woCount: number;
        limit: number;
      }> = [];
      if (policy.woSeasonLimitEnabled && request.outcomeKind !== 'not_played') {
        const offenderIds =
          request.outcomeKind === 'wo_home'
            ? [match.awayClubId]
            : request.outcomeKind === 'wo_away'
              ? [match.homeClubId]
              : [match.homeClubId, match.awayClubId];

        const seasonMatches = await this.matchRepository.listBySeason(
          request.federationId,
          season.id,
        );
        for (const offenderId of offenderIds) {
          let count = 0;
          for (const m of seasonMatches) {
            if (m.status !== 'confirmed') continue;
            if (
              (m.outcomeKind === 'wo_home' && m.awayClubId === offenderId) ||
              (m.outcomeKind === 'wo_away' && m.homeClubId === offenderId) ||
              (m.outcomeKind === 'wo_double' &&
                (m.homeClubId === offenderId || m.awayClubId === offenderId))
            ) {
              count += 1;
            }
          }
          if (count >= policy.woSeasonLimitCount) {
            woLimitAlertClubs.push({
              clubId: offenderId,
              clubName: clubsById.get(offenderId)?.name ?? 'Clube',
              woCount: count,
              limit: policy.woSeasonLimitCount,
            });
          }
        }
      }

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'MATCH_WALKOVER_APPLIED',
        entityType: 'Match',
        entityId: match.id,
        before: {
          status: match.status,
          outcomeKind: match.outcomeKind,
        },
        after: {
          outcomeKind: request.outcomeKind,
          homeScore,
          awayScore,
          justification: trimmedJustification,
          woLimitAlertsCount: woLimitAlertClubs.length,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        matchId: confirmed.id,
        outcomeKind: request.outcomeKind,
        homeScore,
        awayScore,
        version: confirmed.version,
        woLimitAlertClubs,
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

    return response;
  }
}
