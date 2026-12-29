import { createHash } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ClubFinancialAccount } from '../entities/club-financial-account.entity';
import { FinancialLedgerEntry } from '../entities/financial-ledger-entry.entity';
import {
  DEFAULT_OVR_SALARY_TIERS,
  buildFinanceLedgerCsv,
  canViewerInspectAllClubs,
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeClubPeriodAnalyticsFromEntries,
  computeLedgerChecksum,
  computeMinimumAllowedAvailableBalance,
  computeReconciliationDiff,
  computeRequestPayloadHash,
  doesFinanceAuditLogBelongToClub,
  escapeCsvCell,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
  resolveCompetitionIndividualPrizes,
  resolveCompetitionMatchBonuses,
  resolveEffectiveAuthBalanceVisibility,
  resolvePlayerReferenceValueByOverall,
  resolveSalaryPerRoundByOverall,
} from './finance-policy.service';

describe('Finance Policy Domain Service (FIN-AUT-01, FIN-SAL-01, FIN-VAL-01, FIN-CAP-01, FIN-PRZ-01, FIN-LED-04/05)', () => {
  it.each([
    [99, 250_000n],
    [90, 250_000n],
    [89, 150_000n],
    [85, 150_000n],
    [84, 90_000n],
    [80, 90_000n],
    [79, 45_000n],
    [75, 45_000n],
    [74, 20_000n],
    [60, 20_000n],
    [55, 20_000n],
    [1, 20_000n],
  ])(
    'FIN-SAL-01 / SQD-OVR-01: resolveSalaryPerRoundByOverall(%i) retorna %s na escala 1..99',
    (ovr, expected) => {
      const resolved = resolveSalaryPerRoundByOverall(
        ovr,
        DEFAULT_OVR_SALARY_TIERS,
      );
      expect(resolved.salaryPerRound).toBe(expected);
    },
  );

  it('FIN-AUT-01: apenas OWNER e ADMIN têm permissão de escrita na tesouraria (COMMISSIONER e MEMBER são leitura)', () => {
    expect(isTreasuryWriterRole(FederationMemberRole.OWNER)).toBe(true);
    expect(isTreasuryWriterRole(FederationMemberRole.ADMIN)).toBe(true);
    expect(isTreasuryWriterRole(FederationMemberRole.COMMISSIONER)).toBe(false);
    expect(isTreasuryWriterRole(FederationMemberRole.MEMBER)).toBe(false);
  });

  it('FIN-AUT-01 / PLT-TEN-02 (A15-01): sob club_and_admins apenas OWNER e ADMIN inspecionam rivais (COMMISSIONER fica restrito ao próprio clube)', () => {
    // Modo público -> todos os papéis visualizam e inspecionam
    for (const role of [
      FederationMemberRole.OWNER,
      FederationMemberRole.ADMIN,
      FederationMemberRole.COMMISSIONER,
      FederationMemberRole.MEMBER,
    ]) {
      expect(
        canViewerInspectAllClubs({
          balanceVisibility: 'public',
          viewerRole: role,
        }),
      ).toBe(true);
      expect(
        canViewerSeeClubFinance({
          balanceVisibility: 'public',
          viewerRole: role,
          viewerClubId: 'club-1',
          targetClubId: 'club-2',
        }),
      ).toBe(true);
    }

    // Modo club_and_admins -> OWNER/ADMIN têm acesso amplo; COMMISSIONER e MEMBER só veem o próprio clube
    expect(
      canViewerInspectAllClubs({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.OWNER,
      }),
    ).toBe(true);
    expect(
      canViewerInspectAllClubs({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.ADMIN,
      }),
    ).toBe(true);
    expect(
      canViewerInspectAllClubs({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
      }),
    ).toBe(false);
    expect(
      canViewerInspectAllClubs({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
      }),
    ).toBe(false);

    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: null,
        targetClubId: 'club-2',
      }),
    ).toBe(false);
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-1',
        targetClubId: 'club-2',
      }),
    ).toBe(false);
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: 'club-1',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: null,
        targetClubId: 'club-2',
      }),
    ).toBe(true);
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        targetClubId: 'club-2',
      }),
    ).toBe(false);
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
        targetClubId: 'club-1',
      }),
    ).toBe(true);
  });

  it('FIN-AUT-01 / PLT-TEN-02 (A15-01): canViewerSeeFinanceAuditLog bloqueia logs financeiros rivais para COMMISSIONER e MEMBER sob club_and_admins', () => {
    // Log de ajuste manual do rival club-2 oculto para MEMBER e COMMISSIONER sob club_and_admins
    for (const restrictedRole of [
      FederationMemberRole.MEMBER,
      FederationMemberRole.COMMISSIONER,
    ]) {
      expect(
        canViewerSeeFinanceAuditLog({
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-2',
          metadata: { clubName: 'Milan', summary: 'Crédito de € 10M em Milan' },
          balanceVisibility: 'club_and_admins',
          viewerRole: restrictedRole,
          viewerClubId: 'club-1',
        }),
      ).toBe(false);

      // Próprio clube é visível
      expect(
        canViewerSeeFinanceAuditLog({
          action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
          entityType: 'club_financial_account',
          entityId: 'club-1',
          metadata: { clubName: 'Juventus' },
          balanceVisibility: 'club_and_admins',
          viewerRole: restrictedRole,
          viewerClubId: 'club-1',
        }),
      ).toBe(true);

      // Cobrança em lote da temporada (sem valores individuais) é visível
      expect(
        canViewerSeeFinanceAuditLog({
          action: 'FINANCE_PAYROLL_ROUND_BILLED',
          entityType: 'season',
          entityId: 'season-1',
          metadata: { roundNumber: 1 },
          balanceVisibility: 'club_and_admins',
          viewerRole: restrictedRole,
          viewerClubId: null,
        }),
      ).toBe(true);
    }

    // ADMIN e OWNER veem logs de rivais sob club_and_admins
    expect(
      canViewerSeeFinanceAuditLog({
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { clubName: 'Milan' },
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.ADMIN,
        viewerClubId: null,
      }),
    ).toBe(true);

    // Transferência envolvendo club-1 como destino (toClubId) é visível para club-1 e oculta para club-3
    expect(
      canViewerSeeFinanceAuditLog({
        action: 'FINANCE_TRANSFER_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { fromClubId: 'club-2', toClubId: 'club-1' },
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      canViewerSeeFinanceAuditLog({
        action: 'FINANCE_TRANSFER_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { fromClubId: 'club-2', toClubId: 'club-1' },
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-3',
      }),
    ).toBe(false);

    expect(
      doesFinanceAuditLogBelongToClub({
        action: 'FINANCE_PAYROLL_ROUND_BILLED',
        entityType: 'season',
        entityId: 'season-1',
        metadata: { roundNumber: 1 },
        clubId: 'club-1',
      }),
    ).toBe(true);
    expect(
      doesFinanceAuditLogBelongToClub({
        action: 'FINANCE_PAYROLL_ROUND_BILLED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { clubId: 'club-2', roundNumber: 1 },
        clubId: 'club-1',
      }),
    ).toBe(false);
  });

  it('CMP-FMT-01 / FIN-SAL-01 (T02-01): calcula totalSeasonRounds via matchFormat/calculateLeagueTotalRounds sem teto 38 nem erro em ímpares ou 2 clubes', () => {
    const twoClubsSingle = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      targetDivision: {
        id: 'div-2',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        matchFormat: 'single',
      },
    });
    expect(twoClubsSingle.totalSeasonRounds).toBe(1);

    const oddFiveSingle = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      targetDivision: {
        id: 'div-5',
        divisionLevel: 1,
        clubsCount: 5,
        format: 'points',
        matchFormat: 'single',
      },
    });
    expect(oddFiveSingle.totalSeasonRounds).toBe(5);

    const oddFiveRoundTrip = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      targetDivision: {
        id: 'div-5rt',
        divisionLevel: 1,
        clubsCount: 5,
        format: 'points_knockout',
        matchFormat: 'round_trip',
      },
    });
    expect(oddFiveRoundTrip.totalSeasonRounds).toBe(10);

    // 32 clubes ida e volta = 62 rodadas (sem truncar em 38!)
    const max32RoundTrip = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      targetDivision: {
        id: 'div-32',
        divisionLevel: 1,
        clubsCount: 32,
        format: 'points',
        matchFormat: 'round_trip',
      },
    });
    expect(max32RoundTrip.totalSeasonRounds).toBe(62);

    // Quando totalRounds já vem computado no CompetitionSummaryDto, é respeitado diretamente
    const fromSummary = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      targetDivision: {
        id: 'div-explicit',
        divisionLevel: 1,
        clubsCount: 24,
        format: 'points',
        matchFormat: 'round_trip',
        totalRounds: 46,
      },
    });
    expect(fromSummary.totalSeasonRounds).toBe(46);
  });

  it('FIN-PRZ-01 (T02-02, T02-06): lookup estrito por UUID sem clonar Série A nem reativar copas e semifinalistas só com knockoutSlots >= 4', () => {
    const financesConfig = {
      positionPrizesEnabled: true,
      positionPrizesByDivision: {
        'div-a-uuid': [
          { id: 't1', positionFrom: 1, positionTo: 1, amount: 20_000_000 },
          { id: 't2', positionFrom: 2, positionTo: 20, amount: 5_000_000 },
        ],
      },
      cupPrizesEnabled: true,
      cupPrizesByCup: {
        'cup-disabled-uuid': {
          enabled: false,
          championAmount: 10_000_000,
          runnerUpAmount: 5_000_000,
          semifinalistAmount: 2_000_000,
        },
        'cup-final-only-uuid': {
          enabled: true,
          championAmount: 8_000_000,
          runnerUpAmount: 4_000_000,
          semifinalistAmount: 1_500_000,
        },
        'cup-with-semis-uuid': {
          enabled: true,
          championAmount: 12_000_000,
          runnerUpAmount: 6_000_000,
          semifinalistAmount: 2_500_000,
        },
      },
    };

    // Série B sem chave no mapa NÃO herda Série A (retorna [])
    const serieBPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig,
      targetDivision: {
        id: 'div-b-uuid',
        divisionLevel: 2,
        clubsCount: 12,
        format: 'points',
        matchFormat: 'round_trip',
      },
      cups: [
        {
          id: 'cup-disabled-uuid',
          name: 'Copa Desligada',
          acronym: 'CD',
          category: 'main',
          clubsCount: 16,
          format: 'knockout',
          knockoutSlots: 16,
        },
        {
          id: 'cup-missing-uuid',
          name: 'Copa Ausente do Mapa',
          acronym: 'CA',
          category: 'secondary',
          clubsCount: 8,
          format: 'knockout',
          knockoutSlots: 8,
        },
        {
          // 8 clubes na fase de grupos, mas só 2 avançam -> final direta sem semifinalistas
          id: 'cup-final-only-uuid',
          name: 'Copa Final Direta',
          acronym: 'CFD',
          category: 'main',
          clubsCount: 8,
          format: 'groups_knockout',
          groupsCount: 2,
          advancePerGroup: 1,
        },
        {
          id: 'cup-with-semis-uuid',
          name: 'Copa Principal',
          acronym: 'CP',
          category: 'main',
          clubsCount: 16,
          format: 'groups_knockout',
          knockoutSlots: 8,
        },
      ],
    });

    expect(serieBPolicy.divisionPositionPrizes).toEqual([]);

    const disabledCup = serieBPolicy.cupPrizes.find(
      (c) => c.cupId === 'cup-disabled-uuid',
    )!;
    expect(disabledCup.config.enabled).toBe(false);
    expect(disabledCup.config.championAmount).toBe(0n);

    // Copa ausente do mapa explícito não é reativada silenciosamente
    const missingCup = serieBPolicy.cupPrizes.find(
      (c) => c.cupId === 'cup-missing-uuid',
    )!;
    expect(missingCup.config.enabled).toBe(false);
    expect(missingCup.config.championAmount).toBe(0n);

    // Copa com knockoutSlots = 2 zera semifinalistAmount mesmo que JSON antigo trouxesse valor
    const finalOnlyCup = serieBPolicy.cupPrizes.find(
      (c) => c.cupId === 'cup-final-only-uuid',
    )!;
    expect(finalOnlyCup.hasSemifinals).toBe(false);
    expect(finalOnlyCup.config.semifinalistAmount).toBeNull();

    // Copa com knockoutSlots = 8 preserva semifinalistAmount
    const withSemisCup = serieBPolicy.cupPrizes.find(
      (c) => c.cupId === 'cup-with-semis-uuid',
    )!;
    expect(withSemisCup.hasSemifinals).toBe(true);
    expect(withSemisCup.config.semifinalistAmount).toBe(2_500_000n);

    // Série A com 10 clubes faz clamp de positionTo em clubsInDivision (10)
    const serieAPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig,
      targetDivision: {
        id: 'div-a-uuid',
        divisionLevel: 1,
        clubsCount: 10,
        format: 'points',
        matchFormat: 'round_trip',
      },
    });
    expect(serieAPolicy.divisionPositionPrizes).toEqual([
      { id: 't1', positionFrom: 1, positionTo: 1, amount: 20_000_000n },
      { id: 't2', positionFrom: 2, positionTo: 10, amount: 5_000_000n },
    ]);
  });

  it('FIN-CAP-01 / FIN-ROL-01 / FIN-SAL-01 / FED-MEM-07 (T03-08, A15-04): impõe teto salarial opcional null, pointsDeduction >= 1, per_closed_round, frozen_economy e accumulate', () => {
    const policy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        seasonRolloverMode: 'reset',
        salaryBillingCycle: 'season_upfront',
        unassignedClubBehavior: 'normal',
        salaryCapEnabled: false,
        salaryCapPointsDeduction: 0,
      },
      targetDivision: {
        id: 'div-1',
        divisionLevel: 1,
        clubsCount: 10,
        format: 'points',
        matchFormat: 'round_trip',
      },
    });

    expect(policy.seasonRolloverMode).toBe('accumulate');
    expect(policy.salaryBillingCycle).toBe('per_closed_round');
    expect(policy.unassignedClubBehavior).toBe('frozen_economy');
    expect(policy.salaryCapEnabled).toBe(false);
    expect(policy.salaryCapAmount).toBeNull();
    expect(policy.salaryCapPointsDeduction).toBe(3); // >= 1

    // Teto salarial marcado como true mas sem valor positivo válido normaliza para desativado (null)
    const capWithoutAmount = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        salaryCapEnabled: true,
        salaryCapAmount: 0,
      },
    });
    expect(capWithoutAmount.salaryCapEnabled).toBe(false);
    expect(capWithoutAmount.salaryCapAmount).toBeNull();

    // Limites mínimos canônicos de imposto de mercado (>= 1) e reembolso de dispensa (>= 5) + fallback legado *Pct
    const belowMinFallback = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPct: 0, // abaixo do mínimo canônico 1 -> fallback 5
        playerReleaseRefundMode: 'percentage',
        playerReleaseRefundPct: 4, // abaixo do mínimo canônico 5 -> fallback 50
      },
    });
    expect(belowMinFallback.marketPurchaseTaxPercent).toBe(5);
    expect(belowMinFallback.marketPurchaseTaxPct).toBe(5);
    expect(belowMinFallback.playerReleaseRefundPercent).toBe(50);
    expect(belowMinFallback.playerReleaseRefundPct).toBe(50);

    const exactMinBoundary = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPct: 1,
        playerReleaseRefundMode: 'percentage',
        playerReleaseRefundPct: 5,
      },
    });
    expect(exactMinBoundary.marketPurchaseTaxPercent).toBe(1);
    expect(exactMinBoundary.marketPurchaseTaxPct).toBe(1);
    expect(exactMinBoundary.playerReleaseRefundPercent).toBe(5);
    expect(exactMinBoundary.playerReleaseRefundPct).toBe(5);
  });

  it('MAT-WO-01 / FIN-PRZ-01 / FIN-ROL-01 / MKT-LOA-01 (T04-02, A15-05, A15-10, A15-17): parseia e resolve integralmente bônus/overrides, W.O. fine, loansEnabled, virada de temporada, percentuais canônicos e 6 prêmios individuais', () => {
    const policy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: 'R$',
      economyModel: 'Sem economia (texto legado)',
      financesConfig: {
        economyEnabled: true, // booleano explícito vence texto legado
        seasonInjection: 25_000_000,
        balanceCap: 200_000_000,
        divisionMovementAdjustmentEnabled: true,
        promotionBonus: 12_000_000,
        relegationPenalty: 4_000_000,
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPercent: 8,
        playerReleaseRefundMode: 'percentage',
        playerReleaseRefundPercent: 35,
        winBonusEnabled: true,
        winBonusAmount: 600_000,
        lossPenaltyEnabled: true,
        lossPenaltyAmount: 200_000,
        matchBonusAppliesTo: { leagues: true, cups: false },
        matchBonusOverridesByCompetition: {
          'cup-1': {
            mode: 'custom',
            winBonusEnabled: true,
            winBonusAmount: 1_500_000,
            drawBonusEnabled: false,
            drawBonusAmount: 0,
            goalScoredBonusEnabled: false,
            goalScoredBonusAmount: 0,
            cleanSheetBonusEnabled: false,
            cleanSheetBonusAmount: 0,
            lossPenaltyEnabled: false,
            lossPenaltyAmount: 0,
          },
          'league-2': {
            mode: 'disabled',
            winBonusEnabled: true,
            winBonusAmount: 999_999,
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
        topScorerPrizeEnabled: true,
        topScorerPrizeAmount: 4_000_000,
        topAssisterPrizeEnabled: true,
        topAssisterPrizeAmount: 2_000_000,
        mostMotmsPrizeEnabled: true,
        mostMotmsPrizeAmount: 1_500_000,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 3_000_000,
        individualPrizeOverridesByCompetition: {
          'cup-1': {
            mode: 'custom',
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 2_500_000,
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
        woFineAmount: 1_200_000,
        directProposalsEnabled: true,
        loansEnabled: false,
      },
    });

    expect(policy.economyEnabled).toBe(true);
    expect(policy.loansEnabled).toBe(false);
    expect(policy.seasonInjection).toBe(25_000_000n);
    expect(policy.balanceCap).toBe(200_000_000n);
    expect(policy.divisionMovementAdjustmentEnabled).toBe(true);
    expect(policy.promotionBonus).toBe(12_000_000n);
    expect(policy.relegationPenalty).toBe(4_000_000n);
    expect(policy.marketPurchaseTaxPercent).toBe(8);
    expect(policy.marketPurchaseTaxPct).toBe(8);
    expect(policy.playerReleaseRefundPercent).toBe(35);
    expect(policy.playerReleaseRefundPct).toBe(35);
    expect(policy.woFineEnabled).toBe(true);
    expect(policy.woFineAmount).toBe(1_200_000n);
    expect(policy.woFineLedgerCategory).toBe('fine');
    expect(policy.topAssisterPrizeEnabled).toBe(true);
    expect(policy.topAssisterPrizeAmount).toBe(2_000_000n);
    expect(policy.mostMotmsPrizeEnabled).toBe(true);
    expect(policy.mostMotmsPrizeAmount).toBe(1_500_000n);
    expect(policy.highestAvgRatingPrizeEnabled).toBe(true);
    expect(policy.highestAvgRatingPrizeAmount).toBe(3_000_000n);

    // Resolução de bônus por competição
    const league1Bonuses = resolveCompetitionMatchBonuses(
      policy,
      'league-1',
      'league',
    );
    expect(league1Bonuses.winBonusAmount).toBe(600_000n);
    expect(league1Bonuses.lossPenaltyAmount).toBe(200_000n);

    const league2Bonuses = resolveCompetitionMatchBonuses(
      policy,
      'league-2',
      'league',
    );
    expect(league2Bonuses.winBonusEnabled).toBe(false);
    expect(league2Bonuses.winBonusAmount).toBe(0n);

    const cup1Bonuses = resolveCompetitionMatchBonuses(policy, 'cup-1', 'cup');
    expect(cup1Bonuses.winBonusAmount).toBe(1_500_000n);

    const cup2Bonuses = resolveCompetitionMatchBonuses(policy, 'cup-2', 'cup');
    expect(cup2Bonuses.winBonusEnabled).toBe(false); // matchBonusAppliesTo.cups === false

    // Resolução de prêmios individuais: liga herda global, copa sem override nasce desativada, copa com custom usa custom
    const league1Ind = resolveCompetitionIndividualPrizes(
      policy,
      'league-1',
      'league',
    );
    expect(league1Ind.topScorerPrizeAmount).toBe(4_000_000n);
    expect(league1Ind.highestAvgRatingPrizeAmount).toBe(3_000_000n);

    const cup2Ind = resolveCompetitionIndividualPrizes(policy, 'cup-2', 'cup');
    expect(cup2Ind.topScorerPrizeEnabled).toBe(false);
    expect(cup2Ind.topScorerPrizeAmount).toBe(0n);

    const cup1Ind = resolveCompetitionIndividualPrizes(policy, 'cup-1', 'cup');
    expect(cup1Ind.topScorerPrizeEnabled).toBe(true);
    expect(cup1Ind.topScorerPrizeAmount).toBe(2_500_000n);
    expect(cup1Ind.topAssisterPrizeEnabled).toBe(false);

    // MKT-LOA-01: directProposalsEnabled = false força loansEnabled = false mesmo se loansEnabled vier true
    const noDirectProposalsPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {},
      operationsConfig: {
        directProposalsEnabled: false,
        loansEnabled: true,
      },
    });
    expect(noDirectProposalsPolicy.loansEnabled).toBe(false);
  });

  it('FIN-SAL-01 / FIN-VAL-01 (T03-02, A15-04, A15-05): folha cobra contrato vigente, projeta renovação separada, inclui cedidos na origem e respeita FIN-VAL-01 híbrido', () => {
    const policy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        salariesEnabled: true,
        salaryCapEnabled: true,
        salaryCapAmount: 300_000,
        loanSalaryPayer: 'origin_club',
        negativeBalanceMode: 'allow_up_to_limit',
        negativeBalanceLimit: 10_000_000,
        ovrReferenceValueEnabled: false,
      },
      targetDivision: {
        id: 'div-1',
        divisionLevel: 1,
        clubsCount: 8,
        format: 'points',
        matchFormat: 'round_trip',
      },
    });

    expect(policy.totalSeasonRounds).toBe(14);
    expect(computeMinimumAllowedAvailableBalance(policy)).toBe(-10_000_000n);
    expect(
      resolvePlayerReferenceValueByOverall(
        92,
        policy.ovrReferenceValueEnabled,
        policy.ovrReferenceValueTiers,
      ),
    ).toBeNull();

    const payroll = computeClubPayrollSummary({
      players: [
        {
          // Evoluiu de OVR 84 (90k) para OVR 87 (150k projetado)
          playerId: 'p-1',
          shirtNumber: 10,
          name: 'Zidane',
          registeredPosition: 'AM',
          overall: 87,
          age: 26,
          salary: 90_000n,
          acquiredPrice: null,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: false,
        },
        {
          playerId: 'p-2',
          shirtNumber: 9,
          name: 'Ronaldo',
          registeredPosition: 'CF',
          overall: 88,
          age: 29,
          salary: 0n, // fallback pela tabela -> 150_000n
          acquiredPrice: 20_000_000n,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: true,
        },
        {
          // Emprestado AO clube sob origin_club -> excluído da folha do receptor e do patrimônio do clube
          playerId: 'p-3',
          shirtNumber: 1,
          name: 'Emprestado Recebido',
          registeredPosition: 'GK',
          overall: 85,
          age: 24,
          salary: 150_000n,
          acquiredPrice: 30_000_000n,
          isOnLoan: true,
          loanFromClubId: 'club-origin',
          isPreAllocated: false,
        },
        {
          // Cedido PELO clube sob origin_club -> INCLUÍDO na folha da origem, mas fora do elenco ativo (totalPlayersCount)
          playerId: 'p-4',
          shirtNumber: 17,
          name: 'Cedido Origem',
          registeredPosition: 'WF',
          overall: 82,
          age: 21,
          salary: 90_000n,
          acquiredPrice: null,
          isOnLoan: true,
          isLoanedOutByClub: true,
          loanFromClubId: 'club-self',
          isPreAllocated: false,
        },
      ],
      policy,
      currentRoundNumber: 2,
      availableBalance: 2_000_000n,
    });

    // p-1 (90k) + p-2 (150k) + p-4 cedido (90k) = 330k; p-3 excluído (0)
    expect(payroll.totalRoundSalary).toBe(330_000n);
    expect(payroll.totalSeasonSalary).toBe(330_000n * 14n);
    expect(payroll.remainingSeasonSalary).toBe(330_000n * 12n);
    expect(payroll.isOverSalaryCap).toBe(true);
    expect(payroll.salaryCapAmount).toBe(300_000n);
    expect(payroll.salaryCapHeadroom).toBe(-30_000n);
    expect(payroll.payrollCoverageRounds).toBe(6);

    // Elenco ativo conta apenas p-1, p-2 e p-3 (exclui p-4 cedido por empréstimo)
    expect(payroll.totalPlayersCount).toBe(3);
    const fwdSector = payroll.sectorBreakdown.find(
      (s) => s.category === 'FWD',
    )!;
    expect(fwdSector.playersCount).toBe(1); // apenas p-2 (OVR 88), sem inflar com p-4 cedido (OVR 82)
    expect(fwdSector.averageOverall).toBe(88);
    expect(fwdSector.roundSalary).toBe(240_000n); // p-2 (150k) + p-4 cedido pago pela origem (90k)
    expect(
      payroll.sectorBreakdown.reduce((acc, s) => acc + s.roundSalary, 0n),
    ).toBe(payroll.totalRoundSalary);

    // Emprestado recebido (p-3) não infla patrimônio do clube receptor (evita dupla contagem)
    const borrowedRow = payroll.players.find((r) => r.playerId === 'p-3')!;
    expect(borrowedRow.marketValue).toBeNull();

    // T03-02: p-1 mantém contrato vigente (90k, OVR 80–84) e projeta próxima temporada (150k, OVR 85–89)
    const zidaneRow = payroll.players.find((r) => r.playerId === 'p-1')!;
    expect(zidaneRow.roundSalary).toBe(90_000n);
    expect(zidaneRow.contractTierLabel).toBe('OVR 80–84');
    expect(zidaneRow.tierLabel).toBe('OVR 80–84');
    expect(zidaneRow.projectedNextSeasonSalary).toBe(150_000n);
    expect(zidaneRow.projectedTierLabel).toBe('OVR 85–89');
    expect(zidaneRow.hasRenewalSalaryChange).toBe(true);
    expect(zidaneRow.marketValue).toBeNull(); // Tabela OVR desativada e acquiredPrice === null

    // A15-05 (FIN-VAL-01 híbrido): soma apenas custos reais de atletas próprios (p-2 = 20M, exclui p-3 emprestado)
    expect(payroll.marketValueBasis).toBe('acquisition_cost');
    expect(payroll.totalMarketValue).toBe(20_000_000n);

    // Quando todos têm acquiredPrice = 0/null e tabela OVR desligada -> totalMarketValue = null, basis = 'disabled'
    const freePayroll = computeClubPayrollSummary({
      players: [
        {
          playerId: 'p-free',
          shirtNumber: 7,
          name: 'Livre',
          registeredPosition: 'CM',
          overall: 78,
          age: 22,
          salary: 45_000n,
          acquiredPrice: 0n,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: false,
        },
      ],
      policy,
      currentRoundNumber: 0,
      availableBalance: 10_000_000n,
    });
    expect(freePayroll.players[0].marketValue).toBeNull();
    expect(freePayroll.totalMarketValue).toBeNull();
    expect(freePayroll.marketValueBasis).toBe('disabled');

    // Com tabela OVR ligada (1..99), resolve valor de referência até para OVR 35
    const ovrEnabledPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [
          {
            id: 'v1',
            minOverall: 80,
            maxOverall: 99,
            referenceValue: 12_000_000,
          },
          {
            id: 'v2',
            minOverall: 1,
            maxOverall: 79,
            referenceValue: 1_000_000,
          },
        ],
      },
    });
    const ovrPayroll = computeClubPayrollSummary({
      players: [
        {
          playerId: 'p-low',
          shirtNumber: 14,
          name: 'Jovem 35',
          registeredPosition: 'CB',
          overall: 35,
          age: 17,
          salary: 20_000n,
          acquiredPrice: null,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: false,
        },
      ],
      policy: ovrEnabledPolicy,
      currentRoundNumber: 0,
      availableBalance: 5_000_000n,
    });
    expect(ovrPayroll.marketValueBasis).toBe('ovr_reference');
    expect(ovrPayroll.players[0].marketValue).toBe(1_000_000n);
    expect(ovrPayroll.totalMarketValue).toBe(1_000_000n);

    // Tabela OVR marcada como enabled mas com array de faixas vazio cai para 'disabled' e totalMarketValue = null
    const emptyOvrPolicy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: [],
      },
    });
    const emptyOvrPayroll = computeClubPayrollSummary({
      players: [
        {
          playerId: 'p-1',
          shirtNumber: 8,
          name: 'Sem Faixa 1',
          registeredPosition: 'CM',
          overall: 80,
          age: 24,
          salary: 100_000n,
          acquiredPrice: null,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: false,
        },
        {
          playerId: 'p-2',
          shirtNumber: 9,
          name: 'Sem Faixa 2',
          registeredPosition: 'CF',
          overall: 82,
          age: 25,
          salary: 200_000n,
          acquiredPrice: null,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: false,
        },
      ],
      policy: emptyOvrPolicy,
      currentRoundNumber: 0,
      availableBalance: 5_000_000n,
    });
    expect(emptyOvrPayroll.marketValueBasis).toBe('disabled');
    expect(emptyOvrPayroll.totalMarketValue).toBeNull();
    // Arredondamento half_up em décimos de percentual: 200k/300k = 66.666... -> 66.7; 100k/300k = 33.333... -> 33.3
    expect(emptyOvrPayroll.players[0].payrollSharePercent).toBe(66.7);
    expect(emptyOvrPayroll.players[1].payrollSharePercent).toBe(33.3);
  });

  it('FIN-LED-05 (A15-14): computeLedgerChecksum usa SHA-256 canônico (16 hex chars) sensível a todos os campos imutáveis e independente da ordem de entrada', () => {
    const now = new Date('2026-12-14T10:00:00.000Z');
    const e1 = FinancialLedgerEntry.create({
      id: 'e-1',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 1,
      direction: 'credit',
      amount: 10_000_000n,
      category: 'opening_balance',
      description: 'Orçamento inicial',
      causeRef: 'opening:1',
      counterpartyLabel: 'Tesouraria',
      actorUserId: null,
      actorRole: 'system',
      idempotencyKey: 'open-1',
      requestPayloadHash: 'a'.repeat(64),
      createdAt: now,
    });
    const e2 = FinancialLedgerEntry.create({
      id: 'e-2',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 2,
      direction: 'debit',
      amount: 500_000n,
      category: 'fine',
      description: 'Multa W.O.',
      causeRef: 'wo:match-1',
      counterpartyLabel: 'Federação',
      actorUserId: 'u-1',
      actorRole: 'owner',
      idempotencyKey: 'fine-1',
      requestPayloadHash: 'b'.repeat(64),
      createdAt: now,
    });

    const checksumAsc = computeLedgerChecksum([e1, e2]);
    const checksumDesc = computeLedgerChecksum([e2, e1]);
    expect(checksumAsc).toMatch(/^LGCY-[0-9A-F]{16}$/);
    expect(checksumAsc).toBe(checksumDesc);

    // Confere aderência exata ao SHA-256 canônico
    const expectedDigest = createHash('sha256')
      .update(
        JSON.stringify([
          [
            1,
            'e-1',
            'season-1',
            'credit',
            '10000000',
            '0',
            'opening_balance',
            'Orçamento inicial',
            'opening:1',
            null,
          ],
          [
            2,
            'e-2',
            'season-1',
            'debit',
            '-500000',
            '0',
            'fine',
            'Multa W.O.',
            'wo:match-1',
            null,
          ],
        ]),
      )
      .digest('hex')
      .slice(0, 16)
      .toUpperCase();
    expect(checksumAsc).toBe(`LGCY-${expectedDigest}`);

    // Alteração em qualquer campo imutável (ex.: description, causeRef, seasonId) muda o checksum
    const e2ModifiedDesc = FinancialLedgerEntry.create({
      id: 'e-2',
      federationId: 'fed-1',
      clubId: 'club-1',
      seasonId: 'season-1',
      sequence: 2,
      direction: 'debit',
      amount: 500_000n,
      category: 'fine',
      description: 'Multa W.O. adulterada',
      causeRef: 'wo:match-1',
      counterpartyLabel: 'Federação',
      actorUserId: 'u-1',
      actorRole: 'owner',
      idempotencyKey: 'fine-1',
      requestPayloadHash: 'b'.repeat(64),
      createdAt: now,
    });
    expect(computeLedgerChecksum([e1, e2ModifiedDesc])).not.toBe(checksumAsc);
  });

  it('FIN-LED-04 & FIN-LED-05: produz hash canônico independente de ordem de chaves e detecta divergência na reconciliação', () => {
    const hashA = computeRequestPayloadHash({ b: 2n, a: { y: 1, x: 2 } });
    const hashB = computeRequestPayloadHash({ a: { x: 2, y: 1 }, b: 2n });
    const hashC = computeRequestPayloadHash({ a: { x: 3, y: 1 }, b: 2n });
    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashC);

    const now = new Date('2026-12-14T10:00:00.000Z');
    const account = new ClubFinancialAccount(
      {
        federationId: 'fed-1',
        clubId: 'club-1',
        accountingBalance: 90_000_000n,
        availableBalance: 80_000_000n,
        escrowReserved: 10_000_000n,
        lastSequence: 4,
        currentRoundNumber: 1,
        version: 4,
        createdAt: now,
        updatedAt: now,
      },
      'acc-1',
    );

    const consistent = computeReconciliationDiff(account, {
      availableBalance: 80_000_000n,
      escrowReserved: 10_000_000n,
      lastSequence: 4,
      entriesCount: 4,
    });
    expect(consistent.isConsistent).toBe(true);

    const diverged = computeReconciliationDiff(account, {
      availableBalance: 85_000_000n,
      escrowReserved: 10_000_000n,
      lastSequence: 5,
      entriesCount: 5,
    });
    expect(diverged.isConsistent).toBe(false);
    expect(diverged.availableBalanceDiff).toBe(-5_000_000n);
    expect(diverged.sequenceDiff).toBe(-1);
  });

  it('FIN-LED-08, FIN-ROL-01 & A15-07/13/14/17: computeClubPeriodAnalyticsFromEntries preserva carry-over e escrow histórico, separa lançamentos avulsos, não infla pares estornados e buildFinanceLedgerCsv gera UTF-8 BOM seguro', () => {
    const t2Analytics = computeClubPeriodAnalyticsFromEntries({
      carryOverAvailableBalance: 50_000_000n,
      carryOverEscrowReserved: 0n,
      entries: [
        {
          id: 't2-1',
          sequence: 5,
          seasonId: 'season-2',
          direction: 'debit',
          amount: 1_000_000n,
          signedAmount: -1_000_000n,
          escrowDelta: 0n,
          category: 'salary_payroll',
          description: 'Folha R1',
          causeRef: 'payroll:1',
          reversedEntryId: null,
          roundNumber: 1,
        },
        {
          // Lançamento errado + estorno na mesma temporada não inflam totalOperationalCredits/Debits (A15-07)
          id: 't2-err',
          sequence: 6,
          seasonId: 'season-2',
          direction: 'credit',
          amount: 2_000_000n,
          signedAmount: 2_000_000n,
          escrowDelta: 0n,
          category: 'admin_adjustment',
          description: 'Crédito indevido',
          causeRef: 'manual:1',
          reversedEntryId: null,
          roundNumber: null,
        },
        {
          id: 't2-rev',
          sequence: 7,
          seasonId: 'season-2',
          direction: 'debit',
          amount: 2_000_000n,
          signedAmount: -2_000_000n,
          escrowDelta: 0n,
          category: 'reversal',
          description: 'Estorno crédito indevido',
          causeRef: 'reversal:t2-err',
          reversedEntryId: 't2-err',
          roundNumber: null,
        },
        {
          // Ajuste avulso legítimo (roundNumber === null) após R1 gera ponto separado Pós-R01 (A15-13)
          id: 't2-bonus',
          sequence: 8,
          seasonId: 'season-2',
          direction: 'credit',
          amount: 500_000n,
          signedAmount: 500_000n,
          escrowDelta: 0n,
          category: 'match_bonus',
          description: 'Bônus avulso',
          causeRef: 'bonus:1',
          reversedEntryId: null,
          roundNumber: null,
        },
      ],
    });

    expect(t2Analytics.openingBalance).toBe(50_000_000n);
    expect(t2Analytics.totalOperationalCredits).toBe(500_000n);
    expect(t2Analytics.totalOperationalDebits).toBe(1_000_000n);
    expect(t2Analytics.netSeasonFlow).toBe(-500_000n);
    expect(t2Analytics.entriesCount).toBe(4);
    expect(t2Analytics.reversalsCount).toBe(1);
    expect(t2Analytics.categoryBreakdown).toEqual([
      expect.objectContaining({
        group: 'matches',
        credits: 500_000n,
        debits: 0n,
        entriesCount: 1,
      }),
      expect.objectContaining({
        group: 'salaries',
        credits: 0n,
        debits: 1_000_000n,
        entriesCount: 1,
      }),
    ]);
    // R01 não é inflada pelo bônus avulso; ponto avulso separado `Pós-R01`
    expect(t2Analytics.cashflowTimeline).toEqual([
      expect.objectContaining({
        roundNumber: 1,
        label: 'R01',
        isOffRound: false,
        debits: 1_000_000n,
        credits: 0n,
        accountingBalance: 49_000_000n,
        runningEscrow: 0n,
      }),
      expect.objectContaining({
        roundNumber: 1,
        label: 'Pós-R01',
        isOffRound: true,
        credits: 500_000n,
        debits: 0n,
        accountingBalance: 49_500_000n,
        runningEscrow: 0n,
      }),
    ]);

    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+CMD')).toBe('"\'+CMD"');
    expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(escapeCsvCell('@SUM')).toBe('"\'@SUM"');
    expect(escapeCsvCell(' =HYPERLINK("evil")')).toBe(
      '"\' =HYPERLINK(""evil"")"',
    );
    expect(escapeCsvCell('\n=1+1')).toBe('"\'\n=1+1"');
    expect(escapeCsvCell('   +CMD')).toBe('"\'   +CMD"');
    expect(escapeCsvCell('\t@SUM')).toBe('"\'\t@SUM"');
    expect(escapeCsvCell('\r-2+3')).toBe('"\'\r-2+3"');
    expect(escapeCsvCell('Texto "com aspas"')).toBe('"Texto ""com aspas"""');

    // FIN-AUT-01, PLT-TEN-02: visibilidade efetiva de autorização bloqueia bypass via temporada anterior pública
    expect(resolveEffectiveAuthBalanceVisibility('public', 'public')).toBe(
      'public',
    );
    expect(resolveEffectiveAuthBalanceVisibility('public', undefined)).toBe(
      'public',
    );
    expect(
      resolveEffectiveAuthBalanceVisibility('public', 'club_and_admins'),
    ).toBe('club_and_admins');
    expect(
      resolveEffectiveAuthBalanceVisibility('club_and_admins', 'public'),
    ).toBe('club_and_admins');
    expect(
      resolveEffectiveAuthBalanceVisibility(
        'club_and_admins',
        'club_and_admins',
      ),
    ).toBe('club_and_admins');

    const csv = buildFinanceLedgerCsv([
      {
        sequence: 1,
        createdAtIso: '2026-12-14T10:00:00.000Z',
        seasonId: 'season-1',
        roundNumber: 1,
        category: 'admin_adjustment',
        direction: 'credit',
        signedAmount: 1000n,
        escrowDelta: 0n,
        runningBalance: 1000n,
        description: '=HYPERLINK("evil")',
        counterpartyLabel: 'Admin',
        actorName: 'Alex',
        causeRef: 'ref:1',
        idempotencyKey: 'k-1',
        isReversed: false,
      },
    ]);
    expect(csv.startsWith('\uFEFFSequencia;')).toBe(true);
    expect(csv).toContain('"\'=HYPERLINK(""evil"")"');
    expect(csv).toContain('"Crédito"');
  });
});
