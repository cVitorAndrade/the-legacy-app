import { ClubFinancialAccount } from 'src/modules/finance/domain/entities/club-financial-account.entity';
import { FinancialLedgerEntry } from 'src/modules/finance/domain/entities/financial-ledger-entry.entity';
import {
  computeClubPayrollSummary,
  computeReconciliationDiff,
  parseFederationFinancePolicy,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  buildEmptySerializedPayrollSummary,
  serializeCashflowTimeline,
  serializeCategoryBreakdown,
  serializeClubFinancialAccount,
  serializeFinancePolicy,
  serializeLedgerEntry,
  serializePayrollSummary,
  serializeReconciliationDiff,
} from './finance-serialization.dto';

describe('Finance Serialization DTOs (FIN-CAP-01, FIN-VAL-01, FIN-SAL-01, FIN-PRZ-01, FIN-LED-03, MKT-LOA-01)', () => {
  const now = new Date('2026-12-14T12:00:00.000Z');

  it('FIN-CAP-01 / FIN-PRZ-01 / MAT-WO-01 / FIN-ROL-01 / MKT-LOA-01: serializeFinancePolicy preserva compatibilidade aditiva (salaryCapAmount = 0) e expõe campos canônicos resolvidos (incluindo loansEnabled)', () => {
    const disabledCapPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        economyEnabled: true,
        salaryCapEnabled: false,
        seasonInjection: 15_000_000,
        balanceCap: 150_000_000,
        divisionMovementAdjustmentEnabled: true,
        promotionBonus: 8_000_000,
        relegationPenalty: 3_000_000,
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPercent: 7,
        playerReleaseRefundMode: 'percentage',
        playerReleaseRefundPercent: 40,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          {
            id: 'ref-1',
            minOverall: 1,
            maxOverall: 99,
            referenceValue: 2_500_000,
          },
        ],
        matchBonusAppliesTo: { leagues: true, cups: false },
        matchBonusOverridesByCompetition: {
          'cup-1': {
            mode: 'custom',
            winBonusEnabled: true,
            winBonusAmount: 900_000,
            drawBonusEnabled: false,
            drawBonusAmount: 0,
            goalScoredBonusEnabled: false,
            goalScoredBonusAmount: 0,
            cleanSheetBonusEnabled: false,
            cleanSheetBonusAmount: 0,
            lossPenaltyEnabled: false,
            lossPenaltyAmount: 0,
          },
        },
        positionPrizesEnabled: true,
        positionPrizesByDivision: {
          'div-1': [
            { id: 'pos-1', positionFrom: 1, positionTo: 1, amount: 10_000_000 },
          ],
        },
        cupPrizesEnabled: true,
        cupPrizesByCup: {
          'cup-1': {
            enabled: true,
            championAmount: 6_000_000,
            runnerUpAmount: 3_000_000,
            semifinalistAmount: 1_000_000,
          },
        },
        topScorerPrizeEnabled: true,
        topScorerPrizeAmount: 2_000_000,
        topAssisterPrizeEnabled: true,
        topAssisterPrizeAmount: 1_500_000,
        mostMotmsPrizeEnabled: true,
        mostMotmsPrizeAmount: 1_200_000,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 1_800_000,
        individualPrizeOverridesByCompetition: {
          'cup-1': {
            mode: 'custom',
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 1_100_000,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
          },
        },
      },
      operationsConfig: {
        woFineEnabled: true,
        woFineAmount: 750_000,
        directProposalsEnabled: true,
        loansEnabled: false,
      },
      targetDivision: {
        id: 'div-1',
        divisionLevel: 1,
        clubsCount: 16,
        format: 'points',
        matchFormat: 'round_trip',
      },
      cups: [
        {
          id: 'cup-1',
          name: 'Copa Nacional',
          acronym: 'CN',
          category: 'main',
          clubsCount: 8,
          format: 'knockout',
          knockoutSlots: 8,
        },
      ],
    });

    const dto = serializeFinancePolicy(disabledCapPolicy);
    expect(dto.salaryCapEnabled).toBe(false);
    expect(dto.salaryCapAmount).toBe(0);
    expect(dto.resolvedSalaryCapAmount).toBeNull();
    expect(dto.seasonInjection).toBe(15_000_000);
    expect(dto.balanceCap).toBe(150_000_000);
    expect(dto.divisionMovementAdjustmentEnabled).toBe(true);
    expect(dto.promotionBonus).toBe(8_000_000);
    expect(dto.relegationPenalty).toBe(3_000_000);
    expect(dto.marketPurchaseTaxPercent).toBe(7);
    expect(dto.marketPurchaseTaxPct).toBe(7);
    expect(dto.playerReleaseRefundPercent).toBe(40);
    expect(dto.playerReleaseRefundPct).toBe(40);
    expect(dto.woFineEnabled).toBe(true);
    expect(dto.woFineAmount).toBe(750_000);
    expect(dto.woFineLedgerCategory).toBe('fine');
    expect(dto.loansEnabled).toBe(false);
    expect(dto.matchBonusAppliesTo).toEqual({ leagues: true, cups: false });
    expect(dto.matchBonusOverridesByCompetition['cup-1']?.winBonusAmount).toBe(
      900_000,
    );
    expect(dto.ovrReferenceValueEnabled).toBe(true);
    expect(dto.ovrReferenceValueTiers).toEqual([
      {
        id: 'ref-1',
        minOverall: 1,
        maxOverall: 99,
        referenceValue: 2_500_000,
      },
    ]);
    expect(dto.divisionPositionPrizes).toEqual([
      { id: 'pos-1', positionFrom: 1, positionTo: 1, amount: 10_000_000 },
    ]);
    expect(dto.cupPrizes[0]).toEqual({
      cupId: 'cup-1',
      cupName: 'Copa Nacional',
      acronym: 'CN',
      hasSemifinals: true,
      config: {
        enabled: true,
        championAmount: 6_000_000,
        runnerUpAmount: 3_000_000,
        semifinalistAmount: 1_000_000,
      },
    });
    expect(dto.topAssisterPrizeAmount).toBe(1_500_000);
    expect(dto.mostMotmsPrizeAmount).toBe(1_200_000);
    expect(dto.highestAvgRatingPrizeAmount).toBe(1_800_000);
    expect(
      dto.individualPrizeOverridesByCompetition['cup-1']?.topScorerPrizeAmount,
    ).toBe(1_100_000);
    expect(dto.totalSeasonRounds).toBe(30);
  });

  it('FIN-VAL-01 / FIN-SAL-01 / FIN-CAP-01: serializePayrollSummary mantém campos numéricos legados e expõe resolved* nulos, projeção de renovação e topEarners <= 5', () => {
    const policy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        salaryCapEnabled: false,
        ovrReferenceValueEnabled: false,
        loanSalaryPayer: 'origin_club',
      },
    });

    const players = Array.from({ length: 6 }, (_, index) => ({
      playerId: `p-${index + 1}`,
      shirtNumber: index + 1,
      name: `Player ${index + 1}`,
      registeredPosition: index === 0 ? 'GK' : 'CM',
      overall: 86,
      age: 25,
      salary: BigInt((6 - index) * 20_000),
      acquiredPrice: null,
      isOnLoan: index === 5,
      isLoanedOutByClub: index === 5,
      loanFromClubId: index === 5 ? 'club-1' : null,
      isPreAllocated: false,
    }));

    const summary = computeClubPayrollSummary({
      players,
      policy,
      currentRoundNumber: 0,
      availableBalance: 5_000_000n,
    });
    const dto = serializePayrollSummary(summary);

    expect(dto.totalPlayersCount).toBe(5);
    expect(dto.topEarners).toHaveLength(5);
    expect(dto.salaryCapAmount).toBe(0);
    expect(dto.resolvedSalaryCapAmount).toBeNull();
    expect(dto.salaryCapHeadroom).toBe(0);
    expect(dto.resolvedSalaryCapHeadroom).toBeNull();
    expect(dto.totalMarketValue).toBe(0);
    expect(dto.resolvedTotalMarketValue).toBeNull();
    expect(dto.marketValueBasis).toBe('disabled');

    const firstRow = dto.players[0];
    expect(firstRow.marketValue).toBe(0);
    expect(firstRow.resolvedMarketValue).toBeNull();
    expect(firstRow.contractTierLabel).toBe('Contrato vigente');
    expect(firstRow.projectedNextSeasonSalary).toBe(150_000);
    expect(firstRow.projectedTierLabel).toBe('OVR 85–89');
    expect(firstRow.hasRenewalSalaryChange).toBe(true);

    const loanedOutRow = dto.players.find((row) => row.playerId === 'p-6')!;
    expect(loanedOutRow.isLoanedOut).toBe(true);

    // Com teto e custo real de aquisição ativos, campos legados e resolved* espelham os valores exatos
    const cappedPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        salaryCapEnabled: true,
        salaryCapAmount: 500_000,
        ovrReferenceValueEnabled: false,
      },
    });
    const cappedDto = serializePayrollSummary(
      computeClubPayrollSummary({
        players: [
          {
            playerId: 'p-own',
            shirtNumber: 9,
            name: 'Adriano',
            registeredPosition: 'CF',
            overall: 91,
            age: 24,
            salary: 250_000n,
            acquiredPrice: 25_000_000n,
            isOnLoan: false,
            loanFromClubId: null,
            isPreAllocated: false,
          },
        ],
        policy: cappedPolicy,
        currentRoundNumber: 0,
        availableBalance: 10_000_000n,
      }),
    );
    expect(cappedDto.salaryCapAmount).toBe(500_000);
    expect(cappedDto.resolvedSalaryCapAmount).toBe(500_000);
    expect(cappedDto.salaryCapHeadroom).toBe(250_000);
    expect(cappedDto.resolvedSalaryCapHeadroom).toBe(250_000);
    expect(cappedDto.totalMarketValue).toBe(25_000_000);
    expect(cappedDto.resolvedTotalMarketValue).toBe(25_000_000);
    expect(cappedDto.players[0]?.marketValue).toBe(25_000_000);
    expect(cappedDto.players[0]?.resolvedMarketValue).toBe(25_000_000);
    expect(cappedDto.marketValueBasis).toBe('acquisition_cost');
  });

  it('FIN-LED-03 / FIN-LED-05: serializa account (com maxBidPower), ledger entry, reconciliation diff e rejeita overflow > MAX_SAFE_INTEGER', () => {
    const account = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: 5_000_000n,
        availableBalance: -2_000_000n,
        escrowReserved: 7_000_000n,
        lastSequence: 3,
        currentRoundNumber: 2,
        version: 4,
        createdAt: now,
        updatedAt: now,
      },
      'acc-1',
    );

    expect(
      serializeClubFinancialAccount(account, {
        negativeBalanceMode: 'allow_up_to_limit',
        negativeBalanceLimit: 5_000_000n,
      }).maxBidPower,
    ).toBe(3_000_000);

    // Quando saldo disponível está abaixo do limite mínimo, maxBidPower zera (nunca negativo)
    expect(
      serializeClubFinancialAccount(account, {
        negativeBalanceMode: 'block',
        negativeBalanceLimit: 0n,
      }).maxBidPower,
    ).toBe(0);

    const entry = FinancialLedgerEntry.create({
      id: 'e-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'debit',
      amount: 1_000_000n,
      category: 'fine',
      description: 'Multa disciplinar',
      causeRef: 'wo:1',
      counterpartyLabel: 'Federação',
      actorUserId: 'u-1',
      actorRole: 'owner',
      idempotencyKey: 'idem-1',
      requestPayloadHash: 'a'.repeat(64),
      roundNumber: 2,
      createdAt: now,
    });
    const entryDto = serializeLedgerEntry({
      entry,
      runningBalance: 4_000_000n,
      isReversed: false,
      actorName: 'Owner',
    });
    expect(entryDto.amount).toBe(1_000_000);
    expect(entryDto.signedAmount).toBe(-1_000_000);
    expect(entryDto.runningBalance).toBe(4_000_000);
    expect(entryDto.createdAtIso).toBe(now.toISOString());

    const diffDto = serializeReconciliationDiff(
      computeReconciliationDiff(account, {
        availableBalance: -1_000_000n,
        escrowReserved: 7_000_000n,
        lastSequence: 4,
        entriesCount: 4,
      }),
    );
    expect(diffDto.isConsistent).toBe(false);
    expect(diffDto.availableBalanceDiff).toBe(-1_000_000);
    expect(diffDto.sequenceDiff).toBe(-1);

    // Overflow seguro de número monetário na borda HTTP dispara DomainError tipado (ex.: maxBidPower = MAX_SAFE_INTEGER + limite)
    const atMaxAccount = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: BigInt(Number.MAX_SAFE_INTEGER),
        availableBalance: BigInt(Number.MAX_SAFE_INTEGER),
        escrowReserved: 0n,
        lastSequence: 1,
        currentRoundNumber: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      'acc-at-max',
    );
    expect(() =>
      serializeClubFinancialAccount(atMaxAccount, {
        negativeBalanceMode: 'allow_up_to_limit',
        negativeBalanceLimit: 10n,
      }),
    ).toThrow(DomainError);

    // Novos serializadores do Bloco 5B: categoryBreakdown, cashflowTimeline e folha vazia mascarada
    expect(
      serializeCategoryBreakdown([
        {
          group: 'salaries',
          label: 'Folha Salarial',
          credits: 0n,
          debits: 500_000n,
          net: -500_000n,
          entriesCount: 1,
        },
      ]),
    ).toEqual([
      {
        group: 'salaries',
        label: 'Folha Salarial',
        credits: 0,
        debits: 500_000,
        net: -500_000,
        entriesCount: 1,
      },
    ]);

    expect(
      serializeCashflowTimeline([
        {
          roundNumber: 1,
          label: 'R01',
          accountingBalance: 50_000_000n,
          availableBalance: 45_000_000n,
          runningEscrow: 5_000_000n,
          credits: 1_000_000n,
          debits: 500_000n,
          netDelta: 500_000n,
          isOffRound: false,
        },
      ]),
    ).toEqual([
      {
        roundNumber: 1,
        label: 'R01',
        accountingBalance: 50_000_000,
        availableBalance: 45_000_000,
        runningEscrow: 5_000_000,
        credits: 1_000_000,
        debits: 500_000,
        netDelta: 500_000,
        isOffRound: false,
      },
    ]);

    const emptyPayroll = buildEmptySerializedPayrollSummary({
      salaryCapEnabled: true,
      salaryCapAmount: 2_000_000n,
    });
    expect(emptyPayroll.players).toEqual([]);
    expect(emptyPayroll.resolvedSalaryCapAmount).toBe(2_000_000);
    expect(emptyPayroll.marketValueBasis).toBe('disabled');
  });
});
