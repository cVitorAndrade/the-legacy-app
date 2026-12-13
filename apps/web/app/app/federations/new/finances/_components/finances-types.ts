import type {
  CupCategory,
  CupFormat,
} from "../../competitions/_components/types";

export type BudgetMode =
  | "platform_default"
  | "single_value"
  | "by_division"
  | "by_club";

export type CurrencyPresetId = "EUR" | "BRL" | "USD" | "GBP" | "LC" | "CUSTOM";

// Regra: FIN-ROL-01 (ADR 0006) — saldo entre temporadas é sempre contínuo/acumulativo.
export type SeasonRolloverMode = "accumulate";

export type NegativeBalanceMode = "block" | "allow_up_to_limit";

export type SalaryBillingCycle = "per_closed_round" | "season_upfront";

export type LoanSalaryPayer = "receiving_club" | "origin_club";

export type SalaryCapExceedAction =
  | "block_signings"
  | "fine"
  | "points_deduction";

export type PrizePayoutTiming = "on_competition_end" | "on_season_close";

export type BalanceVisibility = "public" | "club_and_admins";

export type UnassignedClubBehavior = "frozen_economy" | "normal";

export type PlayerReleaseRefundMode = "none" | "percentage";

export type DynamicMarketVolatility = "conservative" | "moderate" | "aggressive";

export type MatchBonusOverrideMode = "inherit" | "custom" | "disabled";

export type MatchBonusValues = {
  winBonusEnabled: boolean;
  winBonusAmount: number;
  drawBonusEnabled: boolean;
  drawBonusAmount: number;
  goalScoredBonusEnabled: boolean;
  goalScoredBonusAmount: number;
  cleanSheetBonusEnabled: boolean;
  cleanSheetBonusAmount: number;
  lossPenaltyEnabled: boolean;
  lossPenaltyAmount: number;
};

export type CompetitionMatchBonusOverride = MatchBonusValues & {
  mode: MatchBonusOverrideMode;
};

export type CupPrizeConfig = {
  enabled: boolean;
  championAmount: number;
  runnerUpAmount: number | null;
  semifinalistAmount: number | null;
};

export type OvrSalaryTier = {
  id: string;
  minOverall: number;
  maxOverall: number;
  salaryPerRound: number;
};

export type DivisionPositionPrizeTier = {
  id: string;
  positionFrom: number;
  positionTo: number;
  amount: number;
};

export type OvrReferenceValueTier = {
  id: string;
  minOverall: number;
  maxOverall: number;
  referenceValue: number;
};

export type MatchBonusCompetitions = {
  leagues: boolean;
  cups: boolean;
};

export type FinancesConfig = MatchBonusValues & {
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

  // 3. Salários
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

  // 5. Premiações de fim de temporada
  positionPrizesEnabled: boolean;
  positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]>;
  cupPrizesEnabled: boolean;
  cupPrizesByCup: Record<string, CupPrizeConfig>;
  topScorerPrizeEnabled: boolean;
  topScorerPrizeAmount: number;
  bestGoalkeeperPrizeEnabled: boolean;
  bestGoalkeeperPrizeAmount: number;
  fairPlayPrizeEnabled: boolean;
  fairPlayPrizeAmount: number;
  prizePayoutTiming: PrizePayoutTiming;

  // 6. Controle
  balanceVisibility: BalanceVisibility;
  manualAdminAdjustmentEnabled: boolean;
  unassignedClubBehavior: UnassignedClubBehavior;

  // 7. Regras adicionais de economia
  marketPurchaseTaxEnabled: boolean;
  marketPurchaseTaxPct: number;
  playerReleaseRefundMode: PlayerReleaseRefundMode;
  playerReleaseRefundPct: number;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: OvrReferenceValueTier[];
  fixedRoundRevenueEnabled: boolean;
  fixedRoundRevenueAmount: number;
  negativeBalanceRoundFineEnabled: boolean;
  negativeBalanceRoundFineAmount: number;
  dynamicMarketValueEnabled: boolean;
  dynamicMarketVolatility: DynamicMarketVolatility;
};

