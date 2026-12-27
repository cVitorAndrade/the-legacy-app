import { Injectable } from '@nestjs/common';
import { SquadGamePlan } from 'src/modules/squad/domain/entities/squad-game-plan.entity';
import {
  SQUAD_MAX_PLAYERS,
  SQUAD_MIN_PLAYABLE_PLAYERS,
} from 'src/modules/squad/domain/enums/squad.enum';
import {
  SquadGamePlanRepository,
  SquadRosterPlayerRecord,
} from 'src/modules/squad/domain/repositories/squad-game-plan.repository';
import {
  buildInitialSquadGamePlan364B,
  canUserEditClubSquad,
} from 'src/modules/squad/domain/services/pes6-tactics.service';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  selectActiveOrDraftSeason,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/pes6/pes6-squad.constants';
import {
  GetClubSquadResponseDto,
  SquadGamePlanWireDto,
  resolveSquadPlayerMarketValue,
  serializeSquadGamePlan,
  serializeSquadPlayer,
} from '../../dtos/squad-serialization.dto';
import {
  SquadClubNotFoundError,
  SquadFederationNotFoundError,
  SquadSeasonNotFoundError,
} from '../../errors/squad.errors';
import { SquadFederationReadPort } from '../../ports/squad-federation-read.port';

export interface GetClubSquadInput {
  federationId: string;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  clubId?: string;
  seasonId?: string;
}

function sortRosterForDisplay(
  roster: SquadRosterPlayerRecord[],
  starterIds: readonly string[] | null,
): SquadRosterPlayerRecord[] {
  const starterOrder = new Map<string, number>();
  if (starterIds) {
    starterIds.forEach((id, idx) => starterOrder.set(id, idx));
  }

  return [...roster].sort((a, b) => {
    const aStart = starterOrder.get(a.playerId);
    const bStart = starterOrder.get(b.playerId);
    if (aStart !== undefined && bStart !== undefined) {
      return aStart - bStart;
    }
    if (aStart !== undefined) return -1;
    if (bStart !== undefined) return 1;

    const aSlot = a.optSlotIndex ?? 999;
    const bSlot = b.optSlotIndex ?? 999;
    if (aSlot !== bSlot) return aSlot - bSlot;
    if (b.overall !== a.overall) return b.overall - a.overall;
    return a.shirtNumber - b.shirtNumber;
  });
}

/**
 * Consulta estritamente somente leitura (zero mutações em GET) do elenco, contratos e plano tático 364B.
 * Regras: SQD-PLY-01, SQD-TAC-01, SQD-AUT-01, FED-MEM-02, PLT-TEN-02.
 */
@Injectable()
export class GetClubSquadUseCase {
  constructor(
    private readonly federationReadPort: SquadFederationReadPort,
    private readonly squadGamePlanRepository: SquadGamePlanRepository,
  ) {}

  async execute(input: GetClubSquadInput): Promise<GetClubSquadResponseDto> {
    const federation = await this.federationReadPort.findFederationMeta(
      input.federationId,
    );
    if (!federation) {
      throw new SquadFederationNotFoundError();
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      federation.id,
    );
    if (seasons.length === 0) {
      throw new SquadSeasonNotFoundError(input.seasonId);
    }

    const selectedSeason = input.seasonId
      ? seasons.find((s) => s.id === input.seasonId)
      : selectActiveOrDraftSeason(seasons);

    if (!selectedSeason) {
      throw new SquadSeasonNotFoundError(input.seasonId);
    }

    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      federation.id,
      selectedSeason.id,
    );
    if (seasonClubs.length === 0) {
      throw new SquadClubNotFoundError(input.clubId);
    }

    const targetClub = input.clubId
      ? seasonClubs.find((c) => c.clubId === input.clubId)
      : ((input.viewerClubId
          ? seasonClubs.find((c) => c.clubId === input.viewerClubId)
          : undefined) ?? seasonClubs[0]);

    if (!targetClub) {
      throw new SquadClubNotFoundError(input.clubId);
    }

    const isReadOnly = selectedSeason.status === 'finished';
    const isLiveDraftPending = deriveIsLiveDraftPending(selectedSeason);
    const isPreDrawnRoster = deriveIsPreDrawnRoster(selectedSeason);

