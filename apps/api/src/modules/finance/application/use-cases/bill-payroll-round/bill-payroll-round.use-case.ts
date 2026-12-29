import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  ListSeasonClubsUseCase,
  ListSeasonSquadPayrollUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_ROUND_NUMBER,
  MIN_IDEMPOTENCY_KEY_LENGTH,
  MIN_ROUND_NUMBER,
} from 'src/modules/finance/domain/enums/finance.enum';
import { ClubFinancialAccountRepository } from 'src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  ClubPayrollPlayerInput,
  computeClubPayrollSummary,
  computeRequestPayloadHash,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { bigIntToSafeMonetaryNumber } from 'src/modules/finance/domain/value-objects/money.vo';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { JsonObject } from 'src/shared/domain/types/json.type';
import {
  ClubEconomyFrozenError,
  EconomyDisabledError,
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  FinanceSeasonNotFoundError,
  IdempotencyKeyConflictError,
  InvalidFinanceOperationError,
  PayrollAlreadyBilledError,
  PayrollDisabledError,
  TreasuryRoleForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';

export interface BillPayrollRoundRequest {
  federationId: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
  roundNumber: number;
  /** Quando informado, cobra apenas o clube indicado; quando omitido, cobra todos os clubes ativos descongelados da temporada. */
  clubId?: string;
  clientIdempotencyKey?: string;
}

export interface BilledClubPayrollResultItem {
  clubId: string;
  clubName: string;
  status: 'billed' | 'already_billed' | 'skipped_frozen' | 'no_entries';
  postedEntryIds: string[];
  totalCredits: number;
  totalDebits: number;
  netDelta: number;
  availableBalanceAfter: number;
}

export interface BillPayrollRoundResponse {
  idempotentHit: boolean;
  seasonId: string;
  roundNumber: number;
  billedClubsCount: number;
  alreadyBilledClubsCount: number;
  skippedFrozenClubsCount: number;
  totalEntriesPosted: number;
  clubs: BilledClubPayrollResultItem[];
}

function serializeBillPayrollResponse(
  response: BillPayrollRoundResponse,
): JsonObject {
  return {
    seasonId: response.seasonId,
    roundNumber: response.roundNumber,
    billedClubsCount: response.billedClubsCount,
    alreadyBilledClubsCount: response.alreadyBilledClubsCount,
    skippedFrozenClubsCount: response.skippedFrozenClubsCount,
    totalEntriesPosted: response.totalEntriesPosted,
    clubs: response.clubs.map((club) => ({
      clubId: club.clubId,
      clubName: club.clubName,
      status: club.status,
      postedEntryIds: [...club.postedEntryIds],
      totalCredits: club.totalCredits,
      totalDebits: club.totalDebits,
      netDelta: club.netDelta,
      availableBalanceAfter: club.availableBalanceAfter,
    })),
  };
}

function parseStoredBillPayrollResponse(
  raw: JsonObject,
  fallbackSeasonId: string,
  fallbackRoundNumber: number,
): BillPayrollRoundResponse {
  const rawClubs = Array.isArray(raw['clubs']) ? raw['clubs'] : [];
  const clubs: BilledClubPayrollResultItem[] = [];
  for (const item of rawClubs) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }
    const rec = item as Record<string, unknown>;
    const rawStatus = rec['status'];
    const status: BilledClubPayrollResultItem['status'] =
      rawStatus === 'billed' ||
      rawStatus === 'already_billed' ||
      rawStatus === 'skipped_frozen' ||
      rawStatus === 'no_entries'
        ? rawStatus
        : 'no_entries';
    const rawIds = Array.isArray(rec['postedEntryIds'])
      ? rec['postedEntryIds'].filter(
          (id): id is string => typeof id === 'string',
        )
      : [];
    clubs.push({
      clubId: typeof rec['clubId'] === 'string' ? rec['clubId'] : '',
      clubName: typeof rec['clubName'] === 'string' ? rec['clubName'] : '',
      status,
      postedEntryIds: rawIds,
      totalCredits:
        typeof rec['totalCredits'] === 'number' ? rec['totalCredits'] : 0,
      totalDebits:
        typeof rec['totalDebits'] === 'number' ? rec['totalDebits'] : 0,
      netDelta: typeof rec['netDelta'] === 'number' ? rec['netDelta'] : 0,
      availableBalanceAfter:
        typeof rec['availableBalanceAfter'] === 'number'
          ? rec['availableBalanceAfter']
          : 0,
    });
  }

  return {
    idempotentHit: true,
    seasonId:
      typeof raw['seasonId'] === 'string' ? raw['seasonId'] : fallbackSeasonId,
    roundNumber:
      typeof raw['roundNumber'] === 'number'
        ? raw['roundNumber']
        : fallbackRoundNumber,
    billedClubsCount:
      typeof raw['billedClubsCount'] === 'number' ? raw['billedClubsCount'] : 0,
    alreadyBilledClubsCount:
      typeof raw['alreadyBilledClubsCount'] === 'number'
        ? raw['alreadyBilledClubsCount']
        : 0,
    skippedFrozenClubsCount:
      typeof raw['skippedFrozenClubsCount'] === 'number'
        ? raw['skippedFrozenClubsCount']
        : 0,
    totalEntriesPosted:
      typeof raw['totalEntriesPosted'] === 'number'
        ? raw['totalEntriesPosted']
        : 0,
    clubs,
  };
}

