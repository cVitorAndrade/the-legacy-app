import {
  DEFAULT_SHARED_OVR_SALARY_TIERS,
  parseSharedLoanSalaryPayer,
  parseSharedOvrReferenceValueEnabled,
  parseSharedOvrReferenceValueTiers,
  parseSharedOvrSalaryTiers,
  resolveContractSalaryAndRenewalProjection,
  resolveSharedPlayerMarketValue,
  resolveSharedPlayerPayrollEvaluation,
  resolveSharedReferenceValueByOverall,
  resolveSharedSalaryPerRoundByOverall,
} from './pes6-salary.policy';

describe('pes6-salary.policy (FIN-SAL-01, FIN-VAL-01, SQD-OVR-01)', () => {
  it('FIN-SAL-01: parseia faixas customizadas na escala 1..99 e aplica faixas padrão quando ausente/inválido', () => {
    expect(parseSharedOvrSalaryTiers(null)).toEqual(
      DEFAULT_SHARED_OVR_SALARY_TIERS,
    );
    expect(parseSharedOvrSalaryTiers({ ovrSalaryTiers: [] })).toEqual(
      DEFAULT_SHARED_OVR_SALARY_TIERS,
    );

    const custom = parseSharedOvrSalaryTiers({
      ovrSalaryTiers: [
        {
          id: 'custom-1',
          minOverall: 85,
          maxOverall: 99,
          salaryPerRound: '300000',
        },
        {
          id: 'custom-2',
          minOverall: 1,
          maxOverall: 84,
          salaryPerRound: 15_000,
        },
      ],
    });
    expect(custom).toEqual([
      {
        id: 'custom-1',
        minOverall: 85,
        maxOverall: 99,
        salaryPerRound: 300_000n,
      },
      {
        id: 'custom-2',
        minOverall: 1,
        maxOverall: 84,
        salaryPerRound: 15_000n,
      },
    ]);
  });

  it('FIN-SAL-01 / SQD-OVR-01: resolve salário por rodada na escala completa 1..99 sem piso fixo 40/60', () => {
    expect(
      resolveSharedSalaryPerRoundByOverall(90, DEFAULT_SHARED_OVR_SALARY_TIERS)
        .salaryPerRound,
    ).toBe(250_000n);
    expect(
      resolveSharedSalaryPerRoundByOverall(89, DEFAULT_SHARED_OVR_SALARY_TIERS)
        .salaryPerRound,
    ).toBe(150_000n);
    expect(
      resolveSharedSalaryPerRoundByOverall(80, DEFAULT_SHARED_OVR_SALARY_TIERS)
        .salaryPerRound,
    ).toBe(90_000n);
    expect(
      resolveSharedSalaryPerRoundByOverall(55, DEFAULT_SHARED_OVR_SALARY_TIERS),
    ).toEqual({
      salaryPerRound: 20_000n,
      tierLabel: 'OVR 1–74',
    });
    expect(
      resolveSharedSalaryPerRoundByOverall(1, DEFAULT_SHARED_OVR_SALARY_TIERS),
    ).toEqual({
      salaryPerRound: 20_000n,
      tierLabel: 'OVR 1–74',
    });
    expect(resolveSharedSalaryPerRoundByOverall(75, []).salaryPerRound).toBe(
      20_000n,
    );
  });

  it('FIN-SAL-01 (T03-02): separa contrato vigente na temporada da projeção de renovação quando o OVR evolui ou declina', () => {
    // Mesmo patamar -> sem divergência de renovação
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 87,
        currentContractSalary: 150_000n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 150_000n,
      contractTierLabel: 'OVR 85–89',
      projectedNextSeasonSalary: 150_000n,
      projectedTierLabel: 'OVR 85–89',
      hasRenewalSalaryChange: false,
    });

    // Evolução no CT: assinou em OVR 84 (90k), subiu para OVR 86 (150k projetado)
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 86,
        currentContractSalary: 90_000n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 90_000n,
      contractTierLabel: 'OVR 80–84',
      projectedNextSeasonSalary: 150_000n,
      projectedTierLabel: 'OVR 85–89',
      hasRenewalSalaryChange: true,
    });

    // Declínio por idade: assinou em OVR 91 (250k), caiu para OVR 88 (150k projetado)
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 88,
        currentContractSalary: 250_000n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 250_000n,
      contractTierLabel: 'OVR 90–99',
      projectedNextSeasonSalary: 150_000n,
      projectedTierLabel: 'OVR 85–89',
      hasRenewalSalaryChange: true,
    });

    // Salário customizado fora das faixas atuais -> rótulo genérico coerente
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 86,
        currentContractSalary: 111_000n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 111_000n,
      contractTierLabel: 'Contrato vigente',
      projectedNextSeasonSalary: 150_000n,
      projectedTierLabel: 'OVR 85–89',
      hasRenewalSalaryChange: true,
    });

    // Legado com salary = 0n ou null (quando não há faixa 0) -> fallback pela tabela atual sem falso alerta
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 77,
        currentContractSalary: 0n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 45_000n,
      contractTierLabel: 'OVR 75–79',
      projectedNextSeasonSalary: 45_000n,
      projectedTierLabel: 'OVR 75–79',
      hasRenewalSalaryChange: false,
    });

    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 77,
        currentContractSalary: null,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 45_000n,
      contractTierLabel: 'OVR 75–79',
      projectedNextSeasonSalary: 45_000n,
      projectedTierLabel: 'OVR 75–79',
      hasRenewalSalaryChange: false,
    });

    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 77,
        currentContractSalary: -100n,
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toEqual({
      contractSalaryPerRound: 45_000n,
      contractTierLabel: 'OVR 75–79',
      projectedNextSeasonSalary: 45_000n,
      projectedTierLabel: 'OVR 75–79',
      hasRenewalSalaryChange: false,
    });

    // Faixa legítima de base/gratuita com salaryPerRound = 0n preserva 0n no contrato vigente ao evoluir de OVR
    const tiersWithZeroYouth = [
      { id: 'paid', minOverall: 75, maxOverall: 99, salaryPerRound: 90_000n },
      { id: 'youth', minOverall: 1, maxOverall: 74, salaryPerRound: 0n },
    ];
    expect(
      resolveContractSalaryAndRenewalProjection({
        overall: 82,
        currentContractSalary: 0n,
        tiers: tiersWithZeroYouth,
      }),
    ).toEqual({
      contractSalaryPerRound: 0n,
      contractTierLabel: 'OVR 1–74',
      projectedNextSeasonSalary: 90_000n,
      projectedTierLabel: 'OVR 75–99',
      hasRenewalSalaryChange: true,
    });
  });

  it('FIN-VAL-01 / SQD-OVR-01: parseia e resolve ovrReferenceValueTiers na escala 1..99 sem tabela hardcoded quando desativada', () => {
    expect(parseSharedOvrReferenceValueTiers(null)).toEqual([]);
    expect(
      parseSharedOvrReferenceValueTiers({ ovrReferenceValueTiers: [] }),
    ).toEqual([]);

    const tiers = parseSharedOvrReferenceValueTiers({
      ovrReferenceValueTiers: [
        {
          id: 'r1',
          minOverall: 85,
          maxOverall: 99,
          referenceValue: 18_000_000,
        },
        { id: 'r2', minOverall: 1, maxOverall: 84, referenceValue: '3000000' },
        { id: 'bad-zero', minOverall: 1, maxOverall: 99, referenceValue: 0 },
        {
          id: 'bad-range',
          minOverall: 80,
          maxOverall: 70,
          referenceValue: 5_000_000,
        },
      ],
    });
    expect(tiers).toEqual([
      { id: 'r1', minOverall: 85, maxOverall: 99, referenceValue: 18_000_000n },
      { id: 'r2', minOverall: 1, maxOverall: 84, referenceValue: 3_000_000n },
    ]);

    // Desativada -> sempre null (sem fallback hardcoded)
    expect(resolveSharedReferenceValueByOverall(92, false, tiers)).toBeNull();
    expect(resolveSharedReferenceValueByOverall(92, true, [])).toBeNull();

    // Ativa -> resolve inclusive OVR 1..59
    expect(resolveSharedReferenceValueByOverall(99, true, tiers)).toBe(
      18_000_000n,
    );
    expect(resolveSharedReferenceValueByOverall(85, true, tiers)).toBe(
      18_000_000n,
    );
    expect(resolveSharedReferenceValueByOverall(84, true, tiers)).toBe(
      3_000_000n,
    );
    expect(resolveSharedReferenceValueByOverall(1, true, tiers)).toBe(
      3_000_000n,
    );
  });

  it('FIN-SAL-01 (T03-01): unifica folha por jogador entre /squad e /finances para receiving_club e origin_club', () => {
    expect(parseSharedLoanSalaryPayer(null)).toBe('receiving_club');
    expect(parseSharedLoanSalaryPayer({ loanSalaryPayer: 'origin_club' })).toBe(
      'origin_club',
    );
    expect(parseSharedLoanSalaryPayer({ loanSalaryPayer: 'invalid' })).toBe(
      'receiving_club',
    );

    // Salários desativados -> tudo zerado
    expect(
      resolveSharedPlayerPayrollEvaluation({
        overall: 86,
        currentContractSalary: 150_000n,
        isOnLoan: false,
        isLoanedOutByClub: false,
        salariesEnabled: false,
        loanSalaryPayer: 'receiving_club',
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toMatchObject({
      contractSalaryPerRound: 0n,
      roundSalary: 0n,
      isExcludedByLoanPayer: false,
    });

    // Atleta próprio -> paga salário contratual integral
    expect(
      resolveSharedPlayerPayrollEvaluation({
        overall: 86,
        currentContractSalary: 150_000n,
        isOnLoan: false,
        isLoanedOutByClub: false,
        salariesEnabled: true,
        loanSalaryPayer: 'origin_club',
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toMatchObject({
      contractSalaryPerRound: 150_000n,
      roundSalary: 150_000n,
      isExcludedByLoanPayer: false,
    });

    // Atleta recebido por empréstimo com origin_club -> 0n na folha do receptor, mantendo contractSalaryPerRound
    expect(
      resolveSharedPlayerPayrollEvaluation({
        overall: 86,
        currentContractSalary: 150_000n,
        isOnLoan: true,
        isLoanedOutByClub: false,
        salariesEnabled: true,
        loanSalaryPayer: 'origin_club',
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toMatchObject({
      contractSalaryPerRound: 150_000n,
      roundSalary: 0n,
      isExcludedByLoanPayer: true,
    });

    // Atleta cedido por empréstimo (origin_club) -> entra integralmente na folha do clube de origem
    expect(
      resolveSharedPlayerPayrollEvaluation({
        overall: 86,
        currentContractSalary: 150_000n,
        isOnLoan: true,
        isLoanedOutByClub: true,
        salariesEnabled: true,
        loanSalaryPayer: 'origin_club',
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toMatchObject({
      contractSalaryPerRound: 150_000n,
      roundSalary: 150_000n,
      isExcludedByLoanPayer: false,
    });

    // Atleta cedido quando receiving_club paga -> 0n na origem
    expect(
      resolveSharedPlayerPayrollEvaluation({
        overall: 86,
        currentContractSalary: 150_000n,
        isOnLoan: true,
        isLoanedOutByClub: true,
        salariesEnabled: true,
        loanSalaryPayer: 'receiving_club',
        tiers: DEFAULT_SHARED_OVR_SALARY_TIERS,
      }),
    ).toMatchObject({
      roundSalary: 0n,
      isExcludedByLoanPayer: true,
    });
  });

  it('FIN-VAL-01 (A16-03): resolveSharedPlayerMarketValue segue precedência estrita acquiredPrice > ovr_table > null', () => {
    expect(parseSharedOvrReferenceValueEnabled(null)).toBe(false);
    expect(
      parseSharedOvrReferenceValueEnabled({ ovrReferenceValueEnabled: true }),
    ).toBe(true);

    const tiers = [
      { id: 't1', minOverall: 80, maxOverall: 99, referenceValue: 12_000_000n },
    ];

    // 1. Custo de aquisição positivo prevalece
    expect(
      resolveSharedPlayerMarketValue({
        overall: 85,
        acquiredPrice: 5_000_000n,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: tiers,
      }),
    ).toBe(5_000_000n);

    // 2. Sem acquiredPrice + tabela OVR ativa -> usa tabela OVR
    expect(
      resolveSharedPlayerMarketValue({
        overall: 85,
        acquiredPrice: 0n,
        ovrReferenceValueEnabled: true,
        ovrReferenceValueTiers: tiers,
      }),
    ).toBe(12_000_000n);

    // 3. Tabela OVR desativada + acquiredPrice = 0 -> null (sem tabela hardcoded)
    expect(
      resolveSharedPlayerMarketValue({
        overall: 85,
        acquiredPrice: 0n,
        ovrReferenceValueEnabled: false,
        ovrReferenceValueTiers: tiers,
      }),
    ).toBeNull();
  });
});
