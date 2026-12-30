import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  SQUAD_TRANSFER_LISTINGS,
  SquadTransferListing,
} from 'src/modules/squad/domain/enums/squad.enum';
import { SquadGamePlanRepository } from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import { canUserEditClubSquad } from 'src/modules/squad/domain/services/pes6-tactics.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { parseSquadOperationsPolicy } from '../../dtos/squad-serialization.dto';
import {
  InvalidTransferListingError,
  SquadClubEconomyFrozenError,
  SquadClubNotFoundError,
  SquadDraftPendingError,
  SquadEditForbiddenError,
  SquadFederationNotFoundError,
  SquadLoanedPlayerCannotBeListedError,
  SquadLoansDisabledError,
  SquadMarketClosedError,
  SquadPlayerNotFoundError,
  SquadRetiredPlayerCannotBeListedError,
  SquadSeasonNotFoundError,
  SquadSeasonReadOnlyError,
} from '../../errors/squad.errors';
import {
  SquadClubAuditEntry,
  SquadFederationReadPort,
} from '../../ports/squad-federation-read.port';

const VALID_LISTINGS: ReadonlySet<string> = new Set(SQUAD_TRANSFER_LISTINGS);

export interface UpdatePlayerTransferListingInput {
  federationId: string;
  clubId: string;
  playerId: string;
  transferListing: SquadTransferListing;
  actorUserId: string;
  actorName?: string;
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  ipAddress?: string | null;
}

export interface UpdatePlayerTransferListingResponse {
  playerId: string;
  previousTransferListing: SquadTransferListing;
  transferListing: SquadTransferListing;
  auditEntry?: SquadClubAuditEntry | null;
}

function formatListingLabel(listing: SquadTransferListing): string {
  if (listing === 'for_sale') return 'À Venda';
  if (listing === 'for_loan') return 'Disponível p/ Empréstimo';
  return 'Fora da Vitrine';
}

/**
 * Atualiza a disponibilidade do jogador na vitrine (`none | for_sale | for_loan`) sob lock `FOR UPDATE`,
 * aplicando estritamente `MKT-LOA-01`, `MKT-TRF-02`, `FED-MEM-07`, `DRF-CFG-01`, `SQD-AUT-01` e `PLT-AUD-01`.
 */
@Injectable()
export class UpdatePlayerTransferListingUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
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

    // Regra: DRF-CFG-01 (A16-01) — bloqueia vitrine durante draft pendente ou em andamento
    if (
      deriveIsLiveDraftPending(activeSeason) ||
      (await this.federationReadPort.hasActiveDraftSession({
        federationId: federation.id,
        seasonId: activeSeason.id,
      }))
    ) {
      throw new SquadDraftPendingError();
    }

    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      federation.id,
      activeSeason.id,
    );
    const targetClub = seasonClubs.find((c) => c.clubId === input.clubId);
    if (!targetClub) {
      throw new SquadClubNotFoundError(input.clubId);
    }

    const operationsPolicy = parseSquadOperationsPolicy(
      activeSeason.operationsConfig,
    );

    if (input.transferListing !== 'none') {
      // Regra: FED-MEM-07, SQD-AUT-01 (A16-01, D3) — clube vago/congelado não opera vitrine
      if (targetClub.isEconomyFrozen) {
        throw new SquadClubEconomyFrozenError();
      }
      // Regra: MKT-TRF-02, MKT-LOA-01 (A10-04, A16-01) — mercado fechado sem janela de emergência
      if (
        operationsPolicy.windowRegime === 'closed' &&
        !operationsPolicy.hasOpenEmergencyWindow
      ) {
        throw new SquadMarketClosedError();
      }
      // Regra: MKT-LOA-01 (A10-04, A16-01) — empréstimos desativados na federação
      if (
        input.transferListing === 'for_loan' &&
        !operationsPolicy.loansEnabled
      ) {
        throw new SquadLoansDisabledError();
      }
    }

    const now = this.clock.now();

    return this.transactionManagerService.execute(async () => {
      const locked =
        await this.squadGamePlanRepository.lockAndFindClubPlayerForListing({
          federationId: federation.id,
          seasonId: activeSeason.id,
          clubId: targetClub.clubId,
          playerId: input.playerId,
        });

      if (!locked) {
        throw new SquadPlayerNotFoundError(input.playerId);
      }

      if (input.transferListing !== 'none') {
        // Regra: MKT-LOA-01 (A10-04, A16-01) — atleta emprestado não pode ser listado
        if (locked.isOnLoan) {
          throw new SquadLoanedPlayerCannotBeListedError();
        }
        // Regra: TRN-AGE-01 (A16-01) — atleta aposentado não pode ser listado
        if (locked.isRetired) {
          throw new SquadRetiredPlayerCannotBeListedError();
        }
      }

      const previousListing = locked.transferListing;
      let auditEntry: SquadClubAuditEntry | null = null;

      if (previousListing !== input.transferListing) {
        await this.squadGamePlanRepository.savePlayerTransferListing({
          federationId: federation.id,
          clubPlayerId: locked.clubPlayerId,
          transferListing: input.transferListing,
          updatedAt: now,
        });

        const recordedAudit = await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          action: 'SQUAD_TRANSFER_LISTING_UPDATED',
          entityType: 'ClubPlayer',
          entityId: targetClub.clubId,
          before: {
            seasonId: activeSeason.id,
            playerId: locked.playerId,
            playerName: locked.playerName,
            transferListing: previousListing,
          },
          after: {
            seasonId: activeSeason.id,
            clubId: targetClub.clubId,
            playerId: locked.playerId,
            playerName: locked.playerName,
            transferListing: input.transferListing,
          },
          ipAddress: input.ipAddress ?? null,
        });

        auditEntry = {
          id: recordedAudit.id,
          action: 'SQUAD_TRANSFER_LISTING_UPDATED',
          actorName: input.actorName?.trim() || 'Gestor',
          summary: `${locked.playerName} marcado como "${formatListingLabel(input.transferListing)}".`,
          timestampIso: recordedAudit.createdAt.toISOString(),
        };
      }

      return {
        playerId: locked.playerId,
        previousTransferListing: previousListing,
        transferListing: input.transferListing,
        auditEntry,
      };
    });
  }
}
