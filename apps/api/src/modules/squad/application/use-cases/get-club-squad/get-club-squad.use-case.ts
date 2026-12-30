import { Injectable } from '@nestjs/common';
import {
  calculateAverageOverall,
  calculateStartingElevenAverageOverall,
} from '@repo/contracts';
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
import {
  parseSharedLoanSalaryPayer,
  parseSharedOvrReferenceValueEnabled,
  parseSharedOvrReferenceValueTiers,
  parseSharedOvrSalaryTiers,
  resolveSharedPlayerMarketValue,
  resolveSharedPlayerPayrollEvaluation,
} from 'src/shared/domain/pes6/pes6-salary.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/pes6/pes6-squad.constants';
import {
  GetClubSquadResponseDto,
  SquadGamePlanWireDto,
  SquadMarketValueBasis,
  parseSquadOperationsPolicy,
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
 * Regras: SQD-PLY-01, SQD-TAC-01, SQD-OVR-01, SQD-AUT-01, FED-MEM-02, FIN-SAL-01, FIN-VAL-01, MKT-LOA-01, PLT-TEN-02.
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

    const isReadOnly = selectedSeason.status === 'finished';

    // Regra: CMP-TEM-01 (A16-04) — em temporada `finished`, resolve técnico histórico via club_manager_tenures
    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      federation.id,
      selectedSeason.id,
      { isFinishedSeason: isReadOnly },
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

    const isLiveDraftPending = deriveIsLiveDraftPending(selectedSeason);
    const hasActiveDraftSession = isReadOnly
      ? false
      : await this.federationReadPort.hasActiveDraftSession({
          federationId: federation.id,
          seasonId: selectedSeason.id,
        });
    const isDraftLocked = isLiveDraftPending || hasActiveDraftSession;

    // Regra: FED-MEM-02 (A16-02) — mascaramento só existe em balanced_auto + pre_deploy e nunca em temporada encerrada
    const isPreDrawnRoster =
      !isReadOnly && deriveIsPreDrawnRoster(selectedSeason);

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
    const loanSalaryPayer = parseSharedLoanSalaryPayer(
      selectedSeason.financesConfig,
    );
    const salaryTiers = parseSharedOvrSalaryTiers(
      selectedSeason.financesConfig,
    );
    const ovrReferenceValueEnabled = parseSharedOvrReferenceValueEnabled(
      selectedSeason.financesConfig,
    );
    const ovrReferenceValueTiers = parseSharedOvrReferenceValueTiers(
      selectedSeason.financesConfig,
    );
    const operationsPolicy = parseSquadOperationsPolicy(
      selectedSeason.operationsConfig,
    );

    const canEdit =
      !isReadOnly &&
      !isDraftLocked &&
      !isRosterMasked &&
      canUserEditClubSquad({
        viewerRole: input.viewerRole,
        viewerClubId: input.viewerClubId,
        targetClubId: targetClub.clubId,
      });

    // Regra: MKT-LOA-01, MKT-TRF-02, FED-MEM-07 (A10-04, A16-01, D3)
    const canListForSale =
      canEdit &&
      !targetClub.isEconomyFrozen &&
      (operationsPolicy.windowRegime !== 'closed' ||
        operationsPolicy.hasOpenEmergencyWindow);
    const canListForLoan = canListForSale && operationsPolicy.loansEnabled;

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

    const seasonMetaDto = {
      id: selectedSeason.id,
      number: selectedSeason.number,
      name: selectedSeason.name,
      status: selectedSeason.status,
      isReadOnly,
      isLiveDraftPending: isDraftLocked,
      salariesEnabled,
      loanSalaryPayer,
      ovrReferenceValueEnabled,
      loansEnabled: operationsPolicy.loansEnabled,
      windowRegime: operationsPolicy.windowRegime,
      hasOpenEmergencyWindow: operationsPolicy.hasOpenEmergencyWindow,
      canListForSale,
      canListForLoan,
      trainingEnabled: operationsPolicy.trainingEnabled,
      trainingAllowPositions: operationsPolicy.trainingAllowPositions,
    };

    if (isRosterMasked) {
      return {
        federation: {
          id: federation.id,
          name: federation.name,
          slug: federation.slug,
          currencySymbol: federation.currencySymbol,
          timezone: federation.timezone,
        },
        season: seasonMetaDto,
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
          totalMarketValue: null,
          marketValueBasis: 'none',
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

    const [rawRoster, persistedPlan, loanedOutForPayroll, recentAuditLogs] =
      await Promise.all([
        this.squadGamePlanRepository.findClubRosterWithPlayers({
          federationId: federation.id,
          seasonId: selectedSeason.id,
          clubId: targetClub.clubId,
        }),
        this.squadGamePlanRepository.findBySeasonAndClub({
          federationId: federation.id,
          seasonId: selectedSeason.id,
          clubId: targetClub.clubId,
        }),
        salariesEnabled && loanSalaryPayer === 'origin_club'
          ? this.squadGamePlanRepository.findLoanedOutPlayersForPayroll({
              federationId: federation.id,
              seasonId: selectedSeason.id,
              originClubId: targetClub.clubId,
            })
          : Promise.resolve([]),
        this.federationReadPort.listRecentSquadAuditLogs({
          federationId: federation.id,
          clubId: targetClub.clubId,
          seasonId: selectedSeason.id,
          limit: 12,
        }),
      ]);

    let serializedPlan: SquadGamePlanWireDto | null = null;
    if (!isDraftLocked && persistedPlan) {
      serializedPlan = serializeSquadGamePlan(persistedPlan);
    } else if (
      !isDraftLocked &&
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
          overall: isReadOnly ? (p.closingOverall ?? p.overall) : p.overall,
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
    const serializationContext = {
      isHistoricalSeason: isReadOnly,
      salariesEnabled,
      loanSalaryPayer,
      salaryTiers,
      ovrReferenceValueEnabled,
      ovrReferenceValueTiers,
    };
    const serializedRoster = orderedRoster.map((player) =>
      serializeSquadPlayer(player, serializationContext),
    );
    const starterSet = new Set(serializedPlan?.starterPlayerIds ?? []);
    const starters = serializedRoster.filter((p) => starterSet.has(p.id));

    const rosterCount = orderedRoster.length;

    // Regra: FIN-SAL-01 (T03-01), FIN-VAL-01 (A16-03) — somas estritamente em BigInt com função única compartilhada
    let totalPayrollBigInt = 0n;
    let totalMarketValueBigInt = 0n;
    let hasAnyPositiveAcquiredPrice = false;
    let hasAnyResolvedMarketValue = false;

    for (const player of orderedRoster) {
      const effectiveOverall = isReadOnly
        ? (player.closingOverall ?? player.overall)
        : player.overall;

      const payrollEval = resolveSharedPlayerPayrollEvaluation({
        overall: effectiveOverall,
        currentContractSalary: player.salary,
        isOnLoan: player.isOnLoan,
        isLoanedOutByClub: false,
        salariesEnabled,
        loanSalaryPayer,
        tiers: salaryTiers,
      });
      totalPayrollBigInt += payrollEval.roundSalary;

      // Atletas recebidos por empréstimo não entram no patrimônio próprio do clube receptor
      if (!player.isOnLoan) {
        if (player.acquiredPrice > 0n) {
          hasAnyPositiveAcquiredPrice = true;
        }
        const marketVal = resolveSharedPlayerMarketValue({
          overall: effectiveOverall,
          acquiredPrice: player.acquiredPrice,
          ovrReferenceValueEnabled,
          ovrReferenceValueTiers,
        });
        if (marketVal !== null) {
          totalMarketValueBigInt += marketVal;
          hasAnyResolvedMarketValue = true;
        }
      }
    }

    // Regra: FIN-SAL-01 (T03-01) — inclui atletas cedidos na folha do clube de origem quando `loanSalaryPayer = 'origin_club'`
    for (const loanedOut of loanedOutForPayroll) {
      const effectiveOverall = isReadOnly
        ? (loanedOut.closingOverall ?? loanedOut.overall)
        : loanedOut.overall;
      const payrollEval = resolveSharedPlayerPayrollEvaluation({
        overall: effectiveOverall,
        currentContractSalary: loanedOut.salary,
        isOnLoan: true,
        isLoanedOutByClub: true,
        salariesEnabled,
        loanSalaryPayer,
        tiers: salaryTiers,
      });
      totalPayrollBigInt += payrollEval.roundSalary;
    }

    const marketValueBasis: SquadMarketValueBasis = !hasAnyResolvedMarketValue
      ? 'none'
      : ovrReferenceValueEnabled && ovrReferenceValueTiers.length > 0
        ? 'ovr_table'
        : hasAnyPositiveAcquiredPrice
          ? 'acquired_cost'
          : 'none';

    // Regra: SQD-OVR-01 (T01-07, A16-15) — médias com 1 casa decimal sobre o OVR natural (XI Titular do Plano A)
    const averageOverall =
      calculateAverageOverall(serializedRoster.map((p) => p.overall)) ?? 0;
    const averageAge =
      calculateAverageOverall(serializedRoster.map((p) => p.age)) ?? 0;
    const startersAverageOverall =
      calculateStartingElevenAverageOverall(starters.map((p) => p.overall)) ??
      0;

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        currencySymbol: federation.currencySymbol,
        timezone: federation.timezone,
      },
      season: seasonMetaDto,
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
        totalMarketValue:
          marketValueBasis === 'none'
            ? null
            : bigIntToSafeMonetaryNumber(totalMarketValueBigInt),
        marketValueBasis,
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