    // Regra: FED-MEM-02 — usa função pura compartilhada de visibilidade pré-sorteio
    const isRosterMasked = shouldMaskClubRoster({
      hidePreDrawnRoster: federation.hidePreDrawnRoster,
      isPreDrawnRoster,
      assignmentMode: federation.assignmentMode,
      viewerRole: input.viewerRole,
      viewerClubId: input.viewerClubId,
      clubId: targetClub.clubId,
      isOccupied: targetClub.managerUserId !== null,
    });

    const salariesEnabled =
      selectedSeason.financesConfig['salariesEnabled'] !== false;
    const canEdit =
      !isReadOnly &&
      !isLiveDraftPending &&
      !isRosterMasked &&
      canUserEditClubSquad({
        viewerRole: input.viewerRole,
        viewerClubId: input.viewerClubId,
        targetClubId: targetClub.clubId,
      });

    const clubSelectorItems = seasonClubs.map((club) => ({
      id: club.clubId,
      name: club.name,
      abbreviation: club.abbreviation,
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      logoUrl: club.logoUrl,
      divisionId: club.divisionId,
      divisionName: club.divisionName,
      divisionLevel: club.divisionLevel,
      managerName: club.managerName,
      managerUsername: club.managerUsername,
      isMine: input.viewerClubId !== null && club.clubId === input.viewerClubId,
    }));

    if (isRosterMasked) {
      return {
        federation: {
          id: federation.id,
          name: federation.name,
          slug: federation.slug,
          currencySymbol: federation.currencySymbol,
        },
        season: {
          id: selectedSeason.id,
          number: selectedSeason.number,
          name: selectedSeason.name,
          status: selectedSeason.status,
          isReadOnly,
          isLiveDraftPending,
          salariesEnabled,
        },
        seasons: seasons.map((s) => ({
          id: s.id,
          number: s.number,
          name: s.name,
          status: s.status,
        })),
        viewer: {
          role: input.viewerRole,
          clubId: input.viewerClubId,
          canEdit: false,
        },
        club: {
          id: targetClub.clubId,
          optClubIndex: targetClub.optClubIndex,
          name: targetClub.name,
          abbreviation: targetClub.abbreviation,
          primaryColor: targetClub.primaryColor,
          secondaryColor: targetClub.secondaryColor,
          logoUrl: targetClub.logoUrl,
          divisionId: targetClub.divisionId,
          divisionName: targetClub.divisionName,
          divisionLevel: targetClub.divisionLevel,
          isEconomyFrozen: targetClub.isEconomyFrozen,
          managerUserId: targetClub.managerUserId,
          managerName: targetClub.managerName,
          managerUsername: targetClub.managerUsername,
        },
        clubs: clubSelectorItems,
        isRosterMasked: true,
        roster: [],
        gamePlan: null,
        summary: {
          rosterCount: 0,
          maxRosterSize: SQUAD_MAX_PLAYERS,
          totalPayrollPerRound: 0,
          totalMarketValue: 0,
          averageOverall: 0,
          averageAge: 0,
          startersAverageOverall: 0,
          listedForSaleCount: 0,
          listedForLoanCount: 0,
          onLoanCount: 0,
        },
        recentAuditLogs: [],
      };
    }

    const rawRoster =
      await this.squadGamePlanRepository.findClubRosterWithPlayers({
        federationId: federation.id,
        seasonId: selectedSeason.id,
        clubId: targetClub.clubId,
      });

    const persistedPlan =
      await this.squadGamePlanRepository.findBySeasonAndClub({
        federationId: federation.id,
        seasonId: selectedSeason.id,
        clubId: targetClub.clubId,
      });

    let serializedPlan: SquadGamePlanWireDto | null = null;
    if (persistedPlan) {
      serializedPlan = serializeSquadGamePlan(persistedPlan);
    } else if (
      !isLiveDraftPending &&
      rawRoster.length >= SQUAD_MIN_PLAYABLE_PLAYERS
    ) {
      // Fallback puramente em memória e determinístico (version=0, zero escrita no GET)
      const optFormation =
        federation.optSnapshotId && targetClub.optClubIndex !== null
          ? await this.federationReadPort.findOptClubFormation({
              optSnapshotId: federation.optSnapshotId,
              optClubIndex: targetClub.optClubIndex,
            })
          : null;

      const initialData = buildInitialSquadGamePlan364B({
        roster: rawRoster.map((p) => ({
          playerId: p.playerId,
          optSlotIndex: p.optSlotIndex,
          registeredPosition: p.registeredPosition,
          playablePositions: p.playablePositions,
          overall: p.overall,
          attributes99: p.attributes99,
        })),
        optFormation,
        preserveOptStarterSlots: false,
      });

      const validated = new SquadGamePlan(
        {
          federationId: federation.id,
          seasonId: selectedSeason.id,
          clubId: targetClub.clubId,
          ...initialData,
          version: 1,
          createdAt: selectedSeason.updatedAt,
          updatedAt: selectedSeason.updatedAt,
        },
        `virtual:${selectedSeason.id}:${targetClub.clubId}`,
      );

      serializedPlan = {
        ...serializeSquadGamePlan(validated),
        version: 0,
      };
    }

