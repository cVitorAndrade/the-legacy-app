import {
  MAX_MONETARY_ENTRY_AMOUNT_NUMBER,
  MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
  MIN_OPENING_AUCTION_ANTI_SNIPING_SEC,
  MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
  formatCompactCurrency,
  type BudgetMode,
  type OvrReferenceValueTier,
} from "@repo/contracts";
import type { PositionCategory } from "../../../../../../types/players";
import { DEFAULT_PLATFORM_BUDGET } from "../../finances/_components/finances-types";
import {
  checkInitialDraftSetupFeasibility,
  checkOpeningAuctionFinancialFeasibility,
  validateOverallRulesStructure,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
  type OpeningAuctionPricingPolicy,
} from "../../../_shared/draft-feasibility-solver";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  MAX_DRAFT_SEED_LENGTH,
  MAX_OPENING_BID_OVR_PERCENT,
  MAX_OVR_SPREAD_TENTHS,
  MAX_PICK_TIMER_SECONDS,
  MAX_POST_DEPLOY_REROLLS,
  MAX_SQUAD_PLAYERS,
  MIN_DRAFT_CLUBS,
  MIN_OPENING_BID_OVR_PERCENT,
  MIN_OVR_SPREAD_TENTHS,
  MIN_PICK_TIMER_SECONDS,
  MIN_SQUAD_PLAYERS,
  RECOMMENDED_DRAFT_SURPLUS,
  formatOvrAverage,
  formatOvrSpread,
  resolveDraftPositionCategory,
  type DraftConfig,
  type DraftPositionCounts,
  type DraftQuickFixAction,
  type DraftSectionId,
  type DraftSetupContext,
  type DraftSimulationResult,
  type OpeningBidMode,
} from "./draft-types";

export type DraftChecklistSeverity = "error" | "warning" | "info" | "success";

export type DraftStepQuickFixAction =
  | DraftQuickFixAction
  | "switch_opening_bid_to_fixed"
  | "fix_post_deploy_rerolls_min";

export interface DraftChecklistAction {
  key: string;
  label: string;
  targetSection?: DraftSectionId;
  quickFix?: DraftStepQuickFixAction;
  href?: string;
}

export interface DraftChecklistItem {
  id: string;
  code: string;
  severity: DraftChecklistSeverity;
  messageKey: string;
  params: Record<string, string | number>;
  path?: string;
  title: string;
  description: string;
  actions?: DraftChecklistAction[];
}

export interface DraftFinancesValidationContext {
  budgetMode: BudgetMode;
  singleBudget: number;
  divisionBudgets: Record<string, number>;
  clubBudgets: Record<string, number>;
  ovrReferenceValueEnabled: boolean;
  ovrReferenceValueTiers: readonly OvrReferenceValueTier[];
  currencySymbol: string;
}

export interface DraftValidationInput {
  config: DraftConfig;
  setup: DraftSetupContext;
  simulation: DraftSimulationResult | null;
  isDrawLocked: boolean;
  finances?: DraftFinancesValidationContext;
}

export interface DraftValidationSummary {
  isValid: boolean;
  errorCount: number;
  warningCount: number;
  totalPlayersPerClub: number;
  requiredPlayersTotal: number;
  surplusPlayersCount: number;
  isPreDeployAutoDraw: boolean;
  isInteractiveMode: boolean;
  items: DraftChecklistItem[];
}

const POSITION_FIELDS: ReadonlyArray<{
  category: PositionCategory;
  field: keyof DraftPositionCounts;
  label: string;
  shortLabel: string;
}> = [
  { category: "GK", field: "goalkeepers", label: "goleiros", shortLabel: "GK" },
  { category: "DEF", field: "defenders", label: "defensores", shortLabel: "DEF" },
  {
    category: "MID",
    field: "midfielders",
    label: "meio-campistas",
    shortLabel: "MID",
  },
  { category: "FWD", field: "forwards", label: "atacantes", shortLabel: "FWD" },
];

export function resolveEffectiveOpeningBidMode(
  config: Pick<DraftConfig, "openingBidMode" | "openingBidByOvrReference">,
): OpeningBidMode {
  if (
    config.openingBidMode === "fixed" ||
    config.openingBidMode === "ovr_reference_pct"
  ) {
    return config.openingBidMode;
  }
  return config.openingBidByOvrReference ? "ovr_reference_pct" : "fixed";
}

function resolveClubInitialBudgetForDraft(params: {
  clubId: string;
  divisionId?: string;
  finances: DraftFinancesValidationContext;
}): number {
  const { clubId, divisionId, finances } = params;
  switch (finances.budgetMode) {
    case "platform_default":
      return DEFAULT_PLATFORM_BUDGET;
    case "single_value":
      return finances.singleBudget;
    case "by_division":
      if (divisionId && typeof finances.divisionBudgets[divisionId] === "number") {
        return finances.divisionBudgets[divisionId]!;
      }
      return 0;
    case "by_club":
      if (typeof finances.clubBudgets[clubId] === "number") {
        return finances.clubBudgets[clubId]!;
      }
      return 0;
  }
}

/**
 * Avalia TODAS as regras de configuração, integridade da base, viabilidade 2D,
 * viabilidade financeira do Leilão de Abertura (`DRF-FIN-01`) e simulação do Passo 05,
 * devolvendo todas as violações e avisos de forma determinística (nunca para na primeira).
 */
