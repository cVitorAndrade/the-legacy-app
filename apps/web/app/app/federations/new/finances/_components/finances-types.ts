import {
  MAX_CLUBS_PER_LEAGUE,
  MAX_OVR,
  MIN_OVR,
  formatCompactCurrency,
  formatExactCurrency,
  hasCupSemifinals,
  type BalanceVisibility,
  type BudgetMode,
  type CanonicalSalaryBillingCycle,
  type CompetitionIndividualPrizeOverride,
  type CompetitionMatchBonusOverride,
  type CupCategory,
  type CupFormat,
  type CupPrizeConfig,
  type CupSemifinalsInput,
  type CurrencyPresetId,
  type DivisionPositionPrizeTier,
  type IndividualPrizeOverrideMode,
  type IndividualPrizeValues,
  type LeagueFormat,
  type LeagueMatchFormat,
  type LoanSalaryPayer,
  type MatchBonusOverrideMode,
  type MatchBonusValues,
  type NegativeBalanceMode,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type PlayerReleaseRefundMode,
  type PrizePayoutTiming,
  type SalaryCapExceedAction,
  type SeasonRolloverMode,
} from "@repo/contracts";

export type {
  BalanceVisibility,
  BudgetMode,
  CanonicalSalaryBillingCycle,
  CompetitionIndividualPrizeOverride,
  CompetitionMatchBonusOverride,
  CupPrizeConfig,
  CurrencyPresetId,
  DivisionPositionPrizeTier,
  IndividualPrizeOverrideMode,
  IndividualPrizeValues,
  LoanSalaryPayer,
  MatchBonusOverrideMode,
  MatchBonusValues,
  NegativeBalanceMode,
  OvrReferenceValueTier,
  OvrSalaryTier,
  PlayerReleaseRefundMode,
  PrizePayoutTiming,
  SalaryCapExceedAction,
  SeasonRolloverMode,
};

// Regra: FIN-SAL-01 (A08-05) — cobrança exclusivamente por rodada fechada da liga/divisão
export type SalaryBillingCycle = CanonicalSalaryBillingCycle;

export type MatchBonusCompetitions = {
  leagues: boolean;
  cups: boolean;
};

export type FinancesConfig = MatchBonusValues &
  IndividualPrizeValues & {
    // 1. Orçamento
    budgetMode: BudgetMode;
    singleBudget: number;
    divisionBudgets: Record<string, number>;
    clubBudgets: Record<string, number>;
    currencyPreset: CurrencyPresetId;
    currencySymbol: string;
    seasonRolloverMode: SeasonRolloverMode;
    seasonInjection: number | null;
    balanceCap: number | null;
    divisionMovementAdjustmentEnabled: boolean;
    promotionBonus: number;
    relegationPenalty: number;

    // 2. Gastos e saldo
    reserveBalanceOnBid: boolean;
    negativeBalanceMode: NegativeBalanceMode;
    negativeBalanceLimit: number;

    // 3. Salários (exclusivamente per_closed_round, faixa contínua 1..99)
    salariesEnabled: boolean;
    ovrSalaryTiers: OvrSalaryTier[];
    salaryBillingCycle: SalaryBillingCycle;
    loanSalaryPayer: LoanSalaryPayer;
    salaryCapEnabled: boolean;
    salaryCapAmount: number;
    salaryCapExceedAction: SalaryCapExceedAction;
    salaryCapFineAmount: number;
    salaryCapPointsDeduction: number;

    // 4. Bônus por partida (padrão global + sobrescrita opcional por competição)
    matchBonusAppliesTo: MatchBonusCompetitions;
    matchBonusOverridesByCompetition: Record<
      string,
      CompetitionMatchBonusOverride
    >;

    // 5. Premiações de fim de temporada (incl. 6 prêmios individuais + overrides por competição)
    positionPrizesEnabled: boolean;
    positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]>;
    cupPrizesEnabled: boolean;
    cupPrizesByCup: Record<string, CupPrizeConfig>;
    individualPrizeOverridesByCompetition: Record<
      string,
      CompetitionIndividualPrizeOverride
    >;
    prizePayoutTiming: PrizePayoutTiming;

    // 6. Controle (FED-MEM-07: clube sem técnico sempre com economia congelada)
    balanceVisibility: BalanceVisibility;
    manualAdminAdjustmentEnabled: boolean;

    // 7. Regras adicionais de economia (zero float: percentuais inteiros *Percent)
    marketPurchaseTaxEnabled: boolean;
    marketPurchaseTaxPercent: number;
    playerReleaseRefundMode: PlayerReleaseRefundMode;
    playerReleaseRefundPercent: number;
    ovrReferenceValueEnabled: boolean;
    ovrReferenceValueTiers: OvrReferenceValueTier[];
    fixedRoundRevenueEnabled: boolean;
    fixedRoundRevenueAmount: number;
    negativeBalanceRoundFineEnabled: boolean;
    negativeBalanceRoundFineAmount: number;
  };

