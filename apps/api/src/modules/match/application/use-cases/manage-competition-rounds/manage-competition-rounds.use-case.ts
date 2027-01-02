import {
  MAX_EXPIRE_EXTEND_HOURS,
  MIN_EXPIRE_EXTEND_HOURS,
  extractFullMatchPolicy,
  isStrictUtcIsoDateTime,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import {
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import { canActorManageRounds } from '../../../domain/services/match-permissions.policy';
import {
  computeExtendedClosesAt,
  computeGraceEndsAt,
} from '../../../domain/services/round-timeline.service';
import { MatchRoundDto } from '../../dtos/match-response.dto';
import {
  MatchActionForbiddenError,
  MatchFederationNotFoundError,
  MatchRoundActionForbiddenError,
  MatchRoundNotFoundError,
  MatchSeasonReadOnlyError,
  MatchVersionConflictError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import { MatchLifecycleOrchestratorService } from '../../services/match-lifecycle-orchestrator.service';

export interface ListCompetitionRoundsRequest {
  readonly federationId: string;
  readonly competitionId: string;
}

export interface OpenCompetitionRoundRequest {
  readonly federationId: string;
  readonly roundId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly expectedVersion: number;
  readonly opensAtIso?: string | null;
  readonly closesAtIso?: string | null;
  readonly ipAddress?: string | null;
}

export interface UpdateCompetitionRoundScheduleRequest {
  readonly federationId: string;
  readonly roundId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly expectedVersion: number;
  readonly opensAtIso?: string | null;
  readonly closesAtIso?: string | null;
  readonly ipAddress?: string | null;
}

export interface ExtendCompetitionRoundRequest {
  readonly federationId: string;
  readonly roundId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly expectedVersion: number;
  readonly extendHours?: number;
  readonly ipAddress?: string | null;
}

export interface ForceCloseCompetitionRoundRequest {
  readonly federationId: string;
  readonly roundId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly expectedVersion: number;
  readonly ipAddress?: string | null;
}

function toRoundDto(
  round: MatchRound,
  counts: {
    total: number;
    confirmed: number;
    pendingApproval: number;
    conflict: number;
  },
): MatchRoundDto {
  return {
    id: round.id,
    competitionId: round.competitionId,
    stageId: round.stageId,
    roundNumber: round.roundNumber,
    label: round.label,
    status: round.status,
    opensAt: round.opensAt?.toISOString() ?? null,
    closesAt: round.closesAt?.toISOString() ?? null,
    graceEndsAt: round.graceEndsAt?.toISOString() ?? null,
    extendedClosesAt: round.extendedClosesAt?.toISOString() ?? null,
    effectiveClosesAt: round.effectiveClosesAt?.toISOString() ?? null,
    closedAt: round.closedAt?.toISOString() ?? null,
    payrollBilledAt: round.payrollBilledAt?.toISOString() ?? null,
    trainingProcessedAt: round.trainingProcessedAt?.toISOString() ?? null,
    totalMatches: counts.total,
    confirmedMatches: counts.confirmed,
    pendingApprovalMatches: counts.pendingApproval,
    conflictMatches: counts.conflict,
    version: round.version,
  };
}

/**
 * Regra: CMP-CAL-02, MAT-PRZ-01, MAT-AUT-01, FIN-SAL-01, PLT-AUD-01 (A07-04, A18-05)
 * Painel administrativo de Calendário & Rodadas (exclusivo `owner`/`admin`, vedado a `commissioner`).
 */
@Injectable()
export class ManageCompetitionRoundsUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly roundRepository: MatchRoundRepository,
    private readonly matchRepository: MatchRepository,
    private readonly orchestrator: MatchLifecycleOrchestratorService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async listByCompetition(
    request: ListCompetitionRoundsRequest,
  ): Promise<MatchRoundDto[]> {
    const rounds = await this.roundRepository.listByCompetition(
      request.federationId,
      request.competitionId,
    );
    if (rounds.length === 0) return [];
    const matches = await this.matchRepository.listBySeason(
      request.federationId,
      rounds[0].seasonId,
      request.competitionId,
    );
    const countsByRound = new Map<
      string,
      {
        total: number;
        confirmed: number;
        pendingApproval: number;
        conflict: number;
      }
    >();
    for (const m of matches) {
      if (!m.competitionRoundId) continue;
      const c = countsByRound.get(m.competitionRoundId) ?? {
        total: 0,
        confirmed: 0,
        pendingApproval: 0,
        conflict: 0,
      };
      c.total += 1;
      if (m.status === 'confirmed') c.confirmed += 1;
      else if (m.status === 'pending_approval') c.pendingApproval += 1;
      else if (m.status === 'conflict') c.conflict += 1;
      countsByRound.set(m.competitionRoundId, c);
    }

    return rounds.map((r) =>
      toRoundDto(
        r,
        countsByRound.get(r.id) ?? {
          total: 0,
          confirmed: 0,
          pendingApproval: 0,
          conflict: 0,
        },
      ),
    );
  }

  async openRound(
    request: OpenCompetitionRoundRequest,
  ): Promise<MatchRoundDto> {
    this.assertAdmin(request.actorRole);
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) throw new MatchFederationNotFoundError();

    let savedRound: MatchRound | null = null;
    const dto = await this.transactionManager.execute(async () => {
      const round = await this.roundRepository.lockRoundForUpdate(
        request.federationId,
        request.roundId,
      );
      if (!round) throw new MatchRoundNotFoundError(request.roundId);
      if (round.version !== request.expectedVersion) {
        throw new MatchVersionConflictError('rodada');
      }
      if (round.status !== 'pending') {
        throw new MatchRoundActionForbiddenError(
          `Apenas rodadas pendentes podem ser abertas (status atual: "${round.status}").`,
        );
      }

      const seasons = await this.federationReadPort.listSeasonsByFederation(
        request.federationId,
      );
      const season = seasons.find((s) => s.id === round.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }

      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const now = this.clock.now();
      const opensAt = request.opensAtIso
        ? this.parseUtcDate(request.opensAtIso, 'opensAt')
        : (round.opensAt ?? now);
      const closesAt =
        request.closesAtIso !== undefined
          ? request.closesAtIso
            ? this.parseUtcDate(request.closesAtIso, 'closesAt')
            : null
          : round.closesAt;
      const graceEndsAt = computeGraceEndsAt(
        closesAt,
        policy.postRoundGraceHours,
      );

      const updated = round.withUpdate({
        opensAt,
        closesAt,
        graceEndsAt,
        status: 'open',
        updatedAt: now,
      });
      const saved = await this.roundRepository.saveWithOptimisticLock(
        updated,
        round.version,
      );
      if (!saved) throw new MatchVersionConflictError('rodada');
      savedRound = updated;

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'ROUND_OPENED',
        entityType: 'CompetitionRound',
        entityId: updated.id,
        after: {
          roundNumber: updated.roundNumber,
          opensAt: opensAt.toISOString(),
          closesAt: closesAt?.toISOString() ?? null,
          graceEndsAt: graceEndsAt?.toISOString() ?? null,
        },
        ipAddress: request.ipAddress ?? null,
      });

      const matches = await this.matchRepository.listByRound(
        request.federationId,
        updated.id,
      );
      return toRoundDto(updated, this.summarizeMatches(matches));
    });

    if (savedRound) {
      await this.orchestrator.scheduleRoundTimersPostCommit(savedRound);
    }

    return dto;
  }

  async updateSchedule(
    request: UpdateCompetitionRoundScheduleRequest,
  ): Promise<MatchRoundDto> {
    this.assertAdmin(request.actorRole);
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) throw new MatchFederationNotFoundError();

    let savedRound: MatchRound | null = null;
    const dto = await this.transactionManager.execute(async () => {
      const round = await this.roundRepository.lockRoundForUpdate(
        request.federationId,
        request.roundId,
      );
      if (!round) throw new MatchRoundNotFoundError(request.roundId);
      if (round.version !== request.expectedVersion) {
        throw new MatchVersionConflictError('rodada');
      }
      if (round.status === 'closed') {
        throw new MatchRoundActionForbiddenError(
          'Não é possível editar datas de uma rodada já encerrada.',
        );
      }

      const seasons = await this.federationReadPort.listSeasonsByFederation(
        request.federationId,
      );
      const season = seasons.find((s) => s.id === round.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }
      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const now = this.clock.now();
      const opensAt =
        request.opensAtIso !== undefined
          ? request.opensAtIso
            ? this.parseUtcDate(request.opensAtIso, 'opensAt')
            : null
          : round.opensAt;
      const closesAt =
        request.closesAtIso !== undefined
          ? request.closesAtIso
            ? this.parseUtcDate(request.closesAtIso, 'closesAt')
            : null
          : round.closesAt;
      const graceEndsAt = computeGraceEndsAt(
        closesAt,
        policy.postRoundGraceHours,
      );

      const nextExtendedClosesAt =
        closesAt === null ||
        (round.extendedClosesAt !== null &&
          round.extendedClosesAt.getTime() <=
            (graceEndsAt ?? closesAt).getTime())
          ? null
          : round.extendedClosesAt;

      let nextStatus = round.status;
      if (
        (round.status === 'grace' || round.status === 'extended') &&
        (closesAt === null || closesAt.getTime() > now.getTime())
      ) {
        nextStatus = 'open';
      } else if (round.status === 'extended' && nextExtendedClosesAt === null) {
        nextStatus =
          closesAt === null || closesAt.getTime() > now.getTime()
            ? 'open'
            : 'grace';
      }

      const updated = round.withUpdate({
        opensAt,
        closesAt,
        graceEndsAt,
        extendedClosesAt: nextStatus === 'open' ? null : nextExtendedClosesAt,
        status: nextStatus,
        updatedAt: now,
      });

      const saved = await this.roundRepository.saveWithOptimisticLock(
        updated,
        round.version,
      );
      if (!saved) throw new MatchVersionConflictError('rodada');
      savedRound = updated;

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'ROUND_SCHEDULE_UPDATED',
        entityType: 'CompetitionRound',
        entityId: updated.id,
        before: {
          opensAt: round.opensAt?.toISOString() ?? null,
          closesAt: round.closesAt?.toISOString() ?? null,
        },
        after: {
          opensAt: updated.opensAt?.toISOString() ?? null,
          closesAt: updated.closesAt?.toISOString() ?? null,
          graceEndsAt: updated.graceEndsAt?.toISOString() ?? null,
        },
        ipAddress: request.ipAddress ?? null,
      });

      const matches = await this.matchRepository.listByRound(
        request.federationId,
        updated.id,
      );
      return toRoundDto(updated, this.summarizeMatches(matches));
    });

    if (savedRound) {
      await this.orchestrator.scheduleRoundTimersPostCommit(savedRound);
    }

    return dto;
  }

  /**
   * Regra: MAT-PRZ-01 — Prorrogação única (`extend_once`) grava `extendedClosesAt` separado,
   * sem mutar `closesAt` original e sem empurrar datas de rodadas futuras.
   */
  async extendRoundOnce(
    request: ExtendCompetitionRoundRequest,
  ): Promise<MatchRoundDto> {
    this.assertAdmin(request.actorRole);
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) throw new MatchFederationNotFoundError();

    let savedRound: MatchRound | null = null;
    const dto = await this.transactionManager.execute(async () => {
      const round = await this.roundRepository.lockRoundForUpdate(
        request.federationId,
        request.roundId,
      );
      if (!round) throw new MatchRoundNotFoundError(request.roundId);
      if (round.version !== request.expectedVersion) {
        throw new MatchVersionConflictError('rodada');
      }
      if (round.status !== 'open' && round.status !== 'grace') {
        throw new MatchRoundActionForbiddenError(
          'Somente rodadas abertas ou em tolerância podem receber prorrogação única.',
        );
      }
      if (round.closesAt === null) {
        throw new MatchRoundActionForbiddenError(
          'Rodada sem data de encerramento (closesAt) não precisa de prorrogação.',
        );
      }
      if (round.extendedClosesAt !== null) {
        throw new MatchRoundActionForbiddenError(
          'Esta rodada já utilizou sua prorrogação única (extend_once). Para novo ajuste, edite o prazo explicitamente.',
        );
      }

      const seasons = await this.federationReadPort.listSeasonsByFederation(
        request.federationId,
      );
      const season = seasons.find((s) => s.id === round.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }
      const policy = extractFullMatchPolicy(
        season.operationsConfig,
        season.financesConfig,
        { economyModel: fedMeta.economyModel },
      );

      const extendHours = request.extendHours ?? policy.expireExtendHours;
      if (
        !Number.isInteger(extendHours) ||
        extendHours < MIN_EXPIRE_EXTEND_HOURS ||
        extendHours > MAX_EXPIRE_EXTEND_HOURS
      ) {
        throw new MatchRoundActionForbiddenError(
          `A prorrogação deve estar entre ${MIN_EXPIRE_EXTEND_HOURS} e ${MAX_EXPIRE_EXTEND_HOURS} horas.`,
        );
      }

      const extendedClosesAt = computeExtendedClosesAt(round, extendHours);
      if (!extendedClosesAt) {
        throw new MatchRoundActionForbiddenError(
          'Não foi possível calcular o prazo prorrogado desta rodada.',
        );
      }

      const now = this.clock.now();
      const updated = round.withUpdate({
        extendedClosesAt,
        status: 'extended',
        updatedAt: now,
      });
      const saved = await this.roundRepository.saveWithOptimisticLock(
        updated,
        round.version,
      );
      if (!saved) throw new MatchVersionConflictError('rodada');
      savedRound = updated;

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'ROUND_EXTENDED',
        entityType: 'CompetitionRound',
        entityId: updated.id,
        after: {
          roundNumber: updated.roundNumber,
          closesAt: updated.closesAt?.toISOString() ?? null,
          extendedClosesAt: extendedClosesAt.toISOString(),
          extendHours,
        },
        ipAddress: request.ipAddress ?? null,
      });

      const matches = await this.matchRepository.listByRound(
        request.federationId,
        updated.id,
      );
      return toRoundDto(updated, this.summarizeMatches(matches));
    });

    if (savedRound) {
      await this.orchestrator.scheduleRoundTimersPostCommit(savedRound);
    }

    return dto;
  }

  /**
   * Regra: MAT-PRZ-01, FIN-SAL-01 (D5a) — Fechamento manual de contingência por `owner`/`admin`.
   * Exige que não existam jogos pendentes/em conflito na rodada.
   */
  async closeRound(
    request: ForceCloseCompetitionRoundRequest,
  ): Promise<MatchRoundDto> {
    this.assertAdmin(request.actorRole);

    let nextRoundOpened: MatchRound | null = null;
    const dto = await this.transactionManager.execute(async () => {
      const round = await this.roundRepository.lockRoundForUpdate(
        request.federationId,
        request.roundId,
      );
      if (!round) throw new MatchRoundNotFoundError(request.roundId);
      if (round.version !== request.expectedVersion) {
        throw new MatchVersionConflictError('rodada');
      }
      if (round.status === 'closed') {
        throw new MatchRoundActionForbiddenError(
          'Esta rodada já está encerrada.',
        );
      }

      const [seasons, competitions, unconfirmedCount] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(request.federationId),
        this.federationReadPort.listSeasonCompetitions(
          request.federationId,
          round.seasonId,
        ),
        this.matchRepository.countUnconfirmedInRound(
          request.federationId,
          round.id,
        ),
      ]);
      const season = seasons.find((s) => s.id === round.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }
      const competition = competitions.find(
        (c) => c.id === round.competitionId,
      );
      if (!competition) throw new MatchRoundNotFoundError(request.roundId);

      if (unconfirmedCount > 0) {
        throw new MatchRoundActionForbiddenError(
          `Ainda existem ${unconfirmedCount} partida(s) não confirmada(s) nesta rodada. Encerre ou aplique W.O./não realizada antes de fechar a rodada.`,
        );
      }

      const closure = await this.orchestrator.tryAutoCloseRoundInTx({
        federationId: request.federationId,
        season,
        competition,
        roundId: round.id,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
        force: true,
      });
      nextRoundOpened = closure.nextRoundOpened;

      const updated = await this.roundRepository.findById(
        request.federationId,
        round.id,
      );
      if (!updated) throw new MatchRoundNotFoundError(request.roundId);
      const matches = await this.matchRepository.listByRound(
        request.federationId,
        updated.id,
      );
      return toRoundDto(updated, this.summarizeMatches(matches));
    });

    if (nextRoundOpened) {
      await this.orchestrator.scheduleRoundTimersPostCommit(nextRoundOpened);
    }

    return dto;
  }

  private assertAdmin(role: FederationMemberRole): void {
    if (!canActorManageRounds({ userId: '', role, clubId: null })) {
      throw new MatchActionForbiddenError(
        'A gestão de calendário e rodadas é exclusiva de Dono e Administradores.',
      );
    }
  }

  private parseUtcDate(raw: string, field: string): Date {
    if (!isStrictUtcIsoDateTime(raw)) {
      throw new MatchRoundActionForbiddenError(
        `Data inválida para ${field}. Utilize ISO-8601 em UTC com sufixo Z.`,
      );
    }
    return new Date(raw);
  }

  private summarizeMatches(
    matches: ReadonlyArray<{ readonly status: string }>,
  ): {
    total: number;
    confirmed: number;
    pendingApproval: number;
    conflict: number;
  } {
    let confirmed = 0;
    let pendingApproval = 0;
    let conflict = 0;
    for (const m of matches) {
      if (m.status === 'confirmed') confirmed += 1;
      else if (m.status === 'pending_approval') pendingApproval += 1;
      else if (m.status === 'conflict') conflict += 1;
    }
    return { total: matches.length, confirmed, pendingApproval, conflict };
  }
}
