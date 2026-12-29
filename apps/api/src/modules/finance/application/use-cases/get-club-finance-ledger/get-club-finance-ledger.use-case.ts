import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import {
  DEFAULT_LEDGER_PAGE_LIMIT,
  LEDGER_CATEGORY_GROUP_BY_CATEGORY,
  LedgerCategoryGroup,
  LedgerDirection,
  MAX_LEDGER_PAGE_LIMIT,
  MIN_LEDGER_PAGE_LIMIT,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeLedgerChecksum,
  computeMinimumAllowedAvailableBalance,
  doesFinanceAuditLogBelongToClub,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import {
  ClubFinancialAccountDto,
  FinancialLedgerEntryDto,
  SerializedClubPayrollSummaryDto,
  SerializedFederationFinancePolicyDto,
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
  policy: SerializedFederationFinancePolicyDto;
  account: ClubFinancialAccountDto;
  summary: ClubFinanceSummaryDto;
  entries: FinancialLedgerEntryDto[];
  totalFilteredCount: number;
  nextCursorSequence: number | null;
  payroll: SerializedClubPayrollSummaryDto;
  auditLogs: FinanceAuditItemDto[];
}

/**
 * Consulta autoritativa do livro-razão, saldo reconciliado e folha salarial real de um clube.
 * Regras: PLT-TEN-02, FIN-LED-05, FIN-LED-07, FIN-LED-08, FIN-SAL-01.
 */
@Injectable()
export class GetClubFinanceLedgerUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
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

    const club = seasonClubs.find((item) => item.id === request.clubId);
    if (!club) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }

    const divisions = competitions
      .filter((comp) => comp.kind === 'league')
      .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99));
    const division =
      (club.divisionCompetitionId
        ? divisions.find((div) => div.id === club.divisionCompetitionId)
        : undefined) ??
      divisions[0] ??
      null;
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
      clubInitialBudget: club.initialBudget,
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

    // Regra: PLT-TEN-02 / balanceVisibility — validação server-side estrita ANTES de carregar ledger/folha/auditoria
    const allowed = canViewerSeeClubFinance({
      balanceVisibility: policy.balanceVisibility,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      targetClubId: request.clubId,
    });
    if (!allowed) {
      throw new LedgerVisibilityForbiddenError();
    }

    const [managers, auditLogs, payrollRecords, allClubEntries] =
      await Promise.all([
        this.financeFederationReadPort.listClubManagers(request.federationId),
        this.listFederationAuditLogsUseCase.execute({
          federationId: request.federationId,
          limit: 40,
        }),
        targetSeasonRaw
          ? this.listSeasonSquadPayrollUseCase.execute(
              request.federationId,
              targetSeasonRaw.id,
              [request.clubId],
            )
          : Promise.resolve([]),
        // Regra: FIN-LED-08 — histórico contínuo em ordem crescente para calcular runningBalance e integridade com 100% de precisão
        this.ledgerRepository.listByClub({
          federationId: request.federationId,
          clubId: request.clubId,
        }),
      ]);

    // Cálculo exato em bigint sobre o livro-razão contínuo
    const orderedAsc = [...allClubEntries].sort(
      (a, b) => a.sequence - b.sequence,
    );
    let runningAvailable = 0n;
    let runningEscrow = 0n;
    let openingBalance = 0n;
    let totalOperationalCredits = 0n;
    let totalOperationalDebits = 0n;
    let reversalsCount = 0;

    const reversedEntryIds = new Set<string>();
    const runningBalanceByEntryId = new Map<string, bigint>();
    const actorUserIds = new Set<string>();

    for (const entry of orderedAsc) {
      runningAvailable += entry.signedAmount;
      runningEscrow += entry.escrowDelta;
      runningBalanceByEntryId.set(entry.id, runningAvailable);

      if (entry.actorUserId) {
        actorUserIds.add(entry.actorUserId);
      }
      if (entry.reversedEntryId) {
        reversedEntryIds.add(entry.reversedEntryId);
      }
      if (entry.category === 'reversal') {
        reversalsCount += 1;
      }
      if (entry.category === 'opening_balance') {
        openingBalance += entry.amount;
      } else if (
        entry.escrowDelta === 0n &&
        entry.category !== 'escrow_hold' &&
        entry.category !== 'escrow_release'
      ) {
        if (entry.direction === 'credit') {
          totalOperationalCredits += entry.amount;
        } else {
          totalOperationalDebits += entry.amount;
        }
      }
    }

    const expectedAccounting = runningAvailable + runningEscrow;
    const expectedLastSequence =
      orderedAsc.length > 0 ? orderedAsc[orderedAsc.length - 1].sequence : 0;
    const integrityVerified =
      runningEscrow >= 0n &&
      runningAvailable === account.availableBalance &&
      runningEscrow === account.escrowReserved &&
      expectedAccounting === account.accountingBalance &&
      expectedLastSequence === account.lastSequence;

    const minAllowed = computeMinimumAllowedAvailableBalance(policy);
    const rawMaxBid = account.availableBalance - minAllowed;
    const maxBidPower = rawMaxBid > 0n ? rawMaxBid : 0n;

    const actorNamesById =
      actorUserIds.size > 0
        ? await this.financeFederationReadPort.findUserNamesByIds(
            Array.from(actorUserIds),
          )
        : new Map<string, string>();

    const resolveActorName = (
      actorUserId: string | null,
      metadata: Record<string, unknown>,
    ): string => {
      if (actorUserId) {
        const found = actorNamesById.get(actorUserId);
        if (found) return found;
      }
      const metaName = metadata['actorName'];
      if (typeof metaName === 'string' && metaName.trim().length > 0) {
        return metaName.trim();
      }
      return 'Sistema The Legacy';
    };

    // Filtragem (preservando runningBalance exato do livro-razão contínuo!)
    const normalizedSearch = request.search?.trim().toLowerCase() ?? '';
    const filteredDesc = [...orderedAsc].reverse().filter((entry) => {
      if (request.seasonId && entry.seasonId !== request.seasonId) {
        return false;
      }
      if (request.direction && entry.direction !== request.direction) {
        return false;
      }
      if (
        request.group &&
        LEDGER_CATEGORY_GROUP_BY_CATEGORY[entry.category] !== request.group
      ) {
        return false;
      }
      if (
        request.roundNumber !== undefined &&
        entry.roundNumber !== request.roundNumber
      ) {
        return false;
      }
      if (normalizedSearch.length > 0) {
        const actorName = resolveActorName(entry.actorUserId, entry.metadata);
        const haystack = [
          entry.description,
          entry.counterpartyLabel,
          entry.causeRef,
          entry.idempotencyKey,
          actorName,
          `#${entry.sequence}`,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });

    const totalFilteredCount = filteredDesc.length;
    const afterCursor =
      request.cursorSequence !== undefined
        ? filteredDesc.filter(
            (entry) => entry.sequence < request.cursorSequence!,
          )
        : filteredDesc;

    const clampedLimit = Math.max(
      MIN_LEDGER_PAGE_LIMIT,
      Math.min(
        MAX_LEDGER_PAGE_LIMIT,
        request.limit ?? DEFAULT_LEDGER_PAGE_LIMIT,
      ),
    );
    const pageSlice = afterCursor.slice(0, clampedLimit);
    const nextCursorSequence =
      afterCursor.length > clampedLimit && pageSlice.length > 0
        ? pageSlice[pageSlice.length - 1].sequence
        : null;

    const serializedEntries = pageSlice.map((entry) =>
      serializeLedgerEntry({
        entry,
        runningBalance: runningBalanceByEntryId.get(entry.id) ?? 0n,
        isReversed: reversedEntryIds.has(entry.id),
        actorName: resolveActorName(entry.actorUserId, entry.metadata),
      }),
    );

    const payrollSummary = computeClubPayrollSummary({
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
      })),
      policy,
      currentRoundNumber: account.currentRoundNumber,
      availableBalance: account.availableBalance,
    });

    const manager =
      managers.find((item) => item.clubId === request.clubId) ?? null;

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
            balanceVisibility: policy.balanceVisibility,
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
      club: {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName: division?.name ?? 'Divisão Principal',
        divisionLevel: division?.divisionLevel ?? 1,
        isEconomyFrozen: club.isEconomyFrozen,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
      },
      policy: serializeFinancePolicy(policy),
      account: serializeClubFinancialAccount(account, policy),
      summary: {
        availableBalance: bigIntToSafeMonetaryNumber(account.availableBalance),
        escrowReserved: bigIntToSafeMonetaryNumber(account.escrowReserved),
        accountingBalance: bigIntToSafeMonetaryNumber(
          account.accountingBalance,
        ),
        maxBidPower: bigIntToSafeMonetaryNumber(maxBidPower),
        openingBalance: bigIntToSafeMonetaryNumber(openingBalance),
        totalOperationalCredits: bigIntToSafeMonetaryNumber(
          totalOperationalCredits,
        ),
        totalOperationalDebits: bigIntToSafeMonetaryNumber(
          totalOperationalDebits,
        ),
        netSeasonFlow: bigIntToSafeMonetaryNumber(
          account.accountingBalance - openingBalance,
        ),
        entriesCount: orderedAsc.length,
        reversalsCount,
        integrityVerified,
        ledgerChecksum: computeLedgerChecksum(orderedAsc),
      },
      entries: serializedEntries,
      totalFilteredCount,
      nextCursorSequence,
      payroll: serializePayrollSummary(payrollSummary),
      auditLogs: clubAuditLogs,
    };
  }
}