export type WizardDivisionContext = {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  /** Lista explícita de clubes da divisão (CMP-DIV-01, T02-04). */
  clubIds?: string[];
  color: string;
  /** Total de rodadas do calendário da divisão (inclui folgas `bye` em ligas ímpares). */
  roundsCount: number;
  /** Partidas efetivas disputadas por cada clube (sem folgas `bye` — T02-05). */
  matchesPerClub?: number;
  promotionSlots?: number;
  relegationSlots?: number;
  leagueFormat?: LeagueFormat;
  knockoutQualifiers?: number;
};

export type WizardCupContext = CupSemifinalsInput & {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: CupFormat;
  /** Formato dos jogos da Fase 1 em copas de 2 fases (turno único vs ida e volta — T02-05). */
  groupStageMatchFormat?: LeagueMatchFormat;
};

export type WizardClubContext = {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl?: string;
  divisionId?: string;
  divisionName?: string;
  divisionLevel?: number;
  divisionColor?: string;
};

export type FinanceSectionId =
  | "step3-budget-mode"
  | "step3-currency"
  | "step3-rollover"
  | "step3-division-movement"
  | "step3-spending"
  | "step3-salaries"
  | "step3-ovr-table"
  | "step3-salary-cap"
  | "step3-match-bonuses"
  | "step3-match-bonus-overrides"
  | "step3-season-prizes"
  | "step3-position-prizes"
  | "step3-cup-prizes"
  | "step3-individual-prizes"
  | "step3-individual-prize-overrides"
  | "step3-control"
  | "step3-extra-economy"
  | "step3-market-tax"
  | "step3-release-refund"
  | "step3-ovr-reference-table"
  | "step3-fixed-round-revenue"
  | "step3-negative-round-fine";

// Regra: SQD-OVR-01, FIN-SAL-01 (Premissa #10, A08-02) — escala integral 1..99 sem piso 60
export const MIN_PES_OVERALL = MIN_OVR;
export const MAX_PES_OVERALL = MAX_OVR;
export const MAX_POSITION_PRIZE_RANK = MAX_CLUBS_PER_LEAGUE;
export const DEFAULT_PLATFORM_BUDGET = 100_000_000;

export const BUDGET_MODE_LABELS: Record<BudgetMode, string> = {
  platform_default: "Padrão da plataforma",
  single_value: "Valor único",
  by_division: "Por divisão",
  by_club: "Por clube",
};

export const CURRENCY_PRESETS: ReadonlyArray<{
  id: Exclude<CurrencyPresetId, "CUSTOM">;
  label: string;
  symbol: string;
  example: string;
}> = [
  { id: "EUR", label: "Euro (€)", symbol: "€", example: "€ 100.000.000" },
  { id: "BRL", label: "Real (R$)", symbol: "R$", example: "R$ 100.000.000" },
  { id: "USD", label: "Dólar ($)", symbol: "$", example: "$ 100.000.000" },
  { id: "GBP", label: "Libra (£)", symbol: "£", example: "£ 100.000.000" },
  {
    id: "LC",
    label: "Legacy Coins (LC)",
    symbol: "LC",
    example: "LC 100.000.000",
  },
];

