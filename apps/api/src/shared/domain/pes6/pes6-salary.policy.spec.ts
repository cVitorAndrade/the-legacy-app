import {
  DEFAULT_SHARED_OVR_SALARY_TIERS,
  parseSharedOvrSalaryTiers,
  resolveSharedSalaryPerRoundByOverall,
} from './pes6-salary.policy';

describe('pes6-salary.policy (FIN-SAL-01)', () => {
  it('FIN-SAL-01: parseia faixas customizadas e aplica faixas padrão quando ausente/inválido', () => {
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
      resolveSharedSalaryPerRoundByOverall(15, DEFAULT_SHARED_OVR_SALARY_TIERS)
        .salaryPerRound,
    ).toBe(20_000n);
    expect(resolveSharedSalaryPerRoundByOverall(75, []).salaryPerRound).toBe(
      20_000n,
    );
  });
});
