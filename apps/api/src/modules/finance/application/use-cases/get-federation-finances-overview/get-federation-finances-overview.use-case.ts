import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ClubRosterStats } from 'src/modules/club/domain/repositories/club-player.repository';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import {
  ClubPayrollPlayerInput,
  canViewerInspectAllClubs,
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeMinimumAllowedAvailableBalance,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  SerializedFederationFinancePolicyDto,
  serializeFinancePolicy,
} from '../../dtos/finance-serialization.dto';
import { FinanceFederationNotFoundError } from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';

export interface GetFederationFinancesOverviewRequest {
  federationId: string;
  viewerUserId: string;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  seasonId?: string;
}

export interface LeagueClubFinanceRowDto {
  clubId: string;
  clubName: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  managerUsername: string | null;
  isCurrentUserClub: boolean;
  isEconomyFrozen: boolean;
  isMasked: boolean;
  canInspect: boolean;
  accountingBalance: number | null;
  availableBalance: number | null;
  escrowReserved: number | null;
  estimatedRoundPayroll: number | null;
  transferMargin: number | null;
  salaryCapUsagePercent: number | null;
  averageOvr: number | null;
  squadCount: number;
  currentRoundNumber: number;
  standingPosition: number | null;
}

export interface FinanceSeasonOptionDto {
  id: string;
  number: number;
  name: string;
  status: string;
  isLiveDraftPending: boolean;
}

export interface FinanceAuditItemDto {
  id: string;
  action: string;
  actorName: string;
  summary: string;
  timestampIso: string;
}

export interface GetFederationFinancesOverviewResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    currencySymbol: string;
    currencyPreset: string;
    economyModel: string | null;
    patchUsed: string;
    organizerName: string;
  };
  viewer: {
    role: FederationMemberRole;
    clubId: string | null;
    canWriteTreasury: boolean;
    canInspectAllClubs: boolean;
    defaultInspectClubId: string | null;
  };
  activeSeason: FinanceSeasonOptionDto | null;
  selectedSeason: FinanceSeasonOptionDto | null;
  seasons: FinanceSeasonOptionDto[];
  divisions: Array<{
    id: string;
    name: string;
    acronym: string;
    divisionLevel: number;
    color: string;
    clubsCount: number;
  }>;
  policy: SerializedFederationFinancePolicyDto;
  clubs: LeagueClubFinanceRowDto[];
  recentAuditLogs: FinanceAuditItemDto[];
}

/**
 * Visão geral financeira da federação com mascaramento server-side por `balanceVisibility`.
 * Regras: PLT-TEN-02, FIN-AUT-01, FIN-LED-05, FIN-LED-08, FIN-MOE-01.
 */