// Regra: FIN-SAL-01 (A08-02) — cobertura contínua 1..99 sem buracos por padrão
export const DEFAULT_OVR_SALARY_TIERS: readonly OvrSalaryTier[] = [
  {
    id: "ovr-tier-1",
    minOverall: 90,
    maxOverall: 99,
    salaryPerRound: 250_000,
  },
  {
    id: "ovr-tier-2",
    minOverall: 85,
    maxOverall: 89,
    salaryPerRound: 150_000,
  },
  {
    id: "ovr-tier-3",
    minOverall: 80,
    maxOverall: 84,
    salaryPerRound: 90_000,
  },
  {
    id: "ovr-tier-4",
    minOverall: 75,
    maxOverall: 79,
    salaryPerRound: 45_000,
  },
  {
    id: "ovr-tier-5",
    minOverall: MIN_OVR,
    maxOverall: 74,
    salaryPerRound: 20_000,
  },
];

// Regra: FIN-VAL-01 (A08-02, A08-03) — cobertura contínua 1..99 sem buracos por padrão (opcional, default OFF)
export const DEFAULT_OVR_REFERENCE_VALUE_TIERS: readonly OvrReferenceValueTier[] =
  [
    {
      id: "ovr-ref-1",
      minOverall: 90,
      maxOverall: 99,
      referenceValue: 25_000_000,
    },
    {
      id: "ovr-ref-2",
      minOverall: 85,
      maxOverall: 89,
      referenceValue: 15_000_000,
    },
    {
      id: "ovr-ref-3",
      minOverall: 80,
      maxOverall: 84,
      referenceValue: 8_000_000,
    },
    {
      id: "ovr-ref-4",
      minOverall: 75,
      maxOverall: 79,
      referenceValue: 4_000_000,
    },
    {
      id: "ovr-ref-5",
      minOverall: MIN_OVR,
      maxOverall: 74,
      referenceValue: 1_500_000,
    },
  ];

export const DEFAULT_INDIVIDUAL_PRIZE_VALUES: IndividualPrizeValues = {
  topScorerPrizeEnabled: false,
  topScorerPrizeAmount: 3_000_000,
  bestGoalkeeperPrizeEnabled: false,
  bestGoalkeeperPrizeAmount: 2_500_000,
  fairPlayPrizeEnabled: false,
  fairPlayPrizeAmount: 2_000_000,
  topAssisterPrizeEnabled: false,
  topAssisterPrizeAmount: 2_500_000,
  mostMotmsPrizeEnabled: false,
  mostMotmsPrizeAmount: 2_000_000,
  highestAvgRatingPrizeEnabled: false,
  highestAvgRatingPrizeAmount: 2_000_000,
};

export function cloneDefaultOvrSalaryTiers(): OvrSalaryTier[] {
  return DEFAULT_OVR_SALARY_TIERS.map((tier) => ({ ...tier }));
}

export function cloneDefaultOvrReferenceValueTiers(): OvrReferenceValueTier[] {
  return DEFAULT_OVR_REFERENCE_VALUE_TIERS.map((tier) => ({ ...tier }));
}

export function extractMatchBonusValues(
  source: MatchBonusValues,
): MatchBonusValues {
  return {
    winBonusEnabled: source.winBonusEnabled,
    winBonusAmount: source.winBonusAmount,
    drawBonusEnabled: source.drawBonusEnabled,
    drawBonusAmount: source.drawBonusAmount,
    goalScoredBonusEnabled: source.goalScoredBonusEnabled,
    goalScoredBonusAmount: source.goalScoredBonusAmount,
    cleanSheetBonusEnabled: source.cleanSheetBonusEnabled,
    cleanSheetBonusAmount: source.cleanSheetBonusAmount,
    lossPenaltyEnabled: source.lossPenaltyEnabled,
    lossPenaltyAmount: source.lossPenaltyAmount,
  };
}

