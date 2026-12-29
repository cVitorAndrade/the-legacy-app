import { Injectable } from '@nestjs/common';
import { ListSeasonClubsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import {
  ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES,
  AllowedAdminAdjustmentCategory,
  LedgerDirection,
  MAX_LEDGER_DESCRIPTION_LENGTH,
  MAX_LEDGER_ENTRY_AMOUNT,
  MIN_LEDGER_DESCRIPTION_LENGTH,
  isAllowedAdminAdjustmentDirection,
} from 'src/modules/finance/domain/enums/finance.enum';
import { FinancialLedgerRepository } from 'src/modules/finance/domain/repositories/financial-ledger.repository';
import {
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { Money } from 'src/modules/finance/domain/value-objects/money.vo';
import { ListFederationSeasonsUseCase } from 'src/modules/season/application/use-cases/list-federation-seasons/list-federation-seasons.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import {
  ClubFinancialAccountDto,
  FinancialLedgerEntryDto,
  serializeClubFinancialAccount,
  serializeLedgerEntry,
} from '../../dtos/finance-serialization.dto';
import {
  ClubEconomyFrozenError,
  EconomyDisabledError,
  FinanceAccountNotFoundError,
  FinanceFederationNotFoundError,
  FinanceSeasonNotActiveError,
  FinanceSeasonNotFoundError,
  InvalidFinanceOperationError,
  ManualAdjustmentDisabledError,
  TreasuryRoleForbiddenError,
} from '../../errors/finance.errors';
import { FinanceFederationReadPort } from '../../ports/finance-federation-read.port';
import { PostLedgerEntriesUseCase } from '../post-ledger-entries/post-ledger-entries.use-case';

export interface PostAdminAdjustmentRequest {
  federationId: string;
  clubId: string;
  actorUserId: string;
  actorName: string;
  actorRole: FederationMemberRole;
  ipAddress?: string | null;
  direction: LedgerDirection;
  category: AllowedAdminAdjustmentCategory;
  amount: number;
  description: string;
  causeRef?: string;
  counterpartyLabel?: string;
  idempotencyKey: string;
}

export interface PostAdminAdjustmentResponse {
  idempotentHit: boolean;
  entry: FinancialLedgerEntryDto;
  account: ClubFinancialAccountDto;
}

/**
 * Lança ajuste manual, multa, bônus ou premiação administrativa no ledger do clube.
 * Regras: FIN-AUT-01, FIN-CAP-01, FIN-LED-01, FIN-LED-03, FIN-LED-04, PLT-AUD-01.
 */
@Injectable()
export class PostAdminAdjustmentUseCase {
  constructor(
    private readonly financeFederationReadPort: FinanceFederationReadPort,
    private readonly listFederationSeasonsUseCase: ListFederationSeasonsUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly postLedgerEntriesUseCase: PostLedgerEntriesUseCase,
    private readonly ledgerRepository: FinancialLedgerRepository,
  ) {}

  async execute(
    request: PostAdminAdjustmentRequest,
  ): Promise<PostAdminAdjustmentResponse> {
    // Regra: FIN-AUT-01 — defesa em profundidade na camada de aplicação
    if (!isTreasuryWriterRole(request.actorRole)) {
      throw new TreasuryRoleForbiddenError();
    }

    if (!ALLOWED_ADMIN_ADJUSTMENT_CATEGORIES.includes(request.category)) {
      throw new InvalidFinanceOperationError(
        'INVALID_CATEGORY',
        `Categoria "${request.category}" não permitida em lançamento manual administrativo.`,
      );
    }

    // Regra: FIN-LED-03 (A15-06) — direções estritamente coerentes por categoria
    if (
      !isAllowedAdminAdjustmentDirection(request.category, request.direction)
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_DIRECTION',
        `A direção "${request.direction}" não é permitida para a categoria "${request.category}".`,
        { category: request.category, direction: request.direction },
      );
    }

    const amountMoney = Money.fromSafeInt(request.amount, 'amount');
    if (!amountMoney.isPositive()) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        'Informe um valor inteiro positivo maior que zero.',
      );
    }
    // Regra: FIN-LED-03 (A15-06) — teto seguro <= 1_000_000_000_000 por lançamento
    if (amountMoney.amount > MAX_LEDGER_ENTRY_AMOUNT) {
      throw new InvalidFinanceOperationError(
        'INVALID_AMOUNT',
        `O valor máximo permitido por lançamento é ${MAX_LEDGER_ENTRY_AMOUNT.toString()}.`,
        { maxAmount: MAX_LEDGER_ENTRY_AMOUNT.toString() },
      );
    }

    const trimmedDescription = request.description.trim();
    if (
      trimmedDescription.length < MIN_LEDGER_DESCRIPTION_LENGTH ||
      trimmedDescription.length > MAX_LEDGER_DESCRIPTION_LENGTH
    ) {
      throw new InvalidFinanceOperationError(
        'INVALID_REASON',
        `A justificativa deve ter entre ${MIN_LEDGER_DESCRIPTION_LENGTH} e ${MAX_LEDGER_DESCRIPTION_LENGTH} caracteres.`,
      );
    }

    const [meta, seasons] = await Promise.all([
      this.financeFederationReadPort.findFederationMeta(request.federationId),
      this.listFederationSeasonsUseCase.execute(request.federationId),
    ]);
    if (!meta) {
      throw new FinanceFederationNotFoundError();
    }
    const activeSeason = selectActiveOrDraftSeason(seasons);
    if (!activeSeason) {
      throw new FinanceSeasonNotFoundError();
    }
    if (activeSeason.status === 'finished') {
      throw new FinanceSeasonNotActiveError(
        'Não é permitido realizar lançamentos manuais em uma temporada encerrada.',
        { seasonId: activeSeason.id, status: activeSeason.status },
      );
    }

    const [competitions, clubs] = await Promise.all([
      this.listSeasonCompetitionsUseCase.execute(
        request.federationId,
        activeSeason.id,
      ),
      this.listSeasonClubsUseCase.execute(
        request.federationId,
        activeSeason.id,
      ),
    ]);

    const club = clubs.find((item) => item.id === request.clubId);
    if (!club) {
      throw new FinanceAccountNotFoundError(request.clubId);
    }

    const division =
      competitions.find((comp) => comp.id === club.divisionCompetitionId) ??
      competitions.find((comp) => comp.kind === 'league') ??
      null;

    const policy = parseFederationFinancePolicy({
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

    if (!policy.economyEnabled) {
      throw new EconomyDisabledError(policy.disabledReason ?? undefined);
    }
    if (!policy.manualAdminAdjustmentEnabled) {
      throw new ManualAdjustmentDisabledError();
    }
    if (club.isEconomyFrozen) {
      throw new ClubEconomyFrozenError(club.name);
    }

    const causeRef =
      request.causeRef && request.causeRef.trim().length > 0
        ? request.causeRef.trim()
        : `manual:${request.category}:${request.clubId}`;
    const counterpartyLabel =
      request.counterpartyLabel && request.counterpartyLabel.trim().length > 0
        ? request.counterpartyLabel.trim()
        : 'Administração da Federação';

    // Regra: FIN-CAP-01 (A15-06 Decisão #2a) — débito administrativo (`admin_adjustment`) e multa (`fine`)
    // são lançamentos compulsórios da tesouraria e incidem mesmo sob `negativeBalanceMode = 'block'`.
    const minimumAvailableBalanceAfter = undefined;

    const result = await this.postLedgerEntriesUseCase.execute({
      federationId: request.federationId,
      lines: [
        {
          clubId: request.clubId,
          seasonId: activeSeason.id,
          direction: request.direction,
          amount: amountMoney.amount,
          category: request.category,
          description: trimmedDescription,
          causeRef,
          counterpartyLabel,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          idempotencyKey: request.idempotencyKey.trim(),
          roundNumber: null,
          metadata: {
            source: 'admin_manual_adjustment',
            actorName: request.actorName,
            clubName: club.name,
          },
          minimumAvailableBalanceAfter,
        },
      ],
      payloadFingerprintSource: {
        operation: 'admin_adjustment',
        federationId: request.federationId,
        seasonId: activeSeason.id,
        clubId: request.clubId,
        direction: request.direction,
        category: request.category,
        amount: amountMoney.amount,
        description: trimmedDescription,
        causeRef,
        counterpartyLabel,
      },
      audit: {
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: request.clubId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        ipAddress: request.ipAddress ?? null,
        metadata: {
          actorName: request.actorName,
          clubName: club.name,
          category: request.category,
          direction: request.direction,
          amount: amountMoney.amount.toString(),
          summary: `${request.direction === 'credit' ? 'Crédito' : 'Débito'} manual (${request.category}) em ${club.name}: ${trimmedDescription}`,
        },
      },
    });

    const postedEntry = result.entries[0];
    const updatedAccount = result.accountsByClubId.get(request.clubId)!;

    // Regra: FIN-LED-04 (A15-03) — replay idempotente devolve metadados históricos originais
    let runningBalance = updatedAccount.availableBalance;
    let isReversed = false;
    let actorName = request.actorName;

    if (result.idempotentHit) {
      const [historicalRunningBalance, reversalEntry, userNames] =
        await Promise.all([
          this.ledgerRepository.getRunningBalanceAtSequence(
            request.federationId,
            request.clubId,
            postedEntry.sequence,
          ),
          this.ledgerRepository.findReversalOf(
            request.federationId,
            postedEntry.id,
          ),
          postedEntry.actorUserId
            ? this.financeFederationReadPort.findUserNamesByIds([
                postedEntry.actorUserId,
              ])
            : Promise.resolve(new Map<string, string>()),
        ]);

      runningBalance = historicalRunningBalance;
      isReversed = reversalEntry !== null;
      const metaActor = postedEntry.metadata['actorName'];
      const resolvedOriginalActor =
        (postedEntry.actorUserId
          ? userNames.get(postedEntry.actorUserId)
          : undefined) ??
        (typeof metaActor === 'string' && metaActor.trim().length > 0
          ? metaActor.trim()
          : undefined);
      actorName = resolvedOriginalActor ?? 'Sistema The Legacy';
    }

    return {
      idempotentHit: result.idempotentHit,
      entry: serializeLedgerEntry({
        entry: postedEntry,
        runningBalance,
        isReversed,
        actorName,
      }),
      account: serializeClubFinancialAccount(updatedAccount, policy),
    };
  }
}