    const orderedRoster = sortRosterForDisplay(
      rawRoster,
      serializedPlan?.starterPlayerIds ?? null,
    );
    const serializedRoster = orderedRoster.map(serializeSquadPlayer);
    const starterSet = new Set(serializedPlan?.starterPlayerIds ?? []);
    const starters = serializedRoster.filter((p) => starterSet.has(p.id));

    const rosterCount = orderedRoster.length;

    // Regra: tempo-dinheiro-e-unidades — somas monetárias estritamente em BigInt antes de serializar
    let totalPayrollBigInt = 0n;
    let totalMarketValueBigInt = 0n;
    for (const player of orderedRoster) {
      totalPayrollBigInt += player.salary;
      totalMarketValueBigInt += resolveSquadPlayerMarketValue(player);
    }

    const averageOverall =
      rosterCount > 0
        ? Math.round(
            (serializedRoster.reduce((sum, p) => sum + p.overall, 0) /
              rosterCount) *
              10,
          ) / 10
        : 0;
    const averageAge =
      rosterCount > 0
        ? Math.round(
            (serializedRoster.reduce((sum, p) => sum + p.age, 0) /
              rosterCount) *
              10,
          ) / 10
        : 0;
    const startersAverageOverall =
      starters.length > 0
        ? Math.round(
            (starters.reduce((sum, p) => sum + p.overall, 0) /
              starters.length) *
              10,
          ) / 10
        : 0;

    const recentAuditLogs =
      await this.federationReadPort.listRecentSquadAuditLogs({
        federationId: federation.id,
        clubId: targetClub.clubId,
        limit: 12,
      });

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        currencySymbol: federation.currencySymbol,
      },
      season: {
        id: selectedSeason.id,
        number: selectedSeason.number,
        name: selectedSeason.name,
        status: selectedSeason.status,
        isReadOnly,
        isLiveDraftPending,
        salariesEnabled,
      },
      seasons: seasons.map((s) => ({
        id: s.id,
        number: s.number,
        name: s.name,
        status: s.status,
      })),
      viewer: {
        role: input.viewerRole,
        clubId: input.viewerClubId,
        canEdit,
      },
      club: {
        id: targetClub.clubId,
        optClubIndex: targetClub.optClubIndex,
        name: targetClub.name,
        abbreviation: targetClub.abbreviation,
        primaryColor: targetClub.primaryColor,
        secondaryColor: targetClub.secondaryColor,
        logoUrl: targetClub.logoUrl,
        divisionId: targetClub.divisionId,
        divisionName: targetClub.divisionName,
        divisionLevel: targetClub.divisionLevel,
        isEconomyFrozen: targetClub.isEconomyFrozen,
        managerUserId: targetClub.managerUserId,
        managerName: targetClub.managerName,
        managerUsername: targetClub.managerUsername,
      },
      clubs: clubSelectorItems,
      isRosterMasked: false,
      roster: serializedRoster,
      gamePlan: serializedPlan,
      summary: {
        rosterCount,
        maxRosterSize: SQUAD_MAX_PLAYERS,
        totalPayrollPerRound: bigIntToSafeMonetaryNumber(totalPayrollBigInt),
        totalMarketValue: bigIntToSafeMonetaryNumber(totalMarketValueBigInt),
        averageOverall,
        averageAge,
        startersAverageOverall,
        listedForSaleCount: serializedRoster.filter(
          (p) => p.transferListing === 'for_sale',
        ).length,
        listedForLoanCount: serializedRoster.filter(
          (p) => p.transferListing === 'for_loan',
        ).length,
        onLoanCount: serializedRoster.filter((p) => p.isOnLoan).length,
      },
      recentAuditLogs,
    };
  }
}