export type WizardDivisionContext = {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  clubsCount: number;
  color: string;
  roundsCount: number;
};

export type WizardCupContext = {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  color: string;
  totalSlots: number;
  cupFormat: CupFormat;
};

export type WizardClubContext = {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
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
  | "step3-control"
  | "step3-extra-economy"
  | "step3-ovr-reference-table";

export const MIN_PES_OVERALL = 60;
export const MAX_PES_OVERALL = 99;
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
    minOverall: 60,
    maxOverall: 74,
    salaryPerRound: 20_000,
  },
];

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
      minOverall: 60,
      maxOverall: 74,
      referenceValue: 1_500_000,
    },
  ];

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

export function createDefaultDivisionPositionPrizes(
  division: Pick<WizardDivisionContext, "id" | "divisionLevel" | "clubsCount">,
): DivisionPositionPrizeTier[] {
  const scale = Math.max(0.35, 1 - (division.divisionLevel - 1) * 0.3);
  const scaleAmount = (base: number) =>
    Math.round((base * scale) / 500_000) * 500_000;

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

export function createDefaultCupPrizeConfig(
  cup: Pick<WizardCupContext, "category" | "totalSlots">,
): CupPrizeConfig {
  switch (cup.category) {
    case "main":
      return {
        enabled: true,
        championAmount: 12_000_000,
        runnerUpAmount: 6_000_000,
        semifinalistAmount: cup.totalSlots >= 4 ? 2_500_000 : null,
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
  divisions: WizardDivisionContext[],
  clubs: WizardClubContext[],
  cups: WizardCupContext[] = [],
): FinancesConfig {
  const divisionBudgets: Record<string, number> = {};
  const positionPrizesByDivision: Record<string, DivisionPositionPrizeTier[]> =
    {};

  for (const division of divisions) {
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
    topScorerPrizeEnabled: false,
    topScorerPrizeAmount: 3_000_000,
    bestGoalkeeperPrizeEnabled: false,
    bestGoalkeeperPrizeAmount: 2_500_000,
    fairPlayPrizeEnabled: false,
    fairPlayPrizeAmount: 2_000_000,
    prizePayoutTiming: "on_competition_end",

    // 6. Controle
    balanceVisibility: "public",
    manualAdminAdjustmentEnabled: true,
    unassignedClubBehavior: "frozen_economy",

    // 7. Regras adicionais de economia
    marketPurchaseTaxEnabled: false,
    marketPurchaseTaxPct: 5,
    playerReleaseRefundMode: "none",
    playerReleaseRefundPct: 50,
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: cloneDefaultOvrReferenceValueTiers(),
    fixedRoundRevenueEnabled: false,
    fixedRoundRevenueAmount: 500_000,
    negativeBalanceRoundFineEnabled: false,
    negativeBalanceRoundFineAmount: 1_000_000,
    dynamicMarketValueEnabled: false,
    dynamicMarketVolatility: "moderate",
  };
}

const PT_BR_INTEGER_FORMATTER = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

export function formatCurrencyAmount(amount: number, symbol: string): string {
  const cleanSymbol = symbol.trim() || "€";
  const rounded = Math.trunc(amount);
  const absFormatted = PT_BR_INTEGER_FORMATTER.format(Math.abs(rounded));
  if (rounded < 0) {
    return `-${cleanSymbol} ${absFormatted}`;
  }
  return `${cleanSymbol} ${absFormatted}`;
}

export function formatCompactCurrencyAmount(
  amount: number,
  symbol: string,
): string {
  const cleanSymbol = symbol.trim() || "€";
  const rounded = Math.trunc(amount);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? "-" : "";

  if (abs >= 1_000_000_000) {
    const billions = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${cleanSymbol} ${billions}B`;
  }
  if (abs >= 1_000_000) {
    const millions = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${cleanSymbol} ${millions}M`;
  }
  if (abs >= 1_000) {
    const thousands = (abs / 1_000).toFixed(0);
    return `${sign}${cleanSymbol} ${thousands}K`;
  }
  return `${sign}${cleanSymbol} ${PT_BR_INTEGER_FORMATTER.format(abs)}`;
}