@Injectable()
export class GetFederationFinancesOverviewUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly listSeasonSquadPayrollUseCase: ListSeasonSquadPayrollUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
  ) {}

  async execute(
    request: GetFederationFinancesOverviewRequest,
  ): Promise<GetFederationFinancesOverviewResponse> {
    const [meta, seasons, accounts, managers, auditLogs] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
      this.accountRepository.findManyByFederation(request.federationId),
      this.financeFederationReadPort.listClubManagers(request.federationId),
      this.listFederationAuditLogsUseCase.execute({
        federationId: request.federationId,
        limit: 30,
      }),
    ]);

    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }

    const seasonOptions: FinanceSeasonOptionDto[] = seasons.map((season) => ({
      id: season.id,
      number: season.number,
      name: season.name,
      status: season.status,
      isLiveDraftPending: deriveIsLiveDraftPending(season),
    }));

    const activeSeasonRaw = selectActiveOrDraftSeason(seasons);
    const selectedSeasonRaw = request.seasonId
      ? (seasons.find((season) => season.id === request.seasonId) ??
        activeSeasonRaw)
      : activeSeasonRaw;

    const activeSeasonOption = activeSeasonRaw
      ? (seasonOptions.find((item) => item.id === activeSeasonRaw.id) ?? null)
      : null;
    const selectedSeasonOption = selectedSeasonRaw
      ? (seasonOptions.find((item) => item.id === selectedSeasonRaw.id) ?? null)
      : null;

    const [competitions, seasonClubs, payrollRecords] = selectedSeasonRaw
      ? await Promise.all([
          this.listSeasonCompetitionsUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
          ),
          this.listSeasonClubsUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
          ),
          this.listSeasonSquadPayrollUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
          ),
        ])
      : [[], [], []];

    const rosterStatsByClub: Map<string, ClubRosterStats> =
      selectedSeasonRaw && seasonClubs.length > 0
        ? await this.getClubsRosterStatsUseCase.execute(
            [request.federationId],
            seasonClubs.map((club) => club.id),
            [selectedSeasonRaw.id],
          )
        : new Map<string, ClubRosterStats>();

    const divisions = competitions
      .filter((comp) => comp.kind === 'league')
      .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99))
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        divisionLevel: comp.divisionLevel ?? 1,
        color: comp.color,
        clubsCount: comp.clubsCount,
        format: comp.format,
        matchFormat: comp.matchFormat,
        totalRounds: comp.totalRounds,
      }));
    const divisionById = new Map(divisions.map((div) => [div.id, div]));
    const cups = competitions
      .filter((comp) => comp.kind === 'cup')
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        category: comp.category,
        clubsCount: comp.clubsCount,
        format: comp.format,
        knockoutSlots: comp.knockoutSlots ?? null,
      }));

    const accountByClubId = new Map(
      accounts.map((account) => [account.clubId, account]),
    );
    const managerByClubId = new Map(
      managers.map((manager) => [manager.clubId, manager]),
    );

    const playersByClubId = new Map<string, ClubPayrollPlayerInput[]>();
    for (const record of payrollRecords) {
      const list = playersByClubId.get(record.clubId) ?? [];
      list.push({
        playerId: record.playerId,
        shirtNumber: record.shirtNumber,
        name: record.name,
        registeredPosition: record.registeredPosition,
        overall: record.overall,
        age: record.age,
        salary: record.salary,
        acquiredPrice: record.acquiredPrice,
        isOnLoan: record.isOnLoan,
        loanFromClubId: record.loanFromClubId,
        isPreAllocated: record.isPreAllocated,
      });
      playersByClubId.set(record.clubId, list);
    }

    const viewerClub = request.viewerClubId
      ? (seasonClubs.find((club) => club.id === request.viewerClubId) ?? null)
      : null;
    const defaultDivision =
      (viewerClub?.divisionCompetitionId
        ? divisionById.get(viewerClub.divisionCompetitionId)
        : undefined) ??
      divisions[0] ??
      null;

    const federationPolicy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: selectedSeasonRaw?.financesConfig ?? null,
      operationsConfig: selectedSeasonRaw?.operationsConfig ?? null,
      clubInitialBudget: viewerClub?.initialBudget,
      targetDivision: defaultDivision,
      cups,
    });

    const minAllowedGlobal =
      computeMinimumAllowedAvailableBalance(federationPolicy);

    const clubs: LeagueClubFinanceRowDto[] = seasonClubs
      .map((club) => {
        const division = club.divisionCompetitionId
          ? (divisionById.get(club.divisionCompetitionId) ??
            divisions[0] ??
            null)
          : (divisions[0] ?? null);
        const manager = managerByClubId.get(club.id) ?? null;
        const account = accountByClubId.get(club.id) ?? null;
        const rosterStats = rosterStatsByClub.get(club.id);
        const isCurrentUserClub =
          request.viewerClubId !== null && request.viewerClubId === club.id;

        // Regra: PLT-TEN-02 / balanceVisibility — bloqueio e mascaramento server-side
        const canSee = canViewerSeeClubFinance({
          balanceVisibility: federationPolicy.balanceVisibility,
          viewerRole: request.viewerRole,
          viewerClubId: request.viewerClubId,
          targetClubId: club.id,
        });

        if (!canSee) {
          return {
            clubId: club.id,
            clubName: club.name,
            abbreviation: club.abbreviation,
            logoUrl: club.logoUrl ?? '',
            divisionId: division?.id ?? 'unassigned',
            divisionName: division?.name ?? 'Divisão Principal',
            divisionLevel: division?.divisionLevel ?? 1,
            managerName: manager?.userName ?? null,
            managerUsername: manager?.username ?? null,
            isCurrentUserClub,
            isEconomyFrozen: club.isEconomyFrozen,
            isMasked: true,
            canInspect: false,
            accountingBalance: null,
            availableBalance: null,
            escrowReserved: null,
            estimatedRoundPayroll: null,
            transferMargin: null,
            salaryCapUsagePercent: null,
            averageOvr: rosterStats?.averageOvr ?? null,
            squadCount: rosterStats?.squadCount ?? 0,
            currentRoundNumber: account?.currentRoundNumber ?? 0,
            standingPosition: null,
          };
        }

        const clubPolicy = parseFederationFinancePolicy({
          federationId: request.federationId,
          currencySymbol: meta.currencySymbol,
          economyModel: meta.economyModel,
          financesConfig: selectedSeasonRaw?.financesConfig ?? null,
          operationsConfig: selectedSeasonRaw?.operationsConfig ?? null,
          clubInitialBudget: club.initialBudget,
          targetDivision: division,
          cups,
        });

        const availableBig = account?.availableBalance ?? club.initialBudget;
        const escrowBig = account?.escrowReserved ?? 0n;
        const accountingBig = account?.accountingBalance ?? club.initialBudget;
        const payrollSummary = computeClubPayrollSummary({
          players: playersByClubId.get(club.id) ?? [],
          policy: clubPolicy,
          currentRoundNumber: account?.currentRoundNumber ?? 0,
          availableBalance: availableBig,
        });
        const rawMargin = availableBig - minAllowedGlobal;
        const transferMarginBig = rawMargin > 0n ? rawMargin : 0n;

        return {
          clubId: club.id,
          clubName: club.name,
          abbreviation: club.abbreviation,
          logoUrl: club.logoUrl ?? '',
          divisionId: division?.id ?? 'unassigned',
          divisionName: division?.name ?? 'Divisão Principal',
          divisionLevel: division?.divisionLevel ?? 1,
          managerName: manager?.userName ?? null,
          managerUsername: manager?.username ?? null,
          isCurrentUserClub,
          isEconomyFrozen: club.isEconomyFrozen,
          isMasked: false,
          canInspect: true,
          accountingBalance: bigIntToSafeMonetaryNumber(accountingBig),
          availableBalance: bigIntToSafeMonetaryNumber(availableBig),
          escrowReserved: bigIntToSafeMonetaryNumber(escrowBig),
          estimatedRoundPayroll: bigIntToSafeMonetaryNumber(
            payrollSummary.totalRoundSalary,
          ),
          transferMargin: bigIntToSafeMonetaryNumber(transferMarginBig),
          salaryCapUsagePercent: payrollSummary.salaryCapUsagePercent,
          averageOvr: rosterStats?.averageOvr ?? null,
          squadCount: rosterStats?.squadCount ?? 0,
          currentRoundNumber: account?.currentRoundNumber ?? 0,
          standingPosition: null,
        };
      })
      .sort((a, b) => {
        if (a.divisionLevel !== b.divisionLevel) {
          return a.divisionLevel - b.divisionLevel;
        }
        if (a.isMasked !== b.isMasked) {
          return a.isMasked ? 1 : -1;
        }
        const aBal = a.accountingBalance ?? Number.MIN_SAFE_INTEGER;
        const bBal = b.accountingBalance ?? Number.MIN_SAFE_INTEGER;
        if (bBal !== aBal) return bBal - aBal;
        return a.clubName.localeCompare(b.clubName);
      });

    const canWriteTreasury = isTreasuryWriterRole(request.viewerRole);
    // Regra: FIN-AUT-01 (A15-01) — COMMISSIONER não inspeciona rivais sob club_and_admins
    const canInspectAllClubs = canViewerInspectAllClubs({
      balanceVisibility: federationPolicy.balanceVisibility,
      viewerRole: request.viewerRole,
    });

    const defaultInspectClubId =
      request.viewerClubId &&
      clubs.some((club) => club.clubId === request.viewerClubId)
        ? request.viewerClubId
        : (clubs.find((club) => club.canInspect)?.clubId ?? null);

    // Regra: PLT-TEN-02 / balanceVisibility — filtra logs FINANCE_* de clubes rivais quando privacidade for club_and_admins
    const financeAuditLogs = auditLogs
      .filter(
        (log) =>
          (log.action.startsWith('FINANCE_') ||
            log.action === 'FEDERATION_DEPLOYED') &&
          canViewerSeeFinanceAuditLog({
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            metadata: log.metadata,
            balanceVisibility: federationPolicy.balanceVisibility,
            viewerRole: request.viewerRole,
            viewerClubId: request.viewerClubId,
          }),
      )
      .slice(0, 15)
      .map((log) => {
        const metadata = log.metadata ?? {};
        const actorName =
          typeof metadata['actorName'] === 'string' &&
          metadata['actorName'].trim().length > 0
            ? metadata['actorName']
            : 'Sistema';
        const summary =
          typeof metadata['summary'] === 'string' &&
          metadata['summary'].trim().length > 0
            ? metadata['summary']
            : `${log.action} em ${log.entityType}.`;
        return {
          id: log.id,
          action: log.action,
          actorName,
          summary,
          timestampIso: log.createdAt.toISOString(),
        };
      });

    return {
      federation: meta,
      viewer: {
        role: request.viewerRole,
        clubId: request.viewerClubId,
        canWriteTreasury,
        canInspectAllClubs,
        defaultInspectClubId,
      },
      activeSeason: activeSeasonOption,
      selectedSeason: selectedSeasonOption,
      seasons: seasonOptions,
      divisions: divisions.map((div) => ({
        id: div.id,
        name: div.name,
        acronym: div.acronym,
        divisionLevel: div.divisionLevel,
        color: div.color,
        clubsCount: div.clubsCount,
      })),
      policy: serializeFinancePolicy(federationPolicy),
      clubs,
      recentAuditLogs: financeAuditLogs,
    };
  }
}
