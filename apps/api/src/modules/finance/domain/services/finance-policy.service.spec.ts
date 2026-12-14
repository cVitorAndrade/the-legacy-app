import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { ClubFinancialAccount } from '../entities/club-financial-account.entity';
import {
  DEFAULT_OVR_SALARY_TIERS,
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
  computeClubPayrollSummary,
  computeMinimumAllowedAvailableBalance,
  computeReconciliationDiff,
  computeRequestPayloadHash,
  doesFinanceAuditLogBelongToClub,
  isTreasuryWriterRole,
  parseFederationFinancePolicy,
  resolveSalaryPerRoundByOverall,
} from './finance-policy.service';

describe('Finance Policy Domain Service (FIN-SAL-01, FIN-AUT-01, FIN-LED-04, FIN-LED-05)', () => {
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
  ])(
    'FIN-SAL-01: resolveSalaryPerRoundByOverall(%i) retorna %s',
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

  it('PLT-TEN-02: controla visibilidade de saldo/extrato conforme balanceVisibility e papel', () => {
    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'public',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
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

    expect(
      canViewerSeeClubFinance({
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.COMMISSIONER,
        viewerClubId: null,
        targetClubId: 'club-2',
      }),
    ).toBe(true);
  });

  it('FIN-SAL-01: calcula folha salarial em bigint respeitando loanSalaryPayer, salaryCap e cobertura de rodadas', () => {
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
      },
      targetDivision: {
        id: 'div-1',
        divisionLevel: 1,
        clubsCount: 8,
        format: 'round_trip',
      },
    });

    expect(policy.totalSeasonRounds).toBe(14);
    expect(computeMinimumAllowedAvailableBalance(policy)).toBe(-10_000_000n);

    const payroll = computeClubPayrollSummary({
      players: [
        {
          playerId: 'p-1',
          shirtNumber: 10,
          name: 'Zidane',
          registeredPosition: 'AM',
          overall: 92,
          age: 33,
          salary: 250_000n,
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
          salary: 0n, // fallback pela tabela OvrSalaryTier -> 150_000n
          acquiredPrice: 20_000_000n,
          isOnLoan: false,
          loanFromClubId: null,
          isPreAllocated: true,
        },
        {
          playerId: 'p-3',
          shirtNumber: 1,
          name: 'Emprestado',
          registeredPosition: 'GK',
          overall: 85,
          age: 24,
          salary: 150_000n,
          acquiredPrice: null,
          isOnLoan: true,
          loanFromClubId: 'club-origin',
          isPreAllocated: false,
        },
      ],
      policy,
      currentRoundNumber: 2,
      availableBalance: 2_000_000n,
    });

    // p-3 excluído porque loanSalaryPayer='origin_club'
    expect(payroll.totalRoundSalary).toBe(400_000n);
    expect(payroll.totalSeasonSalary).toBe(400_000n * 14n);
    expect(payroll.remainingSeasonSalary).toBe(400_000n * 12n);
    expect(payroll.isOverSalaryCap).toBe(true);
    expect(payroll.salaryCapHeadroom).toBe(-100_000n);
    expect(payroll.payrollCoverageRounds).toBe(5);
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

  it('FIN-ROL-01: parseFederationFinancePolicy impõe sempre saldo contínuo/acumulativo mesmo se configuração legada informar reset', () => {
    const policy = parseFederationFinancePolicy({
      federationId: 'fed-1',
      currencySymbol: '€',
      economyModel: 'Ledger + Salários',
      financesConfig: {
        seasonRolloverMode: 'reset',
      },
    });
    expect(policy.seasonRolloverMode).toBe('accumulate');
  });

  it('PLT-TEN-02: canViewerSeeFinanceAuditLog e doesFinanceAuditLogBelongToClub impedem vazamento de logs financeiros rivais em club_and_admins', () => {
    // Log de ajuste manual do rival club-2 oculto para MEMBER do club-1
    expect(
      canViewerSeeFinanceAuditLog({
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-2',
        metadata: { clubName: 'Milan', summary: 'Crédito de € 10M em Milan' },
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
      }),
    ).toBe(false);

    // Log de ajuste do próprio club-1 visível para MEMBER do club-1
    expect(
      canViewerSeeFinanceAuditLog({
        action: 'FINANCE_ADMIN_ADJUSTMENT_POSTED',
        entityType: 'club_financial_account',
        entityId: 'club-1',
        metadata: { clubName: 'Juventus' },
        balanceVisibility: 'club_and_admins',
        viewerRole: FederationMemberRole.MEMBER,
        viewerClubId: 'club-1',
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

    // Cobrança em lote da temporada (entityType='season') é visível; cobrança individual de club-2 não pertence a club-1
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
});