export function extractIndividualPrizeValues(
  source: IndividualPrizeValues,
): IndividualPrizeValues {
  return {
    topScorerPrizeEnabled: source.topScorerPrizeEnabled,
    topScorerPrizeAmount: source.topScorerPrizeAmount,
    bestGoalkeeperPrizeEnabled: source.bestGoalkeeperPrizeEnabled,
    bestGoalkeeperPrizeAmount: source.bestGoalkeeperPrizeAmount,
    fairPlayPrizeEnabled: source.fairPlayPrizeEnabled,
    fairPlayPrizeAmount: source.fairPlayPrizeAmount,
    topAssisterPrizeEnabled: source.topAssisterPrizeEnabled,
    topAssisterPrizeAmount: source.topAssisterPrizeAmount,
    mostMotmsPrizeEnabled: source.mostMotmsPrizeEnabled,
    mostMotmsPrizeAmount: source.mostMotmsPrizeAmount,
    highestAvgRatingPrizeEnabled: source.highestAvgRatingPrizeEnabled,
    highestAvgRatingPrizeAmount: source.highestAvgRatingPrizeAmount,
  };
}

/**
 * Regra: FIN-PRZ-01 (A08-07) — Ligas nascem herdando o padrão global de prêmios individuais;
 * Copas nascem desativadas para evitar distorções em torneios curtos (como Supercopa).
 */
export function getDefaultIndividualPrizeModeForKind(
  kind: "league" | "cup",
): IndividualPrizeOverrideMode {
  return kind === "league" ? "inherit" : "disabled";
}

export function createDefaultDivisionPositionPrizes(
  division: Pick<WizardDivisionContext, "id" | "divisionLevel" | "clubsCount">,
): DivisionPositionPrizeTier[] {
  // Regra: FIN-LED-03, ADR 0008 — escala inteira em BigInt (zero float) arredondada em degraus de 500k
  const scalePercent = BigInt(
    Math.max(35, 100 - (division.divisionLevel - 1) * 30),
  );
  const STEP = 500_000n;
  const scaleAmount = (base: number): number => {
    const scaled = (BigInt(base) * scalePercent + 50n) / 100n;
    const roundedSteps = (scaled + STEP / 2n) / STEP;
    const result = roundedSteps * STEP;
    return Number(result < STEP ? STEP : result);
  };

  const candidates: Array<{ from: number; to: number; base: number }> = [
    { from: 1, to: 1, base: 15_000_000 },
    { from: 2, to: 2, base: 10_000_000 },
    { from: 3, to: 4, base: 6_000_000 },
    { from: 5, to: 8, base: 3_000_000 },
  ];

  const rows: DivisionPositionPrizeTier[] = [];
  candidates.forEach((item, index) => {
    if (item.from > division.clubsCount) return;
    rows.push({
      id: `pos-prize-${division.id}-${index + 1}`,
      positionFrom: item.from,
      positionTo: Math.min(item.to, division.clubsCount),
      amount: scaleAmount(item.base),
    });
  });

  return rows;
}

/**
 * Regra: FIN-PRZ-01, T02-06, A06-12 — Semifinalistas só existem quando a chave eliminatória
 * efetiva da copa possuir `>= 4` clubes (`hasCupSemifinals`).
 */
export function createDefaultCupPrizeConfig(
  cup: Pick<WizardCupContext, "category"> & CupSemifinalsInput,
): CupPrizeConfig {
  const cupHasSemifinals = hasCupSemifinals(cup);

  switch (cup.category) {
    case "main":
      return {
        enabled: true,
        championAmount: 12_000_000,
        runnerUpAmount: 6_000_000,
        semifinalistAmount: cupHasSemifinals ? 2_500_000 : null,
      };
    case "supercup":
      return {
        enabled: true,
        championAmount: 5_000_000,
        runnerUpAmount: 2_000_000,
        semifinalistAmount: null,
      };
    case "secondary":
      return {
        enabled: true,
        championAmount: 8_000_000,
        runnerUpAmount: 4_000_000,
        semifinalistAmount: null,
      };
    case "special":
      return {
        enabled: true,
        championAmount: 6_000_000,
        runnerUpAmount: null,
        semifinalistAmount: null,
      };
  }
}

