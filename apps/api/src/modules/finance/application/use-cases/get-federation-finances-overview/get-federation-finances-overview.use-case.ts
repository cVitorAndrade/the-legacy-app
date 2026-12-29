import { calculateLeagueTotalRounds } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  ClubRosterStats,
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  ClubPayrollPlayerInput,
  canViewerInspectAllClubs,
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeMinimumAllowedAvailableBalance,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
  resolveEffectiveAuthBalanceVisibility,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  selectActiveOrDraftSeason,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  SerializedFederationFinancePolicyDto,
  serializeFinancePolicy,
} from '../../dtos/finance-serialization.dto';
import {
  FinanceFederationNotFoundError,
  FinanceSeasonNotFoundError,
} from '../../errors/finance.errors';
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
  isRosterMasked: boolean;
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
    timezone: string;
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
    totalSeasonRounds: number;
    lastBilledRoundNumber: number;
  }>;
  policy: SerializedFederationFinancePolicyDto;
  clubs: LeagueClubFinanceRowDto[];
  recentAuditLogs: FinanceAuditItemDto[];
}

/**
 * Visão geral financeira da federação com mascaramento server-side por `balanceVisibility` e `FED-MEM-02`.
 * Regras: PLT-TEN-02, FED-MEM-02, FIN-AUT-01, FIN-LED-05, FIN-LED-08, FIN-MOE-01, FIN-SAL-01.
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
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
  ) {}

  async execute(
    request: GetFederationFinancesOverviewRequest,
  ): Promise<GetFederationFinancesOverviewResponse> {
    const [meta, seasons, accounts, managers] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
      this.accountRepository.findManyByFederation(request.federationId),
      this.financeFederationReadPort.listClubManagers(request.federationId),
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
      ? (seasons.find((season) => season.id === request.seasonId) ?? null)
      : activeSeasonRaw;

    // Regra: A15-07 — `seasonId` desconhecido retorna 404 FINANCE_SEASON_NOT_FOUND (sem fallback silencioso)
    if (request.seasonId && !selectedSeasonRaw) {
      throw new FinanceSeasonNotFoundError();
    }

    const activeSeasonOption = activeSeasonRaw
      ? (seasonOptions.find((item) => item.id === activeSeasonRaw.id) ?? null)
      : null;
    const selectedSeasonOption = selectedSeasonRaw
      ? (seasonOptions.find((item) => item.id === selectedSeasonRaw.id) ?? null)
      : null;

    const prelimPolicy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: selectedSeasonRaw?.financesConfig ?? null,
      operationsConfig: selectedSeasonRaw?.operationsConfig ?? null,
    });
    const activeSeasonPolicy =
      activeSeasonRaw && activeSeasonRaw.id !== selectedSeasonRaw?.id
        ? parseFederationFinancePolicy({
            federationId: request.federationId,
            currencySymbol: meta.currencySymbol,
            economyModel: meta.economyModel,
            financesConfig: activeSeasonRaw.financesConfig ?? null,
            operationsConfig: activeSeasonRaw.operationsConfig ?? null,
          })
        : null;
    // Regra: FIN-AUT-01, PLT-TEN-02 — impede bypass de `club_and_admins` vigente via `?seasonId=<temporada_anterior_publica>`
    const effectiveAuthBalanceVisibility =
      resolveEffectiveAuthBalanceVisibility(
        prelimPolicy.balanceVisibility,
        activeSeasonPolicy?.balanceVisibility,
      );

    const includeLoanedOutByOriginClub =
      prelimPolicy.loanSalaryPayer === 'origin_club';
    const isRestrictedNonWriterAudit =
      effectiveAuthBalanceVisibility === 'club_and_admins' &&
      !isTreasuryWriterRole(request.viewerRole);
    const restrictAuditToViewerClub =
      isRestrictedNonWriterAudit && request.viewerClubId !== null;
    const restrictAuditToGlobalOnly =
      isRestrictedNonWriterAudit && request.viewerClubId === null;

    const [
      competitions,
      seasonClubs,
      payrollRecords,
      lastBilledRoundByDivision,
      clubLastBilledRoundBySeason,
      auditLogs,
    ] = await Promise.all([
      selectedSeasonRaw
        ? this.listSeasonCompetitionsUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
          )
        : Promise.resolve([]),
      selectedSeasonRaw
        ? this.listSeasonClubsUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
          )
        : Promise.resolve([]),
      selectedSeasonRaw
        ? this.listSeasonSquadPayrollUseCase.execute(
            request.federationId,
            selectedSeasonRaw.id,
            undefined,
            { includeLoanedOutByOriginClub },
          )
        : Promise.resolve([]),
      selectedSeasonRaw
        ? this.ledgerRepository.findLastBilledRoundByDivision(
            request.federationId,
            selectedSeasonRaw.id,
          )
        : Promise.resolve(new Map<string, number>()),
      selectedSeasonRaw
        ? this.ledgerRepository.findClubLastBilledRoundBySeason(
            request.federationId,
            selectedSeasonRaw.id,
          )
        : Promise.resolve(new Map<string, number>()),
      // Regra: PLT-AUD-01 (A15-08) — filtra ações FINANCE_* / FEDERATION_DEPLOYED (e clube/escopo global sob club_and_admins) no SQL antes do LIMIT
      this.listFederationAuditLogsUseCase.execute({
        federationId: request.federationId,
        ...(restrictAuditToGlobalOnly
          ? {
              actions: ['FEDERATION_DEPLOYED', 'FINANCE_PAYROLL_ROUND_BILLED'],
            }
          : {
              actions: ['FEDERATION_DEPLOYED'],
              actionPrefixes: ['FINANCE_'],
            }),
        ...(restrictAuditToViewerClub && request.viewerClubId
          ? {
              clubScope: {
                clubId: request.viewerClubId,
                includeActions: ['FEDERATION_DEPLOYED'],
                includeActionEntityPairs: [
                  {
                    action: 'FINANCE_PAYROLL_ROUND_BILLED',
                    entityType: 'season',
                  },
                ],
              },
            }
          : {}),
        limit: 30,
      }),
    ]);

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
      .map((comp) => {
        const totalSeasonRounds =
          typeof comp.totalRounds === 'number' && comp.totalRounds >= 1
            ? comp.totalRounds
            : calculateLeagueTotalRounds(
                Math.max(2, comp.clubsCount),
                comp.matchFormat === 'single' ? 'single' : 'round_trip',
              );
        return {
          id: comp.id,
          name: comp.name,
          acronym: comp.acronym,
          divisionLevel: comp.divisionLevel ?? 1,
          color: comp.color,
          clubsCount: comp.clubsCount,
          format: comp.format,
          matchFormat: comp.matchFormat,
          totalRounds: comp.totalRounds,
          totalSeasonRounds,
          lastBilledRoundNumber: lastBilledRoundByDivision.get(comp.id) ?? 0,
        };
      });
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
        isLoanedOutByClub: record.isLoanedOutByClub === true,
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
    // Regra: FED-MEM-02 — nunca mascara temporadas históricas já encerradas (`finished`)
    const isPreDrawnRoster =
      selectedSeasonRaw?.status !== 'finished' &&
      deriveIsPreDrawnRoster(selectedSeasonRaw);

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
        const clubSeasonRoundNumber =
          clubLastBilledRoundBySeason.get(club.id) ?? 0;

        // Regra: FED-MEM-02 (T05-03, A15-01) — mascaramento de elenco pré-sorteado em clubes vagos
        const isRosterMasked = shouldMaskClubRoster({
          hidePreDrawnRoster: meta.hidePreDrawnRoster,
          isPreDrawnRoster,
          assignmentMode: meta.clubAssignmentMode,
          viewerRole: request.viewerRole,
          viewerClubId: request.viewerClubId,
          clubId: club.id,
          isOccupied: manager !== null,
        });

        // Regra: PLT-TEN-02 / FIN-AUT-01 / balanceVisibility — bloqueio e mascaramento server-side
        const canSee = canViewerSeeClubFinance({
          balanceVisibility: effectiveAuthBalanceVisibility,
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
            isRosterMasked,
            canInspect: false,
            accountingBalance: null,
            availableBalance: null,
            escrowReserved: null,
            estimatedRoundPayroll: null,
            transferMargin: null,
            salaryCapUsagePercent: null,
            averageOvr: isRosterMasked
              ? null
              : (rosterStats?.averageOvr ?? null),
            squadCount: isRosterMasked ? 0 : (rosterStats?.squadCount ?? 0),
            currentRoundNumber: clubSeasonRoundNumber,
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
        const payrollSummary = isRosterMasked
          ? null
          : computeClubPayrollSummary({
              players: playersByClubId.get(club.id) ?? [],
              policy: clubPolicy,
              currentRoundNumber: clubSeasonRoundNumber,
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
          isRosterMasked,
          canInspect: true,
          accountingBalance: bigIntToSafeMonetaryNumber(accountingBig),
          availableBalance: bigIntToSafeMonetaryNumber(availableBig),
          escrowReserved: bigIntToSafeMonetaryNumber(escrowBig),
          estimatedRoundPayroll: payrollSummary
            ? bigIntToSafeMonetaryNumber(payrollSummary.totalRoundSalary)
            : null,
          transferMargin: bigIntToSafeMonetaryNumber(transferMarginBig),
          salaryCapUsagePercent: payrollSummary
            ? payrollSummary.salaryCapUsagePercent
            : null,
          averageOvr: isRosterMasked ? null : (rosterStats?.averageOvr ?? null),
          squadCount: isRosterMasked ? 0 : (rosterStats?.squadCount ?? 0),
          currentRoundNumber: clubSeasonRoundNumber,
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
      balanceVisibility: effectiveAuthBalanceVisibility,
      viewerRole: request.viewerRole,
    });

    const defaultInspectClubId =
      request.viewerClubId &&
      clubs.some((club) => club.clubId === request.viewerClubId)
        ? request.viewerClubId
        : (clubs.find((club) => club.canInspect)?.clubId ?? null);

    // Regra: PLT-TEN-02 / FIN-AUT-01 — defesa em profundidade sobre logs FINANCE_* sob club_and_admins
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
            balanceVisibility: effectiveAuthBalanceVisibility,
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
      federation: {
        id: meta.id,
        name: meta.name,
        slug: meta.slug,
        logoUrl: meta.logoUrl,
        currencySymbol: meta.currencySymbol,
        currencyPreset: meta.currencyPreset,
        economyModel: meta.economyModel,
        patchUsed: meta.patchUsed,
        organizerName: meta.organizerName,
        timezone: meta.timezone,
      },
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
        totalSeasonRounds: div.totalSeasonRounds,
        lastBilledRoundNumber: div.lastBilledRoundNumber,
      })),
      policy: serializeFinancePolicy(federationPolicy),
      clubs,
      recentAuditLogs: financeAuditLogs,
    };
  }
}
