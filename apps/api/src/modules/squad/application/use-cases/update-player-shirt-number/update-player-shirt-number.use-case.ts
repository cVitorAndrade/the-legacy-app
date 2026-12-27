import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import {
  SQUAD_SHIRT_MAX,
  SQUAD_SHIRT_MIN,
} from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { canUserEditClubSquad } from 'src/modules/squad/domain/services/pes6-tactics.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  InvalidShirtNumberError,
  SquadClubNotFoundError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadPlayerNotFoundError,
  SquadSeasonNotFoundError,
  SquadSeasonReadOnlyError,
} from '../../errors/squad.errors';
import { SquadFederationReadPort } from '../../ports/squad-federation-read.port';

export interface UpdatePlayerShirtNumberInput {
  federationId: string;
  clubId: string;
  playerId: string;
  shirtNumber: number;
  actorUserId: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
}

export interface UpdatePlayerShirtNumberResponse {
  playerId: string;
  previousShirtNumber: number;
  shirtNumber: number;
  swappedWithPlayerId: string | null;
  swappedWithPlayerName: string | null;
}

/**
 * Altera o número de camisa (1..99) de um jogador no elenco da temporada ativa,
 * sob lock pessimista ordenado (`FOR UPDATE`) com troca atômica via número livre temporário,
 * auditoria e evento de outbox.
 * Regras: SQD-ELE-02, SQD-AUT-01.
 */
@Injectable()
export class UpdatePlayerShirtNumberUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: UpdatePlayerShirtNumberInput,
  ): Promise<UpdatePlayerShirtNumberResponse> {
    if (
      !canUserEditClubSquad({
        viewerRole: input.actorRole,
        viewerClubId: input.actorClubId,
        targetClubId: input.clubId,
      })
    ) {
      throw new SquadEditForbiddenError();
    }

    if (
      !Number.isInteger(input.shirtNumber) ||
      input.shirtNumber < SQUAD_SHIRT_MIN ||
      input.shirtNumber > SQUAD_SHIRT_MAX
    ) {
      throw new InvalidShirtNumberError(input.shirtNumber);
    }

    const federation = await this.federationReadPort.findFederationMeta(
      input.federationId,
    );
    if (!federation) {
      throw new SquadFederationNotFoundError();
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      federation.id,
    );
    const activeSeason = selectActiveOrDraftSeason(seasons);
    if (!activeSeason) {
      throw new SquadSeasonNotFoundError();
    }
    if (activeSeason.status === 'finished') {
      throw new SquadSeasonReadOnlyError();
    }

    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      federation.id,
      activeSeason.id,
    );
    const targetClub = seasonClubs.find((c) => c.clubId === input.clubId);
    if (!targetClub) {
      throw new SquadClubNotFoundError(input.clubId);
    }

    const now = this.clock.now();

    return this.transactionManagerService.execute(async () => {
      const swapResult =
        await this.squadGamePlanRepository.updatePlayerShirtNumberAtomicSwap({
          federationId: federation.id,
          seasonId: activeSeason.id,
          clubId: targetClub.clubId,
          playerId: input.playerId,
          newShirtNumber: input.shirtNumber,
          tempFreeShirtNumber: null,
          updatedAt: now,
        });

      if (!swapResult) {
        throw new SquadPlayerNotFoundError(input.playerId);
      }

      if (swapResult.previousShirtNumber !== swapResult.newShirtNumber) {
        await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'SQUAD_SHIRT_NUMBER_UPDATED',
          entityType: 'ClubPlayer',
          entityId: targetClub.clubId,
          before: {
            playerId: swapResult.playerId,
            playerName: swapResult.playerName,
            shirtNumber: swapResult.previousShirtNumber,
          },
          after: {
            clubId: targetClub.clubId,
            playerId: swapResult.playerId,
            playerName: swapResult.playerName,
            shirtNumber: swapResult.newShirtNumber,
            swappedWithPlayerId: swapResult.swappedWithPlayerId,
            swappedWithPlayerName: swapResult.swappedWithPlayerName,
          },
          ipAddress: input.ipAddress ?? null,
        });

        await this.enqueueOutboxEventUseCase.execute({
          federationId: federation.id,
          aggregateType: 'ClubPlayer',
          aggregateId: swapResult.playerId,
          eventType: 'SquadShirtNumberUpdated',
          payload: {
            federationId: federation.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            playerId: swapResult.playerId,
            previousShirtNumber: swapResult.previousShirtNumber,
            shirtNumber: swapResult.newShirtNumber,
            swappedWithPlayerId: swapResult.swappedWithPlayerId,
          },
        });
      }

      return {
        playerId: swapResult.playerId,
        previousShirtNumber: swapResult.previousShirtNumber,
        shirtNumber: swapResult.newShirtNumber,
        swappedWithPlayerId: swapResult.swappedWithPlayerId,
        swappedWithPlayerName: swapResult.swappedWithPlayerName,
      };
    });
  }
}