export function getDefaultDivisionBudget(divisionLevel: number): number {
  return Math.max(40_000_000, 120_000_000 - (divisionLevel - 1) * 30_000_000);
}

export function createInitialFinancesConfig(
  divisions: readonly WizardDivisionContext[],
  clubs: readonly WizardClubContext[],
  cups: readonly WizardCupContext[] = [],
): FinancesConfig {
  const sortedDivisions = [...divisions].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  const divisionBudgets: Record<string, number> = {};
  const positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]> =
    {};

  for (const division of sortedDivisions) {
    divisionBudgets[division.id] = getDefaultDivisionBudget(
      division.divisionLevel,
    );
    positionPrizesByDivision[division.id] =
      createDefaultDivisionPositionPrizes(division);
  }

  const cupPrizesByCup: Record<string, CupPrizeConfig> = {};
  for (const cup of cups) {
    cupPrizesByCup[cup.id] = createDefaultCupPrizeConfig(cup);
  }

  const clubBudgets: Record<string, number> = {};
  for (const club of clubs) {
    clubBudgets[club.id] = DEFAULT_PLATFORM_BUDGET;
  }

  return {
    // 1. Orçamento
    budgetMode: "platform_default",
    singleBudget: DEFAULT_PLATFORM_BUDGET,
    divisionBudgets,
    clubBudgets,
    currencyPreset: "EUR",
    currencySymbol: "€",
    seasonRolloverMode: "accumulate",
    seasonInjection: null,
    balanceCap: null,
    divisionMovementAdjustmentEnabled: false,
    promotionBonus: 15_000_000,
    relegationPenalty: 10_000_000,

    // 2. Gastos e saldo
    reserveBalanceOnBid: true,
    negativeBalanceMode: "block",
    negativeBalanceLimit: 15_000_000,

    // 3. Salários
    salariesEnabled: true,
    ovrSalaryTiers: cloneDefaultOvrSalaryTiers(),
    salaryBillingCycle: "per_closed_round",
    loanSalaryPayer: "receiving_club",
    salaryCapEnabled: false,
    salaryCapAmount: 2_500_000,
    salaryCapExceedAction: "block_signings",
    salaryCapFineAmount: 5_000_000,
    salaryCapPointsDeduction: 3,

    // 4. Bônus por partida
    winBonusEnabled: true,
    winBonusAmount: 500_000,
    drawBonusEnabled: true,
    drawBonusAmount: 200_000,
    goalScoredBonusEnabled: false,
    goalScoredBonusAmount: 100_000,
    cleanSheetBonusEnabled: false,
    cleanSheetBonusAmount: 250_000,
    lossPenaltyEnabled: false,
    lossPenaltyAmount: 150_000,
    matchBonusAppliesTo: {
      leagues: true,
      cups: true,
    },
    matchBonusOverridesByCompetition: {},

    // 5. Premiações de fim de temporada
    positionPrizesEnabled: true,
    positionPrizesByDivision,
    cupPrizesEnabled: true,
    cupPrizesByCup,
    ...DEFAULT_INDIVIDUAL_PRIZE_VALUES,
    individualPrizeOverridesByCompetition: {},
    prizePayoutTiming: "on_competition_end",

    // 6. Controle
    balanceVisibility: "public",
    manualAdminAdjustmentEnabled: true,

    // 7. Regras adicionais de economia
    marketPurchaseTaxEnabled: false,
    marketPurchaseTaxPercent: 5,
    playerReleaseRefundMode: "none",
    playerReleaseRefundPercent: 50,
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: cloneDefaultOvrReferenceValueTiers(),
    fixedRoundRevenueEnabled: false,
    fixedRoundRevenueAmount: 500_000,
    negativeBalanceRoundFineEnabled: false,
    negativeBalanceRoundFineAmount: 1_000_000,
  };
}

export function formatCurrencyAmount(amount: number, symbol: string): string {
  return formatExactCurrency(amount, symbol);
}

export function formatCompactCurrencyAmount(
  amount: number,
  symbol: string,
): string {
  return formatCompactCurrency(amount, symbol);
}