export function validateDraftConfig({
  config,
  setup,
  simulation,
  finances,
}: DraftValidationInput): DraftValidationSummary {
  const items: DraftChecklistItem[] = [];

  // Deduplicação e detecção de duplicatas na entrada
  const clubIdsSeen = new Set<string>();
  const uniqueClubs: DraftSetupContext["selectedClubs"] = [];
  let duplicateClubsCount = 0;
  for (const club of setup.selectedClubs) {
    if (clubIdsSeen.has(club.id)) {
      duplicateClubsCount += 1;
    } else {
      clubIdsSeen.add(club.id);
      uniqueClubs.push(club);
    }
  }

  const playerIdsSeen = new Set<string>();
  const uniquePlayers: DraftSetupContext["selectedPlayers"] = [];
  let duplicatePlayersInPool = 0;
  let invalidPositionPlayers = 0;
  for (const player of setup.selectedPlayers) {
    if (playerIdsSeen.has(player.id)) {
      duplicatePlayersInPool += 1;
      continue;
    }
    playerIdsSeen.add(player.id);
    uniquePlayers.push(player);
    if (resolveDraftPositionCategory(player.position) === null) {
      invalidPositionPlayers += 1;
    }
  }

  const clubsCount = clubIdsSeen.size;
  const totalPlayersPerClub =
    setup.positionCounts.goalkeepers +
    setup.positionCounts.defenders +
    setup.positionCounts.midfielders +
    setup.positionCounts.forwards;
  const requiredPlayersTotal = clubsCount * totalPlayersPerClub;
  const surplusPlayersCount = Math.max(
    0,
    uniquePlayers.length - requiredPlayersTotal,
  );

  const isInteractiveMode = config.draftMode !== "balanced_auto";
  const isPreDeployAutoDraw =
    config.draftMode === "balanced_auto" &&
    config.executionTiming === "pre_deploy";

  // 1. Integridade estrutural da base do Passo 01
  if (duplicateClubsCount > 0) {
    items.push({
      id: "draft-duplicate-clubs",
      code: "DRAFT_DUPLICATE_CLUBS",
      severity: "error",
      messageKey: "draft.validation.duplicate_clubs",
      params: { count: duplicateClubsCount },
      path: "setup.selectedClubs",
      title: "Clubes duplicados na seleção",
      description: `Foram detectados ${duplicateClubsCount} clube(s) repetido(s) na base do Passo 01.`,
    });
  }

  if (duplicatePlayersInPool > 0) {
    items.push({
      id: "draft-duplicate-players",
      code: "DRAFT_DUPLICATE_PLAYERS",
      severity: "error",
      messageKey: "draft.validation.duplicate_players",
      params: { count: duplicatePlayersInPool },
      path: "setup.selectedPlayers",
      title: "Atletas duplicados na pool",
      description: `Foram detectados ${duplicatePlayersInPool} atleta(s) com ID repetido na pool do Passo 01.`,
    });
  }

  if (invalidPositionPlayers > 0) {
    items.push({
      id: "draft-invalid-player-positions",
      code: "DRAFT_INVALID_PLAYER_POSITION",
      severity: "error",
      messageKey: "draft.validation.invalid_player_position",
      params: { count: invalidPositionPlayers },
      path: "setup.selectedPlayers",
      title: "Atletas com posição inválida no OPT",
      description: `${invalidPositionPlayers} atleta(s) da pool possuem posição não reconhecida pelo PES 6.`,
    });
  }

  if (clubsCount < MIN_DRAFT_CLUBS) {
    items.push({
      id: "draft-clubs-min",
      code: "DRAFT_MIN_CLUBS",
      severity: "error",
      messageKey: "draft.validation.min_clubs",
      params: { minClubs: MIN_DRAFT_CLUBS, current: clubsCount },
      path: "setup.selectedClubs",
      title: "Clubes insuficientes no Passo 01",
      description: `Selecione pelo menos ${MIN_DRAFT_CLUBS} clubes no Passo 01 para executar ou configurar o sorteio.`,
    });
  }

  const hasInvalidPosCount = POSITION_FIELDS.some(
    (entry) => setup.positionCounts[entry.field] < 1,
  );
  if (
    hasInvalidPosCount ||
    totalPlayersPerClub < MIN_SQUAD_PLAYERS ||
    totalPlayersPerClub > MAX_SQUAD_PLAYERS
  ) {
    items.push({
      id: "draft-squad-size-invalid",
      code: "DRAFT_SQUAD_SIZE_INVALID",
      severity: "error",
      messageKey: "draft.validation.squad_size_invalid",
      params: {
        total: totalPlayersPerClub,
        min: MIN_SQUAD_PLAYERS,
        max: MAX_SQUAD_PLAYERS,
      },
      path: "setup.positionCounts",
      title: "Estrutura de elenco fora do limite",
      description: `O elenco por clube deve ter entre ${MIN_SQUAD_PLAYERS} e ${MAX_SQUAD_PLAYERS} atletas, com ao menos 1 atleta por setor.`,
    });
  }

  if (clubsCount >= MIN_DRAFT_CLUBS && uniquePlayers.length < requiredPlayersTotal) {
    const missing = requiredPlayersTotal - uniquePlayers.length;
    items.push({
      id: "draft-pool-shortage",
      code: "DRAFT_POOL_SHORTAGE",
      severity: "error",
      messageKey: "draft.validation.pool_shortage",
      params: {
        missing,
        available: uniquePlayers.length,
        required: requiredPlayersTotal,
        clubsCount,
        perClub: totalPlayersPerClub,
      },
      path: "setup.selectedPlayers",
      title: `Pool insuficiente (-${missing} atletas)`,
      description: `São necessários ${requiredPlayersTotal} atletas (${totalPlayersPerClub} por clube para ${clubsCount} clubes), mas a base do Passo 01 possui ${uniquePlayers.length}.`,
    });
  }

  // Regra: DRF-QUO-01 — checagem posicional individualizada (uma violação por categoria faltante)
  const poolByCategory: Record<PositionCategory, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };
  for (const player of uniquePlayers) {
    const category = resolveDraftPositionCategory(player.position);
    if (category) {
      poolByCategory[category] += 1;
    }
  }

  if (clubsCount >= MIN_DRAFT_CLUBS) {
    for (const item of POSITION_FIELDS) {
      const required = setup.positionCounts[item.field] * clubsCount;
      const available = poolByCategory[item.category];
      if (available < required) {
        const missing = required - available;
        items.push({
          id: `draft-position-shortage-${item.category}`,
          code: "DRAFT_POSITION_SHORTAGE",
          severity: "error",
          messageKey: "draft.validation.position_shortage",
          params: {
            category: item.category,
            missing,
            available,
            required,
          },
          path: `setup.positionCounts.${item.field}`,
          title: `Faltam ${missing} ${item.label} na base`,
          description: `A pool do Passo 01 tem ${available} de ${required} ${item.label} necessários (${setup.positionCounts[item.field]} por clube para ${clubsCount} clubes).`,
        });
      }
    }
  }

  // 2. Validação completa das faixas de Overall (independente do modo ou execução)
  let totalOverallRuleSlots = 0;
  for (const rule of setup.overallRules) {
    totalOverallRuleSlots += Math.max(0, rule.quantity);

    if (rule.range.min > rule.range.max || rule.quantity <= 0) {
      items.push({
        id: `draft-ovr-rule-invalid-${rule.id}`,
        code: "DRAFT_OVERALL_RULE_INVALID",
        severity: "error",
        messageKey: "draft.validation.overall_rule_invalid",
        params: {
          ruleId: rule.id,
          min: rule.range.min,
          max: rule.range.max,
          quantity: rule.quantity,
        },
        path: `setup.overallRules.${rule.id}`,
        title: `Regra de Overall inválida (${rule.range.min}–${rule.range.max})`,
        description:
          "Verifique o intervalo mínimo/máximo e garanta quantidade positiva por clube no Passo 01.",
      });
      continue;
    }

    if (clubsCount >= MIN_DRAFT_CLUBS) {
      const required = rule.quantity * clubsCount;
      const available = uniquePlayers.filter(
        (player) =>
          player.overall >= rule.range.min && player.overall <= rule.range.max,
      ).length;
      if (available < required) {
        const missing = required - available;
        items.push({
          id: `draft-ovr-shortage-${rule.id}`,
          code: "DRAFT_OVERALL_SHORTAGE",
          severity: "error",
          messageKey: "draft.validation.overall_shortage",
          params: {
            ruleId: rule.id,
            min: rule.range.min,
            max: rule.range.max,
            missing,
            available,
            required,
          },
          path: `setup.overallRules.${rule.id}`,
          title: `Faltam ${missing} atletas na faixa OVR ${rule.range.min}–${rule.range.max}`,
          description: `A pool possui ${available} de ${required} atletas exigidos nessa faixa (${rule.quantity} por clube para ${clubsCount} clubes).`,
        });
      }
    }
  }

  if (totalOverallRuleSlots > totalPlayersPerClub) {
    items.push({
      id: "draft-ovr-slots-overflow",
      code: "DRAFT_OVERALL_SLOTS_OVERFLOW",
      severity: "error",
      messageKey: "draft.validation.overall_slots_overflow",
      params: {
        ruleSlots: totalOverallRuleSlots,
        squadSize: totalPlayersPerClub,
      },
      path: "setup.overallRules",
      title: "Soma das faixas de OVR excede o elenco",
      description: `As faixas somam ${totalOverallRuleSlots} vagas por clube, acima do elenco de ${totalPlayersPerClub} atletas definido no Passo 01.`,
    });
  }

  // Regra: DRF-OVR-01, T01-08 (A04-07) — faixas sobrepostas e IDs duplicados são erros bloqueantes
  const rulesStructure = validateOverallRulesStructure(setup.overallRules);
  for (const err of rulesStructure.errors) {
    if (err.code === "DUPLICATE_OVERALL_RULE_ID") {
      items.push({
        id: `draft-ovr-dup-id-${err.ruleId}`,
        code: "DRAFT_OVERALL_RULE_INVALID",
        severity: "error",
        messageKey: "draft.validation.overall_rule_duplicate_id",
        params: { ruleId: err.ruleId },
        path: `setup.overallRules.${err.ruleId}`,
        title: `ID duplicado nas faixas de Overall (${err.ruleId})`,
        description:
          "Cada faixa de Overall precisa ter um identificador único para avaliação determinística do draft.",
      });
    } else if (err.code === "OVERLAPPING_OVERALL_RULES") {
      items.push({
        id: `draft-ovr-overlap-${err.ruleId}-${err.conflictingRuleId ?? ""}`,
        code: "DRAFT_OVERALL_OVERLAP",
        severity: "error",
        messageKey: "draft.validation.overall_overlap",
        params: {
          minA: err.min ?? 0,
          maxA: err.max ?? 0,
          ruleId: err.ruleId,
          conflictingRuleId: err.conflictingRuleId ?? "",
        },
        path: "setup.overallRules",
        title: `Sobreposição bloqueante nas faixas de Overall (${err.min ?? "?"}–${err.max ?? "?"})`,
        description:
          "As faixas de Overall devem ser estritamente disjuntas entre si para preservar a contagem da pool e a validação financeira do Leilão de Abertura.",
      });
    }
  }

  // 3. Validação completa de pré-alocações
  const preAllocPlayerSeen = new Set<string>();
  const clubPrePosCounts = new Map<string, Record<PositionCategory, number>>();
  const playerById = new Map(uniquePlayers.map((p) => [p.id, p]));

  for (const alloc of setup.preAllocatedPlayers) {
    if (!clubIdsSeen.has(alloc.allocatedClubId)) {
      items.push({
        id: `draft-prealloc-orphan-${alloc.id}`,
        code: "DRAFT_PREALLOC_INACTIVE_CLUB",
        severity: "error",
        messageKey: "draft.validation.prealloc_inactive_club",
        params: { playerName: alloc.name, clubName: alloc.allocatedAt },
        path: `setup.preAllocatedPlayers.${alloc.id}`,
        title: `Pré-alocação em clube inativo (${alloc.name})`,
        description: `${alloc.name} está vinculado a ${alloc.allocatedAt}, que não faz parte dos clubes selecionados no Passo 01.`,
      });
      continue;
    }

    if (preAllocPlayerSeen.has(alloc.playerId)) {
      items.push({
        id: `draft-prealloc-duplicate-${alloc.id}`,
        code: "DRAFT_PREALLOC_DUPLICATE_PLAYER",
        severity: "error",
        messageKey: "draft.validation.prealloc_duplicate_player",
        params: { playerName: alloc.name, playerId: alloc.playerId },
        path: `setup.preAllocatedPlayers.${alloc.id}`,
        title: `Pré-alocação duplicada (${alloc.name})`,
        description: `O atleta ${alloc.name} foi pré-alocado mais de uma vez no Passo 01.`,
      });
      continue;
    }
    preAllocPlayerSeen.add(alloc.playerId);

    const poolPlayer = playerById.get(alloc.playerId);
    if (!poolPlayer) {
      items.push({
        id: `draft-prealloc-outside-pool-${alloc.id}`,
        code: "DRAFT_PREALLOC_OUTSIDE_POOL",
        severity: "error",
        messageKey: "draft.validation.prealloc_outside_pool",
        params: { playerName: alloc.name, clubName: alloc.allocatedAt },
        path: `setup.preAllocatedPlayers.${alloc.id}`,
        title: `Pré-alocado fora da pool (${alloc.name})`,
        description: `${alloc.name} foi pré-alocado em ${alloc.allocatedAt}, mas não está selecionado na pool ativa do Passo 01.`,
      });
      continue;
    }

    const cat = resolveDraftPositionCategory(poolPlayer.position);
    if (cat) {
      const counts = clubPrePosCounts.get(alloc.allocatedClubId) ?? {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      counts[cat] += 1;
      clubPrePosCounts.set(alloc.allocatedClubId, counts);
    }
  }

  for (const [clubId, counts] of clubPrePosCounts.entries()) {
    const clubName =
      setup.selectedClubs.find((c) => c.id === clubId)?.name ?? clubId;
    for (const posMeta of POSITION_FIELDS) {
      const limit = setup.positionCounts[posMeta.field];
      if (counts[posMeta.category] > limit) {
        items.push({
          id: `draft-prealloc-quota-${clubId}-${posMeta.category}`,
          code: "DRAFT_PREALLOC_QUOTA_EXCEEDED",
          severity: "error",
          messageKey: "draft.validation.prealloc_quota_exceeded",
          params: {
            clubName,
            category: posMeta.category,
            count: counts[posMeta.category],
            limit,
          },
          path: "setup.preAllocatedPlayers",
          title: `Pré-alocações excedem ${posMeta.shortLabel} em ${clubName}`,
          description: `${clubName} possui ${counts[posMeta.category]} pré-alocado(s) em ${posMeta.shortLabel}, acima do limite de ${limit} por clube.`,
        });
      }
    }
  }

  // 3B. Validação conjunta Posição × Faixas de OVR (T01-08: alinhada ao Passo 01 sem rodar sobre dados corrompidos)
  const blockingMarginalCodes = new Set([
    "DRAFT_DUPLICATE_CLUBS",
    "DRAFT_DUPLICATE_PLAYERS",
    "DRAFT_INVALID_PLAYER_POSITION",
    "DRAFT_MIN_CLUBS",
    "DRAFT_SQUAD_SIZE_INVALID",
    "DRAFT_POOL_SHORTAGE",
    "DRAFT_POSITION_SHORTAGE",
    "DRAFT_OVERALL_RULE_INVALID",
    "DRAFT_OVERALL_OVERLAP",
    "DRAFT_OVERALL_SHORTAGE",
    "DRAFT_OVERALL_SLOTS_OVERFLOW",
    "DRAFT_PREALLOC_INACTIVE_CLUB",
    "DRAFT_PREALLOC_DUPLICATE_PLAYER",
    "DRAFT_PREALLOC_OUTSIDE_POOL",
    "DRAFT_PREALLOC_QUOTA_EXCEEDED",
  ]);
  const hasMarginalPrerequisiteErrors = items.some(
    (item) =>
      item.severity === "error" && blockingMarginalCodes.has(item.code),
  );

  // Prepara pool disponível e demandas restantes para solver 2D e DRF-FIN-01
  const buildRemainingPoolAndDemands = () => {
    const preOvrByClub = new Map<string, number[]>();
    const validPreIds = new Set<string>();
    for (const alloc of setup.preAllocatedPlayers) {
      if (!clubIdsSeen.has(alloc.allocatedClubId)) continue;
      if (validPreIds.has(alloc.playerId)) continue;
      const poolPlayer = playerById.get(alloc.playerId);
      if (!poolPlayer) continue;
      if (resolveDraftPositionCategory(poolPlayer.position) === null) continue;
      validPreIds.add(poolPlayer.id);
      const list = preOvrByClub.get(alloc.allocatedClubId) ?? [];
      list.push(poolPlayer.overall);
      preOvrByClub.set(alloc.allocatedClubId, list);
    }

    const availablePool: FeasibilityPlayerInput[] = [];
    for (const player of uniquePlayers) {
      if (validPreIds.has(player.id)) continue;
      const cat = resolveDraftPositionCategory(player.position);
      if (!cat) continue;
      availablePool.push({
        id: player.id,
        category: cat,
        overall: player.overall,
      });
    }

    const clubDemands: FeasibilityClubDemand[] = uniqueClubs.map((club) => {
      const prePos = clubPrePosCounts.get(club.id) ?? {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      const preOvrs = preOvrByClub.get(club.id) ?? [];
      const remPos: Record<PositionCategory, number> = {
        GK: Math.max(0, setup.positionCounts.goalkeepers - prePos.GK),
        DEF: Math.max(0, setup.positionCounts.defenders - prePos.DEF),
        MID: Math.max(0, setup.positionCounts.midfielders - prePos.MID),
        FWD: Math.max(0, setup.positionCounts.forwards - prePos.FWD),
      };
      const remRules: Record<string, number> = {};
      for (const rule of setup.overallRules) {
        const already = preOvrs.filter(
          (ovr) => ovr >= rule.range.min && ovr <= rule.range.max,
        ).length;
        remRules[rule.id] = Math.max(0, rule.quantity - already);
      }
      return {
        clubId: club.id,
        remainingPositions: remPos,
        remainingOverallRules: remRules,
        remainingSlots: remPos.GK + remPos.DEF + remPos.MID + remPos.FWD,
      };
    });

    return { availablePool, clubDemands };
  };

  let cachedFeasibilityInputs: ReturnType<
    typeof buildRemainingPoolAndDemands
  > | null = null;
  let jointPosOvrFailed = false;

  // Regra: DRF-VIA-02 — viabilidade conjunta inicial Posição × Faixa de OVR
  if (
    !hasMarginalPrerequisiteErrors &&
    clubsCount >= MIN_DRAFT_CLUBS &&
    setup.overallRules.length > 0
  ) {
    cachedFeasibilityInputs = buildRemainingPoolAndDemands();
    const jointFeasibility = checkInitialDraftSetupFeasibility({
      availablePool: cachedFeasibilityInputs.availablePool,
      clubs: cachedFeasibilityInputs.clubDemands,
      overallRules: setup.overallRules,
    });

    if (!jointFeasibility.feasible) {
      jointPosOvrFailed = true;
      const rule = jointFeasibility.blockingRule;
      items.push({
        id: "draft-joint-pos-ovr-infeasible",
        code: "DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE",
        severity: "error",
        messageKey: "draft.validation.position_overall_joint_infeasible",
        params: {
          clubsCount,
          blockingCategory: jointFeasibility.blockingCategory ?? "",
          ruleMin: rule?.range.min ?? 0,
          ruleMax: rule?.range.max ?? 0,
        },
        path: "setup.overallRules",
        title: "Combinação Posição × Faixa de OVR inviável na pool",
        description: rule
          ? `A pool não permite cumprir simultaneamente as cotas posicionais e a faixa OVR ${rule.range.min}–${rule.range.max} em todos os ${clubsCount} clubes. Ajuste as regras no Passo 01.`
          : `As cotas de posição e faixas de Overall do Passo 01 não possuem distribuição válida conjunta na pool atual.`,
      });
    }
  }

  // 4. Seed determinística e limites de persistência
  const trimmedSeed = config.seed.trim();
  if (!trimmedSeed) {
    items.push({
      id: "draft-seed-empty",
      code: "DRAFT_SEED_REQUIRED",
      severity: "error",
      messageKey: "draft.validation.seed_required",
      params: {},
      path: "config.seed",
      title: "Seed de auditoria vazia",
      description:
        "Informe uma seed alfanumérica para garantir sorteio reproduzível e auditável.",
      actions: [
        {
          key: "jump-sim",
          label: "Informar Seed",
          targetSection: "step5-simulator",
        },
      ],
    });
  } else if (trimmedSeed.length > MAX_DRAFT_SEED_LENGTH) {
    items.push({
      id: "draft-seed-too-long",
      code: "DRAFT_SEED_TOO_LONG",
      severity: "error",
      messageKey: "draft.validation.seed_too_long",
      params: { length: trimmedSeed.length, maxLength: MAX_DRAFT_SEED_LENGTH },
      path: "config.seed",
      title: "Seed excede o limite de caracteres",
      description: `Use uma seed com no máximo ${MAX_DRAFT_SEED_LENGTH} caracteres (atual: ${trimmedSeed.length}).`,
      actions: [
        {
          key: "jump-sim-seed-len",
          label: "Ajustar Seed",
          targetSection: "step5-simulator",
        },
      ],
    });
  }

  // Regra: DRF-CFG-01 (T01-10) — quando allowPostDeployReroll está ativo, exige >= 1 re-sorteio
  if (
    config.draftMode === "balanced_auto" &&
    config.executionTiming === "post_deploy" &&
    config.allowPostDeployReroll &&
    (config.maxPostDeployRerolls < 1 ||
      config.maxPostDeployRerolls > MAX_POST_DEPLOY_REROLLS)
  ) {
    items.push({
      id: "draft-rerolls-range",
      code: "DRAFT_POST_DEPLOY_REROLLS_RANGE",
      severity: "error",
      messageKey: "draft.validation.post_deploy_rerolls_range",
      params: {
        value: config.maxPostDeployRerolls,
        min: 1,
        max: MAX_POST_DEPLOY_REROLLS,
      },
      path: "config.maxPostDeployRerolls",
      title: "Limite de re-sorteios pós-deploy inválido",
      description: `Com re-sorteio habilitado, defina entre 1 e ${MAX_POST_DEPLOY_REROLLS} re-sorteios permitidos pós-deploy.`,
      actions: [
        {
          key: "fix-rerolls-min",
          label: "Definir 1x",
          quickFix: "fix_post_deploy_rerolls_min",
        },
        {
          key: "jump-mode-reroll",
          label: "Ajustar Limite",
          targetSection: "step5-mode-execution",
        },
      ],
    });
  }

  // 5. Tolerância de equilíbrio de OVR
  if (
    config.balanceOvrEnabled &&
    (config.maxOvrSpreadTenths < MIN_OVR_SPREAD_TENTHS ||
      config.maxOvrSpreadTenths > MAX_OVR_SPREAD_TENTHS)
  ) {
    items.push({
      id: "draft-ovr-spread-range",
      code: "DRAFT_OVR_SPREAD_OUT_OF_RANGE",
      severity: "error",
      messageKey: "draft.validation.ovr_spread_range",
      params: {
        value: config.maxOvrSpreadTenths,
        min: MIN_OVR_SPREAD_TENTHS,
        max: MAX_OVR_SPREAD_TENTHS,
      },
      path: "config.maxOvrSpreadTenths",
      title: "Tolerância de equilíbrio fora da faixa",
      description: `A tolerância de desvio de OVR deve ficar entre ${formatOvrSpread(MIN_OVR_SPREAD_TENTHS)} e ${formatOvrSpread(MAX_OVR_SPREAD_TENTHS)}.`,
      actions: [
        {
          key: "jump-balance",
          label: "Ajustar Equilíbrio",
          targetSection: "step5-order-balance",
        },
      ],
    });
  }

  // 6. Regras de turno em modos interativos + sub-seção Leilão de Abertura (A11-02, A11-03, DRF-FIN-01, FIN-VAL-01)
  if (isInteractiveMode) {
    if (
      config.pickTimerSeconds < MIN_PICK_TIMER_SECONDS ||
      config.pickTimerSeconds > MAX_PICK_TIMER_SECONDS
    ) {
      items.push({
        id: "draft-pick-timer-range",
        code: "DRAFT_PICK_TIMER_RANGE",
        severity: "error",
        messageKey: "draft.validation.pick_timer_range",
        params: {
          value: config.pickTimerSeconds,
          min: MIN_PICK_TIMER_SECONDS,
          max: MAX_PICK_TIMER_SECONDS,
        },
        path: "config.pickTimerSeconds",
        title:
          config.draftMode === "opening_auction"
            ? "Tempo de nomeação fora do limite"
            : "Tempo por escolha fora do limite",
        description: `Defina um timer entre ${MIN_PICK_TIMER_SECONDS}s e ${MAX_PICK_TIMER_SECONDS}s para manter o ritmo do draft.`,
        actions: [
          {
            key: "jump-turn",
            label: "Ajustar Timer",
            targetSection: "step5-turn-rules",
          },
        ],
      });
    }

    if (config.executionTiming === "pre_deploy") {
      items.push({
        id: "draft-interactive-post-deploy",
        code: "DRAFT_INTERACTIVE_REQUIRES_POST_DEPLOY",
        severity: "error",
        messageKey: "draft.validation.interactive_post_deploy",
        params: { draftMode: config.draftMode },
        path: "config.executionTiming",
        title: "Modos interativos exigem execução pós-deploy",
        description:
          "Draft Snake, Snake Posicional e Leilão de Abertura dependem dos técnicos conectados ao vivo após a criação da federação.",
        actions: [
          {
            key: "fix-timing",
            label: "Mudar p/ Pós-deploy",
            quickFix: "switch_execution_to_post_deploy",
          },
        ],
      });
    }
  }

  if (config.draftMode === "opening_auction") {
    const lotTimerSec =
      config.auctionLotTimerSeconds ?? DEFAULT_AUCTION_LOT_TIMER_SECONDS;
    if (
      !Number.isInteger(lotTimerSec) ||
      lotTimerSec < MIN_OPENING_AUCTION_LOT_TIMER_SECONDS ||
      lotTimerSec > MAX_OPENING_AUCTION_LOT_TIMER_SECONDS
    ) {
      items.push({
        id: "draft-auction-lot-timer-range",
        code: "DRAFT_AUCTION_LOT_TIMER_RANGE",
        severity: "error",
        messageKey: "draft.validation.auction_lot_timer_range",
        params: {
          value: lotTimerSec,
          min: MIN_OPENING_AUCTION_LOT_TIMER_SECONDS,
          max: MAX_OPENING_AUCTION_LOT_TIMER_SECONDS,
        },
        path: "config.auctionLotTimerSeconds",
        title: "Tempo base por lote fora do limite",
        description: `O cronômetro base por lote do Leilão de Abertura deve ficar entre ${MIN_OPENING_AUCTION_LOT_TIMER_SECONDS}s e ${MAX_OPENING_AUCTION_LOT_TIMER_SECONDS}s.`,
        actions: [
          {
            key: "jump-auction-lot-timer",
            label: "Ajustar Lote",
            targetSection: "step5-turn-rules",
          },
        ],
      });
    }

    const minBidInc = config.minBidIncrement ?? DEFAULT_MIN_BID_INCREMENT;
    if (
      !Number.isSafeInteger(minBidInc) ||
      minBidInc < 1 ||
      minBidInc > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
    ) {
      items.push({
        id: "draft-auction-increment-invalid",
        code: "DRAFT_AUCTION_INCREMENT_INVALID",
        severity: "error",
        messageKey: "draft.validation.auction_increment_invalid",
        params: { value: minBidInc },
        path: "config.minBidIncrement",
        title: "Incremento mínimo de lance inválido",
        description:
          "Informe um incremento mínimo inteiro maior ou igual a 1 para o Leilão de Abertura.",
        actions: [
          {
            key: "jump-auction-inc",
            label: "Ajustar Incremento",
            targetSection: "step5-turn-rules",
          },
        ],
      });
    }

    const antiSnipingWindow =
      config.auctionAntiSnipingWindowSec ??
      DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC;
    const antiSnipingExt =
      config.auctionAntiSnipingExtensionSec ??
      DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC;
    if (
      !Number.isInteger(antiSnipingWindow) ||
      antiSnipingWindow < MIN_OPENING_AUCTION_ANTI_SNIPING_SEC ||
      antiSnipingWindow > MAX_OPENING_AUCTION_ANTI_SNIPING_SEC ||
      !Number.isInteger(antiSnipingExt) ||
      antiSnipingExt < MIN_OPENING_AUCTION_ANTI_SNIPING_SEC ||
      antiSnipingExt > MAX_OPENING_AUCTION_ANTI_SNIPING_SEC
    ) {
      items.push({
        id: "draft-auction-anti-sniping-range",
        code: "DRAFT_AUCTION_ANTI_SNIPING_RANGE",
        severity: "error",
        messageKey: "draft.validation.auction_anti_sniping_range",
        params: {
          windowSec: antiSnipingWindow,
          extensionSec: antiSnipingExt,
          min: MIN_OPENING_AUCTION_ANTI_SNIPING_SEC,
          max: MAX_OPENING_AUCTION_ANTI_SNIPING_SEC,
        },
        path: "config.auctionAntiSnipingWindowSec",
        title: "Anti-sniping fora da faixa permitida",
        description: `Janela e extensão de anti-sniping devem ficar entre ${MIN_OPENING_AUCTION_ANTI_SNIPING_SEC}s e ${MAX_OPENING_AUCTION_ANTI_SNIPING_SEC}s.`,
        actions: [
          {
            key: "jump-auction-sniping",
            label: "Ajustar Anti-sniping",
            targetSection: "step5-turn-rules",
          },
        ],
      });
    }

    const openingBidMode = resolveEffectiveOpeningBidMode(config);
    const fixedOpeningBid =
      config.fixedOpeningBid ?? DEFAULT_FIXED_OPENING_BID;
    const openingBidOvrPercent =
      config.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT;

    let pricingConfigInvalid = false;

    if (openingBidMode === "fixed") {
      if (
        !Number.isSafeInteger(fixedOpeningBid) ||
        fixedOpeningBid < 1 ||
        fixedOpeningBid > MAX_MONETARY_ENTRY_AMOUNT_NUMBER
      ) {
        pricingConfigInvalid = true;
        items.push({
          id: "draft-opening-bid-fixed-invalid",
          code: "DRAFT_OPENING_BID_FIXED_INVALID",
          severity: "error",
          messageKey: "draft.validation.opening_bid_fixed_invalid",
          params: { value: fixedOpeningBid },
          path: "config.fixedOpeningBid",
          title: "Piso de lance inicial fixo inválido",
          description:
            "O piso fixo do Leilão de Abertura deve ser um valor inteiro maior ou igual a 1.",
          actions: [
            {
              key: "jump-opening-bid-fixed",
              label: "Ajustar Piso",
              targetSection: "step5-turn-rules",
            },
          ],
        });
      }
    } else {
      if (
        !Number.isInteger(openingBidOvrPercent) ||
        openingBidOvrPercent < MIN_OPENING_BID_OVR_PERCENT ||
        openingBidOvrPercent > MAX_OPENING_BID_OVR_PERCENT
      ) {
        pricingConfigInvalid = true;
        items.push({
          id: "draft-opening-bid-ovr-pct-range",
          code: "DRAFT_OPENING_BID_OVR_PCT_RANGE",
          severity: "error",
          messageKey: "draft.validation.opening_bid_ovr_pct_range",
          params: {
            value: openingBidOvrPercent,
            min: MIN_OPENING_BID_OVR_PERCENT,
            max: MAX_OPENING_BID_OVR_PERCENT,
          },
          path: "config.openingBidOvrPercent",
          title: "Fator % sobre Tabela OVR fora da faixa",
          description: `Informe um percentual inteiro entre ${MIN_OPENING_BID_OVR_PERCENT}% e ${MAX_OPENING_BID_OVR_PERCENT}% sobre a Tabela de Valor por OVR.`,
          actions: [
            {
              key: "jump-opening-bid-pct",
              label: "Ajustar Fator %",
              targetSection: "step5-turn-rules",
            },
          ],
        });
      }

      // Regra: FIN-VAL-01 (A11-02) — % OVR no Leilão de Abertura exige Tabela OVR ativa no Passo 03
      if (finances && !finances.ovrReferenceValueEnabled) {
        pricingConfigInvalid = true;
        items.push({
          id: "draft-opening-bid-ovr-table-disabled",
          code: "DRAFT_OPENING_BID_OVR_TABLE_DISABLED",
          severity: "error",
          messageKey: "draft.validation.opening_bid_ovr_table_disabled",
          params: {},
          path: "config.openingBidMode",
          title: "Tabela de Valor por OVR desativada no Passo 03",
          description:
            "O piso em % da Tabela OVR exige ativar a Tabela de Referência por OVR no Passo 03 (Finanças) ou alternar para Piso Fixo.",
          actions: [
            {
              key: "fix-opening-bid-fixed",
              label: "Usar Piso Fixo",
              quickFix: "switch_opening_bid_to_fixed",
            },
            {
              key: "jump-finances-ovr-table",
              label: "Ativar no Passo 03",
              href: "/app/federations/new/finances#step3-additional",
            },
          ],
        });
      }
    }

    // Regra: DRF-FIN-01 (A11-02) — viabilidade financeira clube a clube via @repo/draft-core
    if (
      finances &&
      !pricingConfigInvalid &&
      !hasMarginalPrerequisiteErrors &&
      !jointPosOvrFailed &&
      clubsCount >= MIN_DRAFT_CLUBS
    ) {
      const inputs = cachedFeasibilityInputs ?? buildRemainingPoolAndDemands();
      const divisionIdByClubId = new Map<string, string>();
      for (const div of setup.divisions) {
        for (const cid of div.clubIds ?? []) {
          divisionIdByClubId.set(cid, div.id);
        }
      }
      for (const club of uniqueClubs) {
        if (club.divisionId && !divisionIdByClubId.has(club.id)) {
          divisionIdByClubId.set(club.id, club.divisionId);
        }
      }

      const clubsWithBudget = inputs.clubDemands.map((demand) => ({
        ...demand,
        initialBudget: resolveClubInitialBudgetForDraft({
          clubId: demand.clubId,
          divisionId: divisionIdByClubId.get(demand.clubId),
          finances,
        }),
      }));

      const pricingPolicy: OpeningAuctionPricingPolicy = {
        openingBidMode,
        fixedOpeningBid,
        openingBidOvrPercent,
        ovrReferenceValueEnabled: finances.ovrReferenceValueEnabled,
        ovrReferenceValueTiers: finances.ovrReferenceValueTiers,
      };

      const financialResult = checkOpeningAuctionFinancialFeasibility({
        availablePool: inputs.availablePool,
        clubs: clubsWithBudget,
        overallRules: setup.overallRules,
        pricingPolicy,
      });

      if (!financialResult.feasible) {
        const currency = finances.currencySymbol.trim() || "€";
        if (financialResult.blockingReason === "INVALID_PRICING_POLICY") {
          items.push({
            id: "draft-opening-auction-missing-ovr-tier",
            code: "DRAFT_OPENING_AUCTION_PRICING_INVALID",
            severity: "error",
            messageKey: "draft.validation.opening_auction_missing_ovr_tier",
            params: {},
            path: "config.openingBidMode",
            title: "Tabela de Valor por OVR incompleta no Passo 03",
            description:
              "Há atletas da pool sem faixa correspondente na Tabela de Referência por OVR do Passo 03. Complete a cobertura 1–99 ou use Piso Fixo.",
            actions: [
              {
                key: "fix-opening-bid-fixed-tier",
                label: "Usar Piso Fixo",
                quickFix: "switch_opening_bid_to_fixed",
              },
              {
                key: "go-step3-ovr-tiers",
                label: "Corrigir Passo 03",
                href: "/app/federations/new/finances#step3-additional",
              },
            ],
          });
        } else if (financialResult.clubDeficits.length > 0) {
          const worst = [...financialResult.clubDeficits].sort(
            (a, b) => b.deficit - a.deficit,
          )[0]!;
          const clubName =
            uniqueClubs.find((c) => c.id === worst.clubId)?.name ?? worst.clubId;
          items.push({
            id: "draft-opening-auction-financially-infeasible",
            code: "DRAFT_OPENING_AUCTION_FINANCIALLY_INFEASIBLE",
            severity: "error",
            messageKey: "draft.validation.opening_auction_financially_infeasible",
            params: {
              affectedClubs: financialResult.clubDeficits.length,
              worstClub: clubName,
              deficit: worst.deficit,
              minRequired: worst.minRequiredBudget,
              budget: worst.initialBudget,
            },
            path: "config.fixedOpeningBid",
            title: `Orçamento inviável para o Leilão de Abertura (${financialResult.clubDeficits.length} ${financialResult.clubDeficits.length === 1 ? "clube" : "clubes"})`,
            description: `${clubName} tem ${formatCompactCurrency(worst.initialBudget, currency)}, mas precisa de ao menos ${formatCompactCurrency(worst.minRequiredBudget, currency)} (déficit de ${formatCompactCurrency(worst.deficit, currency)}) para completar ${worst.remainingSlots} vaga(s) com o piso atual.`,
            actions: [
              {
                key: "jump-auction-floor",
                label: "Reduzir Piso",
                targetSection: "step5-turn-rules",
              },
              {
                key: "go-step3-budget",
                label: "Ajustar Orçamentos",
                href: "/app/federations/new/finances#step3-budget",
              },
            ],
          });
        } else {
          items.push({
            id: "draft-opening-auction-congestion-infeasible",
            code: "DRAFT_OPENING_AUCTION_FINANCIALLY_INFEASIBLE",
            severity: "error",
            messageKey: "draft.validation.opening_auction_congestion_infeasible",
            params: { clubsCount },
            path: "config.fixedOpeningBid",
            title: "Orçamento coletivo inviável para o Leilão de Abertura",
            description:
              "Não existe distribuição simultânea de atletas que satisfaça as cotas de posição/OVR dentro dos orçamentos iniciais de todos os clubes com o piso atual.",
            actions: [
              {
                key: "jump-auction-floor-cong",
                label: "Ajustar Piso",
                targetSection: "step5-turn-rules",
              },
              {
                key: "go-step3-budget-cong",
                label: "Revisar Orçamentos",
                href: "/app/federations/new/finances#step3-budget",
              },
            ],
          });
        }
      }
    }
  }

  // 7. Destino de excedentes × Mercado (ambas avaliadas independentemente, sem else-if que esconda aviso)
  if (
    config.surplusPolicy === "admin_pool" &&
    setup.marketWindowRegime === "closed"
  ) {
    items.push({
      id: "draft-surplus-market-closed",
      code: "DRAFT_SURPLUS_MARKET_CLOSED",
      severity: "warning",
      messageKey: "draft.validation.surplus_market_closed",
      params: { regime: setup.marketWindowRegime },
      path: "config.surplusPolicy",
      title: "Excedentes enviados para um mercado fechado",
      description:
        "No Passo 04 o regime de janelas está configurado como Fechado. Os jogadores sobressalentes ficarão retidos na pool administrativa até uma janela emergencial abrir.",
      actions: [
        {
          key: "fix-surplus-free",
          label: "Mudar p/ Agentes Livres",
          quickFix: "switch_surplus_to_free_agents",
        },
        {
          key: "jump-surplus",
          label: "Ver Excedentes",
          targetSection: "step5-order-balance",
        },
      ],
    });
  }

  if (
    config.surplusPolicy === "admin_pool" &&
    surplusPlayersCount < RECOMMENDED_DRAFT_SURPLUS &&
    clubsCount >= MIN_DRAFT_CLUBS &&
    uniquePlayers.length >= requiredPlayersTotal
  ) {
    items.push({
      id: "draft-surplus-low",
      code: "DRAFT_SURPLUS_LOW",
      severity: "info",
      messageKey: "draft.validation.surplus_low",
      params: {
        surplus: surplusPlayersCount,
        recommended: RECOMMENDED_DRAFT_SURPLUS,
      },
      path: "config.surplusPolicy",
      title: `Apenas ${surplusPlayersCount} atletas sobram para a Pool do Admin`,
      description: `O recomendado para movimentar a primeira janela é deixar pelo menos ${RECOMMENDED_DRAFT_SURPLUS} jogadores excedentes na pool.`,
    });
  }

  // 8. Ordem por divisão sem múltiplas divisões
  if (config.clubOrderMode === "by_division" && setup.divisions.length <= 1) {
    items.push({
      id: "draft-single-division-order",
      code: "DRAFT_SINGLE_DIVISION",
      severity: "info",
      messageKey: "draft.validation.single_division",
      params: { divisionsCount: setup.divisions.length },
      path: "config.clubOrderMode",
      title: "Apenas uma divisão configurada no Passo 02",
      description:
        "Como há somente 1 divisão, a prioridade por divisão atuará como sorteio aleatório dentro dela.",
    });
  }

  // 9. Validação do resultado da simulação / sorteio
  // Regra: T01-01 — falha da simulação só bloqueia `balanced_auto + pre_deploy` (demais modos usam o solver 2D exato).
  // Regra: A11 Decisão #5a — o cadeado no Passo 05 é proteção opcional (o Deploy grava isDrawLocked = true automaticamente).
  if (isPreDeployAutoDraw && !simulation) {
    items.push({
      id: "draft-simulation-missing",
      code: "DRAFT_DRAW_NOT_EXECUTED",
      severity: "error",
      messageKey: "draft.validation.draw_not_executed",
      params: {},
      path: "simulation",
      title: "Execute o sorteio antes de avançar",
      description:
        "Você escolheu sortear antes do deploy. Rode o sorteio na mesa abaixo para gerar e auditar os elencos.",
      actions: [
        {
          key: "run-draw",
          label: "Sortear Agora",
          quickFix: "run_initial_draw",
        },
      ],
    });
  }

  if (isPreDeployAutoDraw && simulation?.hasHardRuleFailures) {
    const failedAudits = simulation.ruleAudits.filter(
      (audit) => audit.status === "fail",
    );
    for (const audit of failedAudits) {
      items.push({
        id: `draft-audit-fail-${audit.code}`,
        code: `DRAFT_AUDIT_FAIL_${audit.code}`,
        severity: "error",
        messageKey: `draft.validation.audit_fail.${audit.code.toLowerCase()}`,
        params: audit.params,
        path: `simulation.ruleAudits.${audit.code}`,
        title: `Falha na regra: ${audit.label}`,
        description: `${audit.detail}. Re-sorteie com outra seed ou ajuste as restrições da base no Passo 01.`,
        actions: [
          {
            key: `jump-sim-${audit.code}`,
            label: "Ver Auditoria",
            targetSection: "step5-simulator",
          },
        ],
      });
    }
  }

  // 10. Verificação de equilíbrio de OVR na simulação ativa
  // Regra: A11-14 — suprime DRAFT_OVR_SPREAD_EXCEEDED da simulação dry-run fora de balanced_auto
  if (
    config.draftMode === "balanced_auto" &&
    simulation &&
    config.balanceOvrEnabled
  ) {
    const limit = config.maxOvrSpreadTenths / 10;
    if (simulation.metrics.ovrSpread > limit) {
      items.push({
        id: "draft-ovr-spread-exceeded",
        code: "DRAFT_OVR_SPREAD_EXCEEDED",
        severity: "warning",
        messageKey: "draft.validation.ovr_spread_exceeded",
        params: {
          spread: simulation.metrics.ovrSpread,
          limit,
        },
        path: "config.maxOvrSpreadTenths",
        title: `Desvio de OVR acima da meta (${formatOvrAverage(simulation.metrics.ovrSpread)} > ${formatOvrSpread(config.maxOvrSpreadTenths)})`,
        description:
          "As pré-alocações ou a distribuição da pool criaram diferença acima da tolerância. Você pode re-sortear com outra seed ou ampliar levemente a meta.",
        actions: [
          {
            key: "relax-spread",
            label: "Ajustar Meta",
            quickFix: "relax_ovr_spread",
          },
          {
            key: "jump-sim-spread",
            label: "Re-sortear",
            targetSection: "step5-simulator",
          },
        ],
      });
    }
  } else if (
    config.draftMode === "balanced_auto" &&
    simulation &&
    !config.balanceOvrEnabled
  ) {
    items.push({
      id: "draft-ovr-balance-off",
      code: "DRAFT_OVR_BALANCE_DISABLED",
      severity: "info",
      messageKey: "draft.validation.ovr_balance_disabled",
      params: {},
      path: "config.balanceOvrEnabled",
      title: "Balanceamento de OVR desativado",
      description:
        "Os clubes estão sendo sorteados de forma puramente aleatória por faixa/posição, podendo gerar diferença maior de força média.",
      actions: [
        {
          key: "enable-balance",
          label: "Ativar Equilíbrio",
          quickFix: "enable_ovr_balance",
        },
      ],
    });
  }

  const errorCount = items.filter((item) => item.severity === "error").length;
  const warningCount = items.filter(
    (item) => item.severity === "warning",
  ).length;

  if (errorCount === 0 && warningCount === 0) {
    items.unshift({
      id: "draft-ready",
      code: "DRAFT_READY",
      severity: "success",
      messageKey: "draft.validation.ready",
      params: { seed: simulation?.seed ?? config.seed },
      title: isPreDeployAutoDraw
        ? "Sorteio auditado e pronto para revisão"
        : "Configuração do Draft pronta",
      description: isPreDeployAutoDraw
        ? `Todas as regras do Passo 01 foram cumpridas na seed ${simulation?.seed ?? config.seed}. O servidor aplicará a trava definitiva e revalidará o snapshot no deploy.`
        : "As regras do sorteio foram validadas e serão executadas de forma autoritativa pelo servidor após o deploy.",
    });
  }

  return {
    isValid: errorCount === 0,
    errorCount,
    warningCount,
    totalPlayersPerClub,
    requiredPlayersTotal,
    surplusPlayersCount,
    isPreDeployAutoDraw,
    isInteractiveMode,
    items,
  };
}
