import type { PositionCategory } from "../../../../../../types/players";
import {
  checkInitialDraftSetupFeasibility,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
} from "../../../_shared/draft-feasibility-solver";
import {
  MAX_DRAFT_SEED_LENGTH,
  MAX_OVR_SPREAD_TENTHS,
  MAX_PICK_TIMER_SECONDS,
  MAX_POST_DEPLOY_REROLLS,
  MAX_SQUAD_PLAYERS,
  MIN_DRAFT_CLUBS,
  MIN_OVR_SPREAD_TENTHS,
  MIN_PICK_TIMER_SECONDS,
  MIN_POST_DEPLOY_REROLLS,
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
} from "./draft-types";

export type DraftChecklistSeverity = "error" | "warning" | "info" | "success";

export interface DraftChecklistAction {
  key: string;
  label: string;
  targetSection?: DraftSectionId;
  quickFix?: DraftQuickFixAction;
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

export interface DraftValidationInput {
  config: DraftConfig;
  setup: DraftSetupContext;
  simulation: DraftSimulationResult | null;
  isDrawLocked: boolean;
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

/**
 * Avalia TODAS as regras de configuração, integridade da base e simulação do Passo 05,
 * devolvendo todas as violações e avisos de forma determinística (nunca para na primeira).
 */
export function validateDraftConfig({
  config,
  setup,
  simulation,
  isDrawLocked,
}: DraftValidationInput): DraftValidationSummary {
  const items: DraftChecklistItem[] = [];

  // Deduplicação e detecção de duplicatas na entrada
  const clubIdsSeen = new Set<string>();
  let duplicateClubsCount = 0;
  for (const club of setup.selectedClubs) {
    if (clubIdsSeen.has(club.id)) {
      duplicateClubsCount += 1;
    } else {
      clubIdsSeen.add(club.id);
    }
  }

  const playerIdsSeen = new Set<string>();
  const uniquePlayers = [];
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

  // Checagem posicional individualizada (uma violação por categoria faltante)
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

  // Detecção de sobreposição entre faixas de Overall
  for (let i = 0; i < setup.overallRules.length; i++) {
    const a = setup.overallRules[i]!;
    for (let j = i + 1; j < setup.overallRules.length; j++) {
      const b = setup.overallRules[j]!;
      if (a.range.min <= b.range.max && b.range.min <= a.range.max) {
        items.push({
          id: `draft-ovr-overlap-${a.id}-${b.id}`,
          code: "DRAFT_OVERALL_OVERLAP",
          severity: "warning",
          messageKey: "draft.validation.overall_overlap",
          params: {
            minA: a.range.min,
            maxA: a.range.max,
            minB: b.range.min,
            maxB: b.range.max,
          },
          path: "setup.overallRules",
          title: `Faixas sobrepostas (${a.range.min}–${a.range.max} e ${b.range.min}–${b.range.max})`,
          description:
            "As duas faixas compartilham atletas. O motor prioriza a faixa mais restrita, mas recomenda-se intervalos disjuntos no Passo 01.",
        });
      }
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
          path: `setup.preAllocatedPlayers`,
          title: `Pré-alocações excedem ${posMeta.shortLabel} em ${clubName}`,
          description: `${clubName} possui ${counts[posMeta.category]} pré-alocado(s) em ${posMeta.shortLabel}, acima do limite de ${limit} por clube.`,
        });
      }
    }
  }

  // 3B. Validação conjunta Posição × Faixas de OVR (evita iniciar sala impossível de fechar)
  const blockingMarginalCodes = new Set([
    "DRAFT_MIN_CLUBS",
    "DRAFT_SQUAD_SIZE_INVALID",
    "DRAFT_POOL_SHORTAGE",
    "DRAFT_POSITION_SHORTAGE",
    "DRAFT_OVERALL_RULE_INVALID",
    "DRAFT_OVERALL_SHORTAGE",
    "DRAFT_OVERALL_SLOTS_OVERFLOW",
    "DRAFT_PREALLOC_QUOTA_EXCEEDED",
  ]);
  const hasMarginalPrerequisiteErrors = items.some(
    (item) =>
      item.severity === "error" && blockingMarginalCodes.has(item.code),
  );
  if (
    !hasMarginalPrerequisiteErrors &&
    clubsCount >= MIN_DRAFT_CLUBS &&
    setup.overallRules.length > 0
  ) {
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

    const clubDemands: FeasibilityClubDemand[] = Array.from(clubIdsSeen).map(
      (clubId) => {
        const prePos = clubPrePosCounts.get(clubId) ?? {
          GK: 0,
          DEF: 0,
          MID: 0,
          FWD: 0,
        };
        const preOvrs = preOvrByClub.get(clubId) ?? [];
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
          clubId,
          remainingPositions: remPos,
          remainingOverallRules: remRules,
          remainingSlots: remPos.GK + remPos.DEF + remPos.MID + remPos.FWD,
        };
      },
    );

    const jointFeasibility = checkInitialDraftSetupFeasibility({
      availablePool,
      clubs: clubDemands,
      overallRules: setup.overallRules,
    });

    if (!jointFeasibility.feasible) {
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

  if (
    config.draftMode === "balanced_auto" &&
    config.executionTiming === "post_deploy" &&
    config.allowPostDeployReroll &&
    (config.maxPostDeployRerolls < MIN_POST_DEPLOY_REROLLS ||
      config.maxPostDeployRerolls > MAX_POST_DEPLOY_REROLLS)
  ) {
    items.push({
      id: "draft-rerolls-range",
      code: "DRAFT_POST_DEPLOY_REROLLS_RANGE",
      severity: "error",
      messageKey: "draft.validation.post_deploy_rerolls_range",
      params: {
        value: config.maxPostDeployRerolls,
        min: MIN_POST_DEPLOY_REROLLS,
        max: MAX_POST_DEPLOY_REROLLS,
      },
      path: "config.maxPostDeployRerolls",
      title: "Limite de re-sorteios fora da faixa",
      description: `Defina entre ${MIN_POST_DEPLOY_REROLLS} e ${MAX_POST_DEPLOY_REROLLS} re-sorteios permitidos pós-deploy.`,
      actions: [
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

  // 6. Regras de turno em modos interativos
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
        title: "Tempo por escolha fora do limite",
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

    if (config.timeoutPolicy === "skip_turn") {
      items.push({
        id: "draft-timeout-skip-warn",
        code: "DRAFT_TIMEOUT_SKIP_RISK",
        severity: "warning",
        messageKey: "draft.validation.timeout_skip_risk",
        params: {},
        path: "config.timeoutPolicy",
        title: "Pular turno usa auto-pick de segurança na sala",
        description:
          "Para garantir que nenhum clube termine o draft com posições vazias ou regras descumpridas, o motor aplicará auto-pick válido automaticamente se o relógio zerar. Recomendamos configurar Auto-pick Inteligente diretamente.",
        actions: [
          {
            key: "fix-timeout",
            label: "Usar Auto-pick",
            quickFix: "switch_timeout_to_auto_best",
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

  // 7. Destino de excedentes × Mercado (ambas avaliadas independentemente, sem else-if que esconda aviso)
  if (
    config.surplusPolicy === "auction_pool" &&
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
        "No Passo 04 o regime de janelas está configurado como Fechado. Os jogadores sobressalentes ficarão parados na pool de leilão até uma janela emergencial abrir.",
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
    config.surplusPolicy === "auction_pool" &&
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
      title: `Apenas ${surplusPlayersCount} atletas sobram para leilão`,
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

  // 9. Validação do resultado da simulação / sorteio (em TODOS os modos quando houver falha rígida!)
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

  if (simulation?.hasHardRuleFailures) {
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
  } else if (isPreDeployAutoDraw && simulation && !isDrawLocked) {
    items.push({
      id: "draft-not-locked-warn",
      code: "DRAFT_DRAW_UNLOCKED",
      severity: "warning",
      messageKey: "draft.validation.draw_unlocked",
      params: { seed: simulation.seed },
      path: "isDrawLocked",
      title: "Sorteio ainda não foi travado",
      description:
        "Você pode re-sortear quantas vezes quiser. Quando estiver satisfeito com os elencos, trave o sorteio para congelar a seed antes do Passo 06.",
      actions: [
        {
          key: "lock-draw",
          label: "Travar Sorteio Atual",
          quickFix: "lock_current_draw",
        },
      ],
    });
  }

  // 10. Verificação de equilíbrio de OVR na simulação ativa
  if (simulation && config.balanceOvrEnabled) {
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
  } else if (simulation && !config.balanceOvrEnabled) {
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
        ? `Todas as regras do Passo 01 foram cumpridas na seed ${simulation?.seed ?? config.seed}. O servidor revalidará o snapshot no deploy.`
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
