import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  SQUAD_TRANSFER_LISTINGS,
  SquadTransferListing,
} from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { canUserEditClubSquad } from 'src/modules/squad/domain/services/pes6-tactics.service';
import {
  InvalidTransferListingError,
  SquadClubNotFoundError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadPlayerNotFoundError,
  SquadSeasonNotFoundError,
  SquadSeasonReadOnlyError,
} from '../../errors/squad.errors';
import { SquadFederationReadPort } from '../../ports/squad-federation-read.port';

const VALID_LISTINGS: ReadonlySet<string> = new Set(SQUAD_TRANSFER_LISTINGS);

export interface UpdatePlayerTransferListingInput {
  federationId: string;
  clubId: string;
  playerId: string;
  transferListing: SquadTransferListing;
  actorUserId: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
}

export interface UpdatePlayerTransferListingResponse {
  playerId: string;
  previousTransferListing: SquadTransferListing;
  transferListing: SquadTransferListing;
}

/**
 * Atualiza a disponibilidade do jogador na vitrine (none | for_sale | for_loan).
 * Regras: SQD-AUT-01.
 */
@Injectable()
export class UpdatePlayerTransferListingUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: UpdatePlayerTransferListingInput,
  ): Promise<UpdatePlayerTransferListingResponse> {
    if (
      !canUserEditClubSquad({
        viewerRole: input.actorRole,
        viewerClubId: input.actorClubId,
        targetClubId: input.clubId,
      })
    ) {
      throw new SquadEditForbiddenError();
    }

    if (!VALID_LISTINGS.has(input.transferListing)) {
      throw new InvalidTransferListingError(String(input.transferListing));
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
      const updated =
        await this.squadGamePlanRepository.updatePlayerTransferListing({
          federationId: federation.id,
          seasonId: activeSeason.id,
          clubId: targetClub.clubId,
          playerId: input.playerId,
          transferListing: input.transferListing,
          updatedAt: now,
        });

      if (!updated) {
        throw new SquadPlayerNotFoundError(input.playerId);
      }

      if (updated.previousListing !== input.transferListing) {
        await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'SQUAD_TRANSFER_LISTING_UPDATED',
          entityType: 'ClubPlayer',
          entityId: targetClub.clubId,
          before: {
            playerId: input.playerId,
            transferListing: updated.previousListing,
          },
          after: {
            clubId: targetClub.clubId,
            playerId: input.playerId,
            transferListing: input.transferListing,
          },
          ipAddress: input.ipAddress ?? null,
        });

        await this.enqueueOutboxEventUseCase.execute({
          federationId: federation.id,
          aggregateType: 'ClubPlayer',
          aggregateId: input.playerId,
          eventType: 'SquadTransferListingUpdated',
          payload: {
            federationId: federation.id,
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            playerId: input.playerId,
            transferListing: input.transferListing,
          },
        });
      }

      return {
        playerId: input.playerId,
        previousTransferListing: updated.previousListing,
        transferListing: input.transferListing,
      };
    });
  }
}
