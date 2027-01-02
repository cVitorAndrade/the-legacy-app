import { isStrictUtcIsoDateTime } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  MatchRepository,
  MatchRoundRepository,
} from '../../../domain/repositories/match.repository';
import {
  isActorParticipantInMatch,
  isMatchAdminRole,
} from '../../../domain/services/match-permissions.policy';
import { validateMatchScheduledAt } from '../../../domain/services/round-timeline.service';
import {
  MatchActionForbiddenError,
  MatchNotFoundError,
  MatchScheduleOutOfWindowError,
  MatchSeasonReadOnlyError,
  MatchStatusInvalidError,
  MatchVersionConflictError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';

export interface ProposeMatchScheduleRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly scheduledAtIso: string;
  readonly serverRoom?: string | null;
  readonly note?: string | null;
  readonly expectedVersion: number;
  readonly ipAddress?: string | null;
}

export interface AcceptMatchScheduleRequest {
  readonly federationId: string;
  readonly matchId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly actorClubId: string | null;
  readonly expectedVersion: number;
  readonly ipAddress?: string | null;
}

export interface MatchScheduleResponse {
  readonly matchId: string;
  readonly scheduleStatus: 'proposed' | 'agreed';
  readonly scheduledAt: string;
  readonly proposedByClubId: string | null;
  readonly serverRoom: string | null;
  readonly scheduleNote: string | null;
  readonly version: number;
}

/**
 * Regra: MAT-RPT-01, MAT-AUT-01, PLT-TIM-01 (A18-10, D5b)
 * Agendamento 100% opcional de partidas separando estritamente:
 * - `propose` (técnico propõe ou envia contraproposta → sempre `proposed`, nunca sobrescreve como `agreed`; admin em jogo de terceiros pode definir `agreed`);
 * - `accept` (adversário aceita exatamente o `scheduledAt` da proposta original sem alterá-lo → `agreed`).
 */
