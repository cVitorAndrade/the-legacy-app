import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  FindClubsByIdsUseCase,
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import {
  DEFAULT_LEDGER_PAGE_LIMIT,
  LedgerCategoryGroup,
  LedgerDirection,
  MAX_LEDGER_PAGE_LIMIT,
  MIN_LEDGER_PAGE_LIMIT,
  getCategoriesForLedgerGroup,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeMinimumAllowedAvailableBalance,
  doesFinanceAuditLogBelongToClub,
  parseFederationFinancePolicy,
  resolveEffectiveAuthBalanceVisibility,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  selectActiveOrDraftSeason,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import {
  ClubFinancialAccountDto,
  FinancialLedgerEntryDto,
  SerializedCashflowTimelinePointDto,
  SerializedCategoryBreakdownItemDto,
  SerializedClubPayrollSummaryDto,
  SerializedFederationFinancePolicyDto,
  buildEmptySerializedPayrollSummary,
  serializeCashflowTimeline,
  serializeCategoryBreakdown,
  serializeClubFinancialAccount,
  serializeFinancePolicy,
  serializeLedgerEntry,
  serializePayrollSummary,
} from '../../dtos/finance-serialization.dto';
import {
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  FinanceSeasonNotFoundError,
  LedgerVisibilityForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';
import { FinanceAuditItemDto } from '../get-federation-finances-overview/get-federation-finances-overview.use-case';

export interface GetClubFinanceLedgerRequest {
  federationId: string;
  clubId: string;
  viewerUserId: string;
  viewerRole: FederationMemberRole;
  viewerClubId: string | null;
  seasonId?: string;
  direction?: LedgerDirection;
  group?: LedgerCategoryGroup;
  roundNumber?: number;
  search?: string;
  limit?: number;
  cursorSequence?: number;
}

export interface ClubFinanceSummaryDto {
  availableBalance: number;
  escrowReserved: number;
  accountingBalance: number;
  maxBidPower: number;
  openingBalance: number;
  carryOverBalance: number;
  totalOperationalCredits: number;
  totalOperationalDebits: number;
  netSeasonFlow: number;
  entriesCount: number;
  reversalsCount: number;
  integrityVerified: boolean;
  ledgerChecksum: string;
}

export interface GetClubFinanceLedgerResponse {
  club: {
    id: string;
    name: string;
    abbreviation: string;
    logoUrl: string;
    divisionId: string;
    divisionName: string;
    divisionLevel: number;
    isEconomyFrozen: boolean;
    managerName: string | null;
    managerUsername: string | null;
  };
  isRosterMasked: boolean;
  participatedInSeason: boolean;
  seasonRoundNumber: number;
  policy: SerializedFederationFinancePolicyDto;
  account: ClubFinancialAccountDto;
  summary: ClubFinanceSummaryDto;
  entries: FinancialLedgerEntryDto[];
  totalFilteredCount: number;
  nextCursorSequence: number | null;
  categoryBreakdown: SerializedCategoryBreakdownItemDto[];
  cashflowTimeline: SerializedCashflowTimelinePointDto[];
  payroll: SerializedClubPayrollSummaryDto;
  auditLogs: FinanceAuditItemDto[];
}

/**
 * Consulta autoritativa do livro-razão, saldo reconciliado, analytics de período e folha salarial real de um clube.
 * Regras: PLT-TEN-02, FED-MEM-02, FIN-AUT-01, FIN-LED-05, FIN-LED-07, FIN-LED-08, FIN-ROL-01, FIN-SAL-01.
 */
@Injectable()
export class GetClubFinanceLedgerUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly listSeasonSquadPayrollUseCase: ListSeasonSquadPayrollUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
  ) {}

  async execute(
    request: GetClubFinanceLedgerRequest,
  ): Promise<GetClubFinanceLedgerResponse> {
    const [meta, seasons, account] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
      this.accountRepository.findByClubId(request.federationId, request.clubId),
    ]);

    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }
    if (!account) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }

    const activeSeasonRaw = selectActiveOrDraftSeason(seasons);
    const targetSeasonRaw = request.seasonId
      ? (seasons.find((season) => season.id === request.seasonId) ?? null)
      : activeSeasonRaw;

    if (request.seasonId && !targetSeasonRaw) {
      throw new FinanceSeasonNotFoundError();
    }

    const [competitions, seasonClubs] = await Promise.all([
      targetSeasonRaw
        ? this.listSeasonCompetitionsUseCase.execute(
            request.federationId,
            targetSeasonRaw.id,
          )
        : Promise.resolve([]),
      targetSeasonRaw
        ? this.listSeasonClubsUseCase.execute(
            request.federationId,
            targetSeasonRaw.id,
          )
        : Promise.resolve([]),
    ]);

    const seasonClub =
      seasonClubs.find((item) => item.id === request.clubId) ?? null;
    let club = seasonClub;
    let participatedInSeason = Boolean(seasonClub);

    // Regra: A15-07 — clube criado por expansão em temporada posterior não retorna 404 ao consultar temporada anterior
    if (!club) {
      const baseClubs = await this.findClubsByIdsUseCase.execute(
        [request.federationId],
        [request.clubId],
      );
      const baseClub =
        baseClubs.find((item) => item.id === request.clubId) ?? null;
      if (!baseClub) {
        throw new FinanceAccountNotFoundError(request.clubId);
      }
      club = baseClub;
      participatedInSeason = false;
    }

    const divisions = competitions
      .filter((comp) => comp.kind === 'league')
      .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99));
    const division = participatedInSeason
      ? ((club.divisionCompetitionId
          ? divisions.find((div) => div.id === club.divisionCompetitionId)
          : undefined) ??
        divisions[0] ??
        null)
      : null;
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

    const policy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: targetSeasonRaw?.financesConfig ?? null,
      operationsConfig: targetSeasonRaw?.operationsConfig ?? null,
      clubInitialBudget: participatedInSeason ? club.initialBudget : undefined,
      targetDivision: division
        ? {
            id: division.id,
            divisionLevel: division.divisionLevel ?? 1,
            clubsCount: division.clubsCount,
            format: division.format,
            matchFormat: division.matchFormat,
            totalRounds: division.totalRounds,
          }
        : null,
      cups,
    });

    const activeSeasonPolicy =
      activeSeasonRaw && activeSeasonRaw.id !== targetSeasonRaw?.id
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
        policy.balanceVisibility,
        activeSeasonPolicy?.balanceVisibility,
      );

    // Regra: PLT-TEN-02 / FIN-AUT-01 / balanceVisibility — validação server-side estrita ANTES de carregar ledger/folha/auditoria
    const allowed = canViewerSeeClubFinance({
      balanceVisibility: effectiveAuthBalanceVisibility,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      targetClubId: request.clubId,
    });
    if (!allowed) {
      throw new LedgerVisibilityForbiddenError();
    }

    const managers = await this.financeFederationReadPort.listClubManagers(
      request.federationId,
    );
    const manager =
      managers.find((item) => item.clubId === request.clubId) ?? null;

    // Regra: FED-MEM-02 (T05-03) — clubes vagos pré-sorteados sob hidePreDrawnRoster ocultam elenco/folha (nunca em temporadas finished)
    const isPreDrawnRoster =
      targetSeasonRaw?.status !== 'finished' &&
      deriveIsPreDrawnRoster(targetSeasonRaw);
    const isRosterMasked = shouldMaskClubRoster({
      hidePreDrawnRoster: meta.hidePreDrawnRoster,
      isPreDrawnRoster,
      assignmentMode: meta.clubAssignmentMode,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      clubId: request.clubId,
      isOccupied: manager !== null,
    });

    const clampedLimit = Math.max(
      MIN_LEDGER_PAGE_LIMIT,
      Math.min(
        MAX_LEDGER_PAGE_LIMIT,
        request.limit ?? DEFAULT_LEDGER_PAGE_LIMIT,
      ),
    );
    const categoriesForGroup = request.group
      ? getCategoriesForLedgerGroup(request.group)
      : undefined;

    const priorSeasonIds =
      request.seasonId && targetSeasonRaw
        ? seasons
            .filter((season) => season.number < targetSeasonRaw.number)
            .map((season) => season.id)
        : [];

    const includeLoanedOutByOriginClub =
      policy.loanSalaryPayer === 'origin_club';

    const [
      ledgerPage,
      periodAnalytics,
      clubSeasonRoundMap,
      payrollRecords,
      auditLogs,
    ] = await Promise.all([
      // Regra: A15-07 — filtragem, contagem e paginação por cursor direto no PostgreSQL indexado
      this.ledgerRepository.findClubLedgerPage({
        federationId: request.federationId,
        clubId: request.clubId,
        seasonId: request.seasonId,
        direction: request.direction,
        categories: categoriesForGroup,
        roundNumber: request.roundNumber,
        search: request.search,
        limit: clampedLimit,
        cursorSequence: request.cursorSequence,
      }),
      // Regra: A15-07, A15-13, A15-14 — summary, categoryBreakdown e cashflowTimeline no período completo
      this.ledgerRepository.computeClubPeriodAnalytics({
        federationId: request.federationId,
        clubId: request.clubId,
        seasonId: request.seasonId,
        priorSeasonIds,
      }),
      targetSeasonRaw
        ? this.ledgerRepository.findClubLastBilledRoundBySeason(
            request.federationId,
            targetSeasonRaw.id,
            [request.clubId],
          )
        : Promise.resolve(new Map<string, number>()),
      targetSeasonRaw && participatedInSeason && !isRosterMasked
        ? this.listSeasonSquadPayrollUseCase.execute(
            request.federationId,
            targetSeasonRaw.id,
            [request.clubId],
            { includeLoanedOutByOriginClub },
          )
        : Promise.resolve([]),
      // Regra: PLT-AUD-01 (A15-08) — filtra FINANCE_* + clube direto no SQL antes do LIMIT
      this.listFederationAuditLogsUseCase.execute({
        federationId: request.federationId,
        actions: ['FEDERATION_DEPLOYED'],
        actionPrefixes: ['FINANCE_'],
        clubScope: {
          clubId: request.clubId,
          includeActions: ['FEDERATION_DEPLOYED'],
          includeActionEntityPairs: [
            {
              action: 'FINANCE_PAYROLL_ROUND_BILLED',
              entityType: 'season',
            },
          ],
        },
        limit: 15,
      }),
    ]);

    const { globalTotals, period } = periodAnalytics;
    const expectedAccounting =
      globalTotals.availableBalance + globalTotals.escrowReserved;
    const integrityVerified =
      globalTotals.escrowReserved >= 0n &&
      globalTotals.availableBalance === account.availableBalance &&
      globalTotals.escrowReserved === account.escrowReserved &&
      expectedAccounting === account.accountingBalance &&
      globalTotals.lastSequence === account.lastSequence;

    const minAllowed = computeMinimumAllowedAvailableBalance(policy);
    const rawMaxBid = account.availableBalance - minAllowed;
    const maxBidPower = rawMaxBid > 0n ? rawMaxBid : 0n;
    const seasonRoundNumber = clubSeasonRoundMap.get(request.clubId) ?? 0;

    const ROSTER_SENSITIVE_CATEGORIES = new Set([
      'salary_payroll',
      'transfer_in',
      'transfer_out',
      'auction_win',
      'release_refund',
    ]);

    const serializedEntries = ledgerPage.items.map((item) => {
      const dto = serializeLedgerEntry({
        entry: item.entry,
        runningBalance: item.runningBalance,
        isReversed: item.isReversed,
        actorName: item.actorName,
      });
      // Regra: FED-MEM-02 — impede vazamento de nomes de atletas ou tamanho do elenco na descrição enquanto clube vago estiver mascarado
      if (isRosterMasked && ROSTER_SENSITIVE_CATEGORIES.has(dto.category)) {
        return {
          ...dto,
          description: 'Lançamento oculto (elenco pré-sorteado mascarado).',
          counterpartyLabel: 'Elenco mascarado',
          causeRef: 'masked',
        };
      }
      return dto;
    });

    const serializedPayroll =
      isRosterMasked || !participatedInSeason
        ? buildEmptySerializedPayrollSummary(policy)
        : serializePayrollSummary(
            computeClubPayrollSummary({
              players: payrollRecords.map((record) => ({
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
              })),
              policy,
              currentRoundNumber: seasonRoundNumber,
              availableBalance: account.availableBalance,
            }),
          );

    const clubAuditLogs: FinanceAuditItemDto[] = auditLogs
      .filter(
        (log) =>
          doesFinanceAuditLogBelongToClub({
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            metadata: log.metadata,
            clubId: request.clubId,
          }) &&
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

    const accountDto = serializeClubFinancialAccount(account, policy);

    return {
      club: {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName:
          division?.name ??
          (participatedInSeason
            ? 'Divisão Principal'
            : 'Não participou da temporada'),
        divisionLevel: division?.divisionLevel ?? 1,
        isEconomyFrozen: club.isEconomyFrozen,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
      },
      isRosterMasked,
      participatedInSeason,
      seasonRoundNumber,
      policy: serializeFinancePolicy(policy),
      account: {
        ...accountDto,
        currentRoundNumber: seasonRoundNumber,
      },
      summary: {
        availableBalance: bigIntToSafeMonetaryNumber(account.availableBalance),
        escrowReserved: bigIntToSafeMonetaryNumber(account.escrowReserved),
        accountingBalance: bigIntToSafeMonetaryNumber(
          account.accountingBalance,
        ),
        maxBidPower: bigIntToSafeMonetaryNumber(maxBidPower),
        openingBalance: bigIntToSafeMonetaryNumber(period.openingBalance),
        carryOverBalance: bigIntToSafeMonetaryNumber(
          period.carryOverAccountingBalance,
        ),
        totalOperationalCredits: bigIntToSafeMonetaryNumber(
          period.totalOperationalCredits,
        ),
        totalOperationalDebits: bigIntToSafeMonetaryNumber(
          period.totalOperationalDebits,
        ),
        netSeasonFlow: bigIntToSafeMonetaryNumber(period.netSeasonFlow),
        entriesCount: period.entriesCount,
        reversalsCount: period.reversalsCount,
        integrityVerified,
        ledgerChecksum: period.ledgerChecksum,
      },
      entries: serializedEntries,
      totalFilteredCount: ledgerPage.totalFilteredCount,
      nextCursorSequence: ledgerPage.nextCursorSequence,
      categoryBreakdown: serializeCategoryBreakdown(period.categoryBreakdown),
      cashflowTimeline: serializeCashflowTimeline(period.cashflowTimeline),
      payroll: serializedPayroll,
      auditLogs: clubAuditLogs,
    };
  }
}