/**
 * Cobrança oficial e idempotente de folha salarial / receita fixa / multas automáticas de rodada.
 * Regras: FIN-AUT-01, FIN-SAL-01, FIN-LED-01, FIN-LED-03, FIN-LED-04, FIN-LED-06, FIN-LED-07, PLT-AUD-01.
 */
@Injectable()
export class BillPayrollRoundUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly listSeasonSquadPayrollUseCase: ListSeasonSquadPayrollUseCase,
    private readonly accountRepository: ClubFinancialAccountRepository,
    private readonly ledgerRepository: FinancialLedgerRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: BillPayrollRoundRequest,
  ): Promise<BillPayrollRoundResponse> {
    // Regra: FIN-AUT-01 — defesa em profundidade na camada de aplicação
    if (!isTreasuryWriterRole(request.actorRole)) {
      throw new TreasuryRoleForbiddenError();
    }

    if (
      !Number.isSafeInteger(request.roundNumber) ||
      request.roundNumber < MIN_ROUND_NUMBER ||
      request.roundNumber > MAX_ROUND_NUMBER
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_ROUND_NUMBER',
        `Informe um número de rodada válido entre ${MIN_ROUND_NUMBER} e ${MAX_ROUND_NUMBER}.`,
      );
    }

    const trimmedClientKey = request.clientIdempotencyKey?.trim() || null;
    if (
      trimmedClientKey !== null &&
      (trimmedClientKey.length < MIN_IDEMPOTENCY_KEY_LENGTH ||
        trimmedClientKey.length > MAX_IDEMPOTENCY_KEY_LENGTH)
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_IDEMPOTENCY_KEY',
        `A chave de idempotência deve ter entre ${MIN_IDEMPOTENCY_KEY_LENGTH} e ${MAX_IDEMPOTENCY_KEY_LENGTH} caracteres.`,
      );
    }

    const [meta, activeSeason] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.findActiveSeasonByFederationUseCase.execute(request.federationId),
    ]);
    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }
    if (!activeSeason) {
      throw new FinanceSeasonNotFoundError();
    }

    const [competitions, seasonClubs] = await Promise.all([
      this.listSeasonCompetitionsUseCase.execute(
        request.federationId,
        activeSeason.id,
      ),
      this.listSeasonClubsUseCase.execute(
        request.federationId,
        activeSeason.id,
      ),
    ]);

    const competitionById = new Map(
      competitions.map((comp) => [comp.id, comp]),
    );
    const firstLeague =
      competitions.find((comp) => comp.kind === 'league') ?? null;

    const basePolicy = parseFederationFinancePolicy({
      federationId: request.federationId,
      currencySymbol: meta.currencySymbol,
      economyModel: meta.economyModel,
      financesConfig: activeSeason.financesConfig,
      operationsConfig: activeSeason.operationsConfig,
      targetDivision: firstLeague
        ? {
            id: firstLeague.id,
            divisionLevel: firstLeague.divisionLevel ?? 1,
            clubsCount: firstLeague.clubsCount,
            format: firstLeague.format,
            matchFormat: firstLeague.matchFormat,
            totalRounds: firstLeague.totalRounds,
          }
        : null,
    });

    if (!basePolicy.economyEnabled) {
      throw new EconomyDisabledError(basePolicy.disabledReason ?? undefined);
    }
    if (
      !basePolicy.salariesEnabled &&
      !basePolicy.fixedRoundRevenueEnabled &&
      !basePolicy.negativeBalanceRoundFineEnabled
    ) {
      throw new PayrollDisabledError();
    }

    const isSingleClubMode = Boolean(request.clubId);
    const targetClubs = request.clubId
      ? seasonClubs.filter((club) => club.id === request.clubId)
      : seasonClubs;

    if (request.clubId && targetClubs.length === 0) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }

    if (isSingleClubMode && targetClubs[0].isEconomyFrozen) {
      throw new ClubEconomyFrozenError(targetClubs[0].name);
    }

    const eligibleClubs = targetClubs.filter((club) => !club.isEconomyFrozen);
    const frozenClubs = targetClubs.filter((club) => club.isEconomyFrozen);
    const frozenClubIds = frozenClubs.map((club) => club.id);

    const sortedClubIds = eligibleClubs
      .map((club) => club.id)
      .sort((a, b) => a.localeCompare(b));

    const payrollRecords =
      sortedClubIds.length > 0
        ? await this.listSeasonSquadPayrollUseCase.execute(
            request.federationId,
            activeSeason.id,
            sortedClubIds,
          )
        : [];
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

    const clubById = new Map(eligibleClubs.map((club) => [club.id, club]));
    const commandPayloadHash = computeRequestPayloadHash({
      operation: 'bill_payroll_round',
      federationId: request.federationId,
      seasonId: activeSeason.id,
      roundNumber: request.roundNumber,
      clubId: request.clubId ?? null,
    });

    return this.transactionManagerService.execute(async () => {
      // Regra: FIN-LED-04, PLT-TEN-01 — valida idempotência escopada por tenant no nível do comando HTTP
      if (trimmedClientKey !== null) {
        const existingCommand =
          await this.ledgerRepository.findCommandIdempotency(
            request.federationId,
            trimmedClientKey,
          );
        if (existingCommand) {
          if (
            existingCommand.federationId !== request.federationId ||
            existingCommand.operation !== 'bill_payroll_round' ||
            existingCommand.requestPayloadHash !== commandPayloadHash
          ) {
            throw new IdempotencyKeyConflictError(trimmedClientKey);
          }

          return parseStoredBillPayrollResponse(
            existingCommand.responseJson,
            activeSeason.id,
            request.roundNumber,
          );
        }
      }

      const frozenAccounts =
        frozenClubIds.length > 0
          ? await this.accountRepository.findManyByClubIds(
              request.federationId,
              frozenClubIds,
            )
          : [];
      const frozenBalanceByClubId = new Map(
        frozenAccounts.map((acc) => [
          acc.clubId,
          bigIntToSafeMonetaryNumber(acc.availableBalance),
        ]),
      );

      const mapFrozenClubResult = (club: {
        id: string;
        name: string;
      }): BilledClubPayrollResultItem => ({
        clubId: club.id,
        clubName: club.name,
        status: 'skipped_frozen',
        postedEntryIds: [],
        totalCredits: 0,
        totalDebits: 0,
        netDelta: 0,
        availableBalanceAfter: frozenBalanceByClubId.get(club.id) ?? 0,
      });

      const now = this.clock.now();

      if (eligibleClubs.length === 0) {
        const allFrozenResponse: BillPayrollRoundResponse = {
          idempotentHit: false,
          seasonId: activeSeason.id,
          roundNumber: request.roundNumber,
          billedClubsCount: 0,
          alreadyBilledClubsCount: 0,
          skippedFrozenClubsCount: frozenClubs.length,
          totalEntriesPosted: 0,
          clubs: frozenClubs.map(mapFrozenClubResult),
        };
        if (trimmedClientKey !== null) {
          await this.ledgerRepository.recordCommandIdempotency({
            idempotencyKey: trimmedClientKey,
            federationId: request.federationId,
            operation: 'bill_payroll_round',
            requestPayloadHash: commandPayloadHash,
            responseJson: serializeBillPayrollResponse(allFrozenResponse),
            createdAt: now,
          });
        }
        return allFrozenResponse;
      }

      const lockedAccounts = await this.accountRepository.lockAccountsForUpdate(
        request.federationId,
        sortedClubIds,
      );
      const accountByClubId = new Map(
        lockedAccounts.map((acc) => [acc.clubId, acc]),
      );

      for (const clubId of sortedClubIds) {
        if (!accountByClubId.has(clubId)) {
          throw new FinanceAccountNotFoundError(clubId);
        }
      }

      const beforeSnapshots: Record<string, JsonObject> = {};
      for (const clubId of sortedClubIds) {
        const acc = accountByClubId.get(clubId)!;
        beforeSnapshots[clubId] = {
          availableBalance: acc.availableBalance.toString(),
          escrowReserved: acc.escrowReserved.toString(),
          accountingBalance: acc.accountingBalance.toString(),
          lastSequence: acc.lastSequence,
        };
      }

      // Constrói chaves determinísticas de verificação por (federationId, seasonId, clubId, roundNumber)
      const possibleLineSuffixes = [
        'fixed_revenue',
        'salary',
        'cap_fine',
        'negative_fine',
      ] as const;
      const allCandidateKeys: string[] = [];
      for (const clubId of sortedClubIds) {
        const prefix = `payroll:${request.federationId}:${activeSeason.id}:${clubId}:r${request.roundNumber}`;
        for (const suffix of possibleLineSuffixes) {
          allCandidateKeys.push(`${prefix}:${suffix}`);
        }
      }

      const existingEntries = await this.ledgerRepository.findByIdempotencyKeys(
        request.federationId,
        allCandidateKeys,
      );
      const existingByClubId = new Map<string, FinancialLedgerEntry[]>();
      for (const entry of existingEntries) {
        const list = existingByClubId.get(entry.clubId) ?? [];
        list.push(entry);
        existingByClubId.set(entry.clubId, list);
      }

      const entriesToAppend: FinancialLedgerEntry[] = [];
      const accountsToSave: typeof lockedAccounts = [];
      const results: BilledClubPayrollResultItem[] = [];
      let billedClubsCount = 0;
      let alreadyBilledClubsCount = 0;
      let matchingClientRetryClubs = 0;

      for (const clubId of sortedClubIds) {
        const club = clubById.get(clubId)!;
        const account = accountByClubId.get(clubId)!;
        const existingForClub = existingByClubId.get(clubId) ?? [];

        if (existingForClub.length > 0) {
          alreadyBilledClubsCount += 1;
          const matchesClientRetry =
            trimmedClientKey !== null &&
            existingForClub.some(
              (entry) =>
                entry.metadata['clientIdempotencyKey'] === trimmedClientKey,
            );
          if (matchesClientRetry) {
            matchingClientRetryClubs += 1;
          }

          let credits = 0n;
          let debits = 0n;
          for (const entry of existingForClub) {
            if (entry.direction === 'credit') credits += entry.amount;
            else debits += entry.amount;
          }

          results.push({
            clubId,
            clubName: club.name,
            status: 'already_billed',
            postedEntryIds: existingForClub.map((entry) => entry.id),
            totalCredits: bigIntToSafeMonetaryNumber(credits),
            totalDebits: bigIntToSafeMonetaryNumber(debits),
            netDelta: bigIntToSafeMonetaryNumber(credits - debits),
            availableBalanceAfter: bigIntToSafeMonetaryNumber(
              account.availableBalance,
            ),
          });
          continue;
        }

        const division = club.divisionCompetitionId
          ? (competitionById.get(club.divisionCompetitionId) ?? firstLeague)
          : firstLeague;
        const clubPolicy = parseFederationFinancePolicy({
          federationId: request.federationId,
          currencySymbol: meta.currencySymbol,
          economyModel: meta.economyModel,
          financesConfig: activeSeason.financesConfig,
          operationsConfig: activeSeason.operationsConfig,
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
        });

        const payrollSummary = computeClubPayrollSummary({
          players: playersByClubId.get(clubId) ?? [],
          policy: clubPolicy,
          currentRoundNumber: account.currentRoundNumber,
          availableBalance: account.availableBalance,
        });

        const keyPrefix = `payroll:${request.federationId}:${activeSeason.id}:${clubId}:r${request.roundNumber}`;
        const causeRef = `payroll:${activeSeason.id}:r${request.roundNumber}:${clubId}`;
        const requestPayloadHash = computeRequestPayloadHash({
          operation: 'bill_payroll_round',
          federationId: request.federationId,
          seasonId: activeSeason.id,
          clubId,
          roundNumber: request.roundNumber,
        });

        const plannedLines: Array<{
          suffix: (typeof possibleLineSuffixes)[number];
          direction: 'credit' | 'debit';
          amount: bigint;
          category: 'fixed_revenue' | 'salary_payroll' | 'fine';
          description: string;
          counterpartyLabel: string;
        }> = [];

        if (
          clubPolicy.fixedRoundRevenueEnabled &&
          clubPolicy.fixedRoundRevenueAmount > 0n
        ) {
          plannedLines.push({
            suffix: 'fixed_revenue',
            direction: 'credit',
            amount: clubPolicy.fixedRoundRevenueAmount,
            category: 'fixed_revenue',
            description: `Cota fixa da Rodada ${request.roundNumber} (${activeSeason.name}).`,
            counterpartyLabel: 'Direitos & Cota da Liga',
          });
        }

        // Regra: FIN-SAL-01 (A15-04) — folha salarial cobrada exclusivamente por rodada fechada (per_closed_round)
        const salaryDebitAmount = payrollSummary.totalRoundSalary;
        if (clubPolicy.salariesEnabled && salaryDebitAmount > 0n) {
          plannedLines.push({
            suffix: 'salary',
            direction: 'debit',
            amount: salaryDebitAmount,
            category: 'salary_payroll',
            description: `Folha salarial — Rodada ${request.roundNumber} (${payrollSummary.totalPlayersCount} atletas).`,
            counterpartyLabel: `Folha do Elenco (${payrollSummary.totalPlayersCount} atletas)`,
          });
        }

        if (
          clubPolicy.salaryCapEnabled &&
          clubPolicy.salaryCapExceedAction === 'fine' &&
          payrollSummary.isOverSalaryCap &&
          clubPolicy.salaryCapFineAmount > 0n
        ) {
          plannedLines.push({
            suffix: 'cap_fine',
            direction: 'debit',
            amount: clubPolicy.salaryCapFineAmount,
            category: 'fine',
            description: `Multa automática por exceder o teto salarial na Rodada ${request.roundNumber}.`,
            counterpartyLabel: 'Comissão de Fair Play Financeiro',
          });
        }

        let projectedAvailable = account.availableBalance;
        for (const planned of plannedLines) {
          projectedAvailable +=
            planned.direction === 'credit' ? planned.amount : -planned.amount;
        }

        if (
          clubPolicy.negativeBalanceRoundFineEnabled &&
          projectedAvailable < 0n &&
          clubPolicy.negativeBalanceRoundFineAmount > 0n
        ) {
          plannedLines.push({
            suffix: 'negative_fine',
            direction: 'debit',
            amount: clubPolicy.negativeBalanceRoundFineAmount,
            category: 'fine',
            description: `Multa automática por saldo negativo na Rodada ${request.roundNumber}.`,
            counterpartyLabel: 'Tesouraria da Federação',
          });
        }

        if (plannedLines.length === 0) {
          results.push({
            clubId,
            clubName: club.name,
            status: 'no_entries',
            postedEntryIds: [],
            totalCredits: 0,
            totalDebits: 0,
            netDelta: 0,
            availableBalanceAfter: bigIntToSafeMonetaryNumber(
              account.availableBalance,
            ),
          });
          continue;
        }

        let workingAccount = account;
        const clubPostedIds: string[] = [];
        let clubCredits = 0n;
        let clubDebits = 0n;

        for (const line of plannedLines) {
          const nextSequence = workingAccount.lastSequence + 1;
          const entry = FinancialLedgerEntry.create({
            id: this.random.uuid(),
            federationId: request.federationId,
            clubId,
            seasonId: activeSeason.id,
            sequence: nextSequence,
            direction: line.direction,
            amount: line.amount,
            category: line.category,
            description: line.description,
            causeRef,
            counterpartyLabel: line.counterpartyLabel,
            actorUserId: request.actorUserId,
            actorRole: request.actorRole,
            idempotencyKey: `${keyPrefix}:${line.suffix}`,
            requestPayloadHash,
            roundNumber: request.roundNumber,
            metadata: {
              source: 'payroll_round_billing',
              actorName: request.actorName,
              clubName: club.name,
              roundNumber: request.roundNumber,
              ...(trimmedClientKey
                ? { clientIdempotencyKey: trimmedClientKey }
                : {}),
            },
            createdAt: now,
          });

          workingAccount = workingAccount.applyDelta({
            signedAmount: entry.signedAmount,
            escrowDelta: entry.escrowDelta,
            nextSequence,
            nextRoundNumber: request.roundNumber,
            updatedAt: now,
          });

          entriesToAppend.push(entry);
          clubPostedIds.push(entry.id);
          if (entry.direction === 'credit') clubCredits += entry.amount;
          else clubDebits += entry.amount;
        }

        accountsToSave.push(workingAccount);
        billedClubsCount += 1;
        results.push({
          clubId,
          clubName: club.name,
          status: 'billed',
          postedEntryIds: clubPostedIds,
          totalCredits: bigIntToSafeMonetaryNumber(clubCredits),
          totalDebits: bigIntToSafeMonetaryNumber(clubDebits),
          netDelta: bigIntToSafeMonetaryNumber(clubCredits - clubDebits),
          availableBalanceAfter: bigIntToSafeMonetaryNumber(
            workingAccount.availableBalance,
          ),
        });
      }

      // Todos os clubes elegíveis já estavam cobrados para esta rodada
      if (billedClubsCount === 0 && alreadyBilledClubsCount > 0) {
        if (matchingClientRetryClubs === alreadyBilledClubsCount) {
          return {
            idempotentHit: true,
            seasonId: activeSeason.id,
            roundNumber: request.roundNumber,
            billedClubsCount: 0,
            alreadyBilledClubsCount,
            skippedFrozenClubsCount: frozenClubs.length,
            totalEntriesPosted: 0,
            clubs: [...results, ...frozenClubs.map(mapFrozenClubResult)],
          };
        }

        throw new PayrollAlreadyBilledError(
          isSingleClubMode
            ? `A folha da Rodada ${request.roundNumber} já foi cobrada para ${eligibleClubs[0].name}.`
            : `Todos os clubes elegíveis já tiveram a folha da Rodada ${request.roundNumber} cobrada.`,
          {
            seasonId: activeSeason.id,
            roundNumber: request.roundNumber,
            clubId: request.clubId ?? null,
          },
        );
      }

      if (entriesToAppend.length > 0) {
        await this.ledgerRepository.appendEntries(entriesToAppend);
      }
      const afterSnapshots: Record<string, JsonObject> = {};
      for (const account of accountsToSave) {
        const saved = await this.accountRepository.save(account);
        afterSnapshots[saved.clubId] = {
          availableBalance: saved.availableBalance.toString(),
          escrowReserved: saved.escrowReserved.toString(),
          accountingBalance: saved.accountingBalance.toString(),
          lastSequence: saved.lastSequence,
        };
      }

      if (entriesToAppend.length > 0) {
        const mutatedBeforeSnapshots: Record<string, JsonObject> = {};
        for (const clubId of Object.keys(afterSnapshots)) {
          if (beforeSnapshots[clubId]) {
            mutatedBeforeSnapshots[clubId] = beforeSnapshots[clubId];
          }
        }

        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          action: 'FINANCE_PAYROLL_ROUND_BILLED',
          entityType: isSingleClubMode ? 'club_financial_account' : 'season',
          entityId: request.clubId ?? activeSeason.id,
          before: mutatedBeforeSnapshots,
          after: afterSnapshots,
          metadata: {
            actorName: request.actorName,
            seasonId: activeSeason.id,
            roundNumber: request.roundNumber,
            ...(isSingleClubMode && request.clubId
              ? { clubId: request.clubId }
              : {}),
            billedClubsCount,
            alreadyBilledClubsCount,
            skippedFrozenClubsCount: frozenClubs.length,
            totalEntriesPosted: entriesToAppend.length,
            summary: isSingleClubMode
              ? `Folha da Rodada ${request.roundNumber} cobrada para ${eligibleClubs[0].name} (${entriesToAppend.length} lançamentos).`
              : `Folha oficial da Rodada ${request.roundNumber} cobrada em lote para ${billedClubsCount} clube(s) (${entriesToAppend.length} lançamentos).`,
          },
          ipAddress: request.ipAddress ?? null,
        });

        await this.enqueueOutboxEventUseCase.execute({
          federationId: request.federationId,
          aggregateType: 'season',
          aggregateId: activeSeason.id,
          eventType: 'finance.payroll_round_billed',
          payload: {
            federationId: request.federationId,
            seasonId: activeSeason.id,
            roundNumber: request.roundNumber,
            billedClubsCount,
            totalEntriesPosted: entriesToAppend.length,
            clubIds: accountsToSave.map((acc) => acc.clubId),
          },
        });
      }

      for (const club of frozenClubs) {
        results.push(mapFrozenClubResult(club));
      }

      const freshResponse: BillPayrollRoundResponse = {
        idempotentHit: false,
        seasonId: activeSeason.id,
        roundNumber: request.roundNumber,
        billedClubsCount,
        alreadyBilledClubsCount,
        skippedFrozenClubsCount: frozenClubs.length,
        totalEntriesPosted: entriesToAppend.length,
        clubs: results,
      };

      if (trimmedClientKey !== null) {
        await this.ledgerRepository.recordCommandIdempotency({
          idempotencyKey: trimmedClientKey,
          federationId: request.federationId,
          operation: 'bill_payroll_round',
          requestPayloadHash: commandPayloadHash,
          responseJson: serializeBillPayrollResponse(freshResponse),
          createdAt: now,
        });
      }

      return freshResponse;
    });
  }
}