@Injectable()
export class ManageMatchScheduleUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async propose(
    request: ProposeMatchScheduleRequest,
  ): Promise<MatchScheduleResponse> {
    if (!isStrictUtcIsoDateTime(request.scheduledAtIso)) {
      throw new MatchScheduleOutOfWindowError(
        'Informe uma data e horário válidos em ISO-8601 UTC com sufixo Z.',
      );
    }
    const parsedDate = new Date(request.scheduledAtIso);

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
      if (match.status !== 'scheduled') {
        throw new MatchStatusInvalidError(
          'Somente partidas ainda agendadas (não iniciadas/confirmadas) podem receber horário.',
        );
      }

      const seasons = await this.federationReadPort.listSeasonsByFederation(
        request.federationId,
      );
      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }

      const actor = {
        userId: request.actorUserId,
        role: request.actorRole,
        clubId: request.actorClubId,
      };
      const playsInMatch = isActorParticipantInMatch(actor, match);
      const isAdmin = isMatchAdminRole(request.actorRole);

      // Regra: MAT-AUT-01 — comissário não agenda partidas de terceiros
      if (!playsInMatch && !isAdmin) {
        throw new MatchActionForbiddenError(
          'Apenas os técnicos participantes ou administradores podem agendar esta partida.',
        );
      }

      const round = match.competitionRoundId
        ? await this.roundRepository.findById(
            request.federationId,
            match.competitionRoundId,
          )
        : null;
      const now = this.clock.now();
      const validation = validateMatchScheduledAt({
        scheduledAt: parsedDate,
        now,
        round,
      });
      if (!validation.valid) {
        throw new MatchScheduleOutOfWindowError(
          validation.reason ?? 'Horário fora da janela oficial da rodada.',
        );
      }

      // Regra: A18-10 (D5b) — técnico (mesmo admin no próprio jogo) sempre envia `proposed`; apenas admin em jogo de terceiros define `agreed` diretamente
      const isThirdPartyAdminOverride = isAdmin && !playsInMatch;
      const nextStatus: 'proposed' | 'agreed' = isThirdPartyAdminOverride
        ? 'agreed'
        : 'proposed';
      const proposedByClubId = playsInMatch ? actor.clubId : null;

      const updated = match.withUpdate({
        scheduleStatus: nextStatus,
        scheduledAt: parsedDate,
        proposedByClubId,
        serverRoom: request.serverRoom?.trim() || null,
        scheduleNote: request.note?.trim() || null,
        updatedAt: now,
      });

      const saved = await this.matchRepository.saveWithOptimisticLock(
        updated,
        match.version,
      );
      if (!saved) {
        throw new MatchVersionConflictError();
      }

      if (isThirdPartyAdminOverride) {
        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          action: 'MATCH_SCHEDULE_SET_BY_ADMIN',
          entityType: 'Match',
          entityId: match.id,
          before: {
            scheduleStatus: match.scheduleStatus,
            scheduledAt: match.scheduledAt?.toISOString() ?? null,
          },
          after: {
            scheduleStatus: updated.scheduleStatus,
            scheduledAt: parsedDate.toISOString(),
            serverRoom: updated.serverRoom,
          },
          ipAddress: request.ipAddress ?? null,
        });
      }

      return {
        matchId: updated.id,
        scheduleStatus: nextStatus,
        scheduledAt: parsedDate.toISOString(),
        proposedByClubId: updated.proposedByClubId,
        serverRoom: updated.serverRoom,
        scheduleNote: updated.scheduleNote,
        version: updated.version,
      };
    });
  }

  async accept(
    request: AcceptMatchScheduleRequest,
  ): Promise<MatchScheduleResponse> {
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
      if (match.status !== 'scheduled') {
        throw new MatchStatusInvalidError(
          'A partida não está mais em estado agendável.',
        );
      }
      if (
        match.scheduleStatus !== 'proposed' ||
        match.scheduledAt === null ||
        match.proposedByClubId === null
      ) {
        throw new MatchStatusInvalidError(
          'Não existe proposta de horário pendente para aceitar nesta partida.',
        );
      }

      const seasons = await this.federationReadPort.listSeasonsByFederation(
        request.federationId,
      );
      const season = seasons.find((s) => s.id === match.seasonId);
      if (!season || season.status !== 'active') {
        throw new MatchSeasonReadOnlyError();
      }

      const actor = {
        userId: request.actorUserId,
        role: request.actorRole,
        clubId: request.actorClubId,
      };
      if (
        !isActorParticipantInMatch(actor, match) ||
        actor.clubId === match.proposedByClubId
      ) {
        throw new MatchActionForbiddenError(
          'Somente o técnico adversário pode aceitar a proposta de horário enviada.',
        );
      }

      const round = match.competitionRoundId
        ? await this.roundRepository.findById(
            request.federationId,
            match.competitionRoundId,
          )
        : null;
      const now = this.clock.now();
      const validation = validateMatchScheduledAt({
        scheduledAt: match.scheduledAt,
        now,
        round,
      });
      if (!validation.valid) {
        throw new MatchScheduleOutOfWindowError(
          validation.reason ??
            'O horário proposto não está mais dentro da janela válida da rodada. Envie uma contraproposta.',
        );
      }

      // Aceita EXATAMENTE o `scheduledAt` original da proposta (impede alteração unilateral silenciosa — A18-10)
      const updated = match.withUpdate({
        scheduleStatus: 'agreed',
        updatedAt: now,
      });
      const saved = await this.matchRepository.saveWithOptimisticLock(
        updated,
        match.version,
      );
      if (!saved) {
        throw new MatchVersionConflictError();
      }

      return {
        matchId: updated.id,
        scheduleStatus: 'agreed',
        scheduledAt: updated.scheduledAt!.toISOString(),
        proposedByClubId: updated.proposedByClubId,
        serverRoom: updated.serverRoom,
        scheduleNote: updated.scheduleNote,
        version: updated.version,
      };
    });
  }
}
