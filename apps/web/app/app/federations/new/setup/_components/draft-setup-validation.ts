import { MAX_OVR, MIN_OVR } from "@repo/contracts";
import {
  checkInitialDraftSetupFeasibility,
  computeClubOverallFreeSlotsSnapshot,
  resolveDraftPositionCategory,
  validateOverallRulesStructure,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
} from "@repo/draft-core";
import type { PositionCategory } from "../../../../../../types/players";
import {
  MAX_PLAYERS_PER_CLUB,
  MIN_CLUBS_REQUIRED,
  MIN_PLAYERS_PER_CLUB,
  RECOMMENDED_AUCTION_SURPLUS,
  type DraftSetupState,
  type OverallDistributionRule,
  type PositionCounts,
  type PreAllocatedPlayer,
} from "./draft-setup-types";
import type { Player as TablePlayer } from "./player-selection-table/columns";

export type DraftSectionId =
  | "step1-opt-upload"
  | "step1-squad-structure"
  | "step1-club-selector"
  | "step1-overall-rules"
  | "step1-pre-allocations"
  | "step1-player-selector";

export type PositionValidationRow = {
  category: PositionCategory;
  field: keyof PositionCounts;
  label: string;
  singularLabel: string;
  shortLabel: string;
  positionsHint: string;
  perClub: number;
  required: number;
  available: number;
  missing: number;
  surplus: number;
  coveragePct: number;
  status: "awaiting_clubs" | "shortage" | "exact" | "healthy";
};

export type OverallRuleValidationRow = {
  rule: OverallDistributionRule;
  required: number;
  available: number;
  missing: number;
  surplus: number;
  coveragePct: number;
  isValid: boolean;
  isAwaitingClubs: boolean;
  hasOverlap: boolean;
  isInvalidRange: boolean;
  hasDuplicateId: boolean;
  isOutsideCatalogOvrRange: boolean;
};

/**
 * Contrato completo `RuleViolation` (`DRF-VAL-01`, `.claude/rules/draft-engine.md`):
 * todo item do checklist expõe `code`, `messageKey`, `params` e `path`.
 */
export type DraftChecklistItem = {
  id: string;
  code: string;
  messageKey: string;
  params: Record<string, string | number>;
  path: string;
  severity: "error" | "warning" | "info" | "success";
  title: string;
  description: string;
  highlight?: string;
  targetSection?: DraftSectionId;
  targetPositionFilter?: PositionCategory;
  targetOverallRange?: [number, number];
  actionLabel?: string;
  secondarySection?: DraftSectionId;
  secondaryActionLabel?: string;
};

export type DraftSetupValidationSummary = {
  clubsCount: number;
  totalPlayersPerClub: number;
  requiredTotalForDraft: number;
  totalSelectedPlayers: number;
  missingPlayers: number;
  surplusPlayers: number;
  totalOverallSlotsPerClub: number;
  freeOverallSlotsPerClub: number;
  overallSlotsOverflow: number;
  catalogOvrBounds: { min: number; max: number } | null;
  incompatibleOverallRuleIds: string[];
  positionRows: PositionValidationRow[];
  overallRows: OverallRuleValidationRow[];
  orphanedPreAllocations: PreAllocatedPlayer[];
  unpooledPreAllocations: PreAllocatedPlayer[];
  duplicatePreAllocationPlayerIds: string[];
  blockingErrorsCount: number;
  warningsCount: number;
  isValid: boolean;
  checklist: DraftChecklistItem[];
};

// Regra: A04-13 / T01-09 — exclusivamente as 12 posições canônicas binárias do PES 6
const POSITION_META: ReadonlyArray<{
  category: PositionCategory;
  field: keyof PositionCounts;
  label: string;
  singularLabel: string;
  shortLabel: string;
  positionsHint: string;
}> = [
  {
    category: "GK",
    field: "goalkeepers",
    label: "Goleiros",
    singularLabel: "Goleiro",
    shortLabel: "GK",
    positionsHint: "GK",
  },
  {
    category: "DEF",
    field: "defenders",
    label: "Defensores",
    singularLabel: "Defensor",
    shortLabel: "DEF",
    positionsHint: "SW, CB, SB, WB",
  },
  {
    category: "MID",
    field: "midfielders",
    label: "Meio-campistas",
    singularLabel: "Meio-campista",
    shortLabel: "MID",
    positionsHint: "DM, CM, SM, AM",
  },
  {
    category: "FWD",
    field: "forwards",
    label: "Atacantes",
    singularLabel: "Atacante",
    shortLabel: "FWD",
    positionsHint: "WF, SS, CF",
  },
];

export function doOverallRangesOverlap(
  a: { min: number; max: number },
  b: { min: number; max: number },
): boolean {
  return a.min <= b.max && b.min <= a.max;
}

export type DraftSetupValidationInput = Pick<
  DraftSetupState,
  | "optStatus"
  | "optFileName"
  | "positionCounts"
  | "selectedClubIds"
  | "selectedPlayerIds"
  | "overallRules"
  | "preAllocatedPlayers"
> & {
  optSnapshotId?: string | null;
  catalogLoadError?: string | null;
};

export function validateDraftSetup(
  state: DraftSetupValidationInput,
  allPlayers: TablePlayer[],
): DraftSetupValidationSummary {
  const selectedPlayerSet = new Set(state.selectedPlayerIds);
  const selectedClubSet = new Set(state.selectedClubIds);
  const seenSelectedIds = new Set<string>();
  const selectedPlayers: TablePlayer[] = [];
  for (const player of allPlayers) {
    if (!selectedPlayerSet.has(player.id) || seenSelectedIds.has(player.id)) {
      continue;
    }
    seenSelectedIds.add(player.id);
    selectedPlayers.push(player);
  }
  const selectedPlayerById = new Map(
    selectedPlayers.map((player) => [player.id, player]),
  );

  let catalogOvrBounds: { min: number; max: number } | null = null;
  if (allPlayers.length > 0) {
    let minOvr = MAX_OVR;
    let maxOvr = MIN_OVR;
    for (const player of allPlayers) {
      if (player.overall < minOvr) minOvr = player.overall;
      if (player.overall > maxOvr) maxOvr = player.overall;
    }
    catalogOvrBounds = { min: minOvr, max: maxOvr };
  }

  const clubsCount = selectedClubSet.size;
  const hasMinClubs = clubsCount >= MIN_CLUBS_REQUIRED;
  const totalPlayersPerClub =
    state.positionCounts.goalkeepers +
    state.positionCounts.defenders +
    state.positionCounts.midfielders +
    state.positionCounts.forwards;

  const requiredTotalForDraft = totalPlayersPerClub * clubsCount;
  const totalSelectedPlayers = selectedPlayers.length;
  const missingPlayers = hasMinClubs
    ? Math.max(0, requiredTotalForDraft - totalSelectedPlayers)
    : 0;
  const surplusPlayers = hasMinClubs
    ? Math.max(0, totalSelectedPlayers - requiredTotalForDraft)
    : 0;

  const poolCountsByCategory: Record<PositionCategory, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };

  let invalidPositionPlayersCount = 0;
  for (const player of selectedPlayers) {
    const category = resolveDraftPositionCategory(player.position);
    if (category) {
      poolCountsByCategory[category] += 1;
    } else {
      invalidPositionPlayersCount += 1;
    }
  }

  const positionRows: PositionValidationRow[] = POSITION_META.map((meta) => {
    const perClub = state.positionCounts[meta.field];
    const required = perClub * clubsCount;
    const available = poolCountsByCategory[meta.category];

    // Regra: A04-09 — sem falsos positivos verdes (100% / OK) enquanto < 2 clubes
    if (!hasMinClubs) {
      return {
        ...meta,
        perClub,
        required,
        available,
        missing: 0,
        surplus: 0,
        coveragePct: 0,
        status: "awaiting_clubs",
      };
    }

    const missing = Math.max(0, required - available);
    const surplus = Math.max(0, available - required);
    const coveragePct =
      required === 0
        ? 0
        : Math.min(100, Math.round((available / required) * 100));

    let status: PositionValidationRow["status"] = "healthy";
    if (perClub < 1 || missing > 0) {
      status = "shortage";
    } else if (surplus === 0 && required > 0) {
      status = "exact";
    }

    return {
      ...meta,
      perClub,
      required,
      available,
      missing,
      surplus,
      coveragePct,
      status,
    };
  });

  const totalOverallSlotsPerClub = state.overallRules.reduce(
    (sum, rule) => sum + Math.max(0, rule.quantity),
    0,
  );
  const freeOverallSlotsPerClub = Math.max(
    0,
    totalPlayersPerClub - totalOverallSlotsPerClub,
  );
  const overallSlotsOverflow = Math.max(
    0,
    totalOverallSlotsPerClub - totalPlayersPerClub,
  );

  // Regra: DRF-OVR-01, A04-06, A04-07, T01-08 — validação estrutural via @repo/draft-core
  const rulesStructure = validateOverallRulesStructure(state.overallRules);
  const invalidRangeRuleIds = new Set<string>();
  const duplicateIdRuleIds = new Set<string>();
  const overlappingRuleIds = new Set<string>();

  for (const violation of rulesStructure.errors) {
    if (
      violation.code === "INVALID_OVERALL_RULE_RANGE" ||
      violation.code === "INVALID_OVERALL_RULE_QUANTITY"
    ) {
      invalidRangeRuleIds.add(violation.ruleId);
    } else if (violation.code === "DUPLICATE_OVERALL_RULE_ID") {
      duplicateIdRuleIds.add(violation.ruleId);
    } else if (violation.code === "OVERLAPPING_OVERALL_RULES") {
      overlappingRuleIds.add(violation.ruleId);
      if (violation.conflictingRuleId) {
        overlappingRuleIds.add(violation.conflictingRuleId);
      }
    }
  }

  const incompatibleOverallRuleIds: string[] = [];

  const overallRows: OverallRuleValidationRow[] = state.overallRules.map(
    (rule) => {
      const isInvalidRange =
        invalidRangeRuleIds.has(rule.id) ||
        rule.range.min < MIN_OVR ||
        rule.range.max > MAX_OVR ||
        rule.range.min > rule.range.max ||
        rule.quantity <= 0;
      const hasDuplicateId = duplicateIdRuleIds.has(rule.id);
      const hasOverlap =
        overlappingRuleIds.has(rule.id) ||
        state.overallRules.some(
          (other) =>
            other !== rule &&
            !isInvalidRange &&
            other.range.min <= other.range.max &&
            doOverallRangesOverlap(rule.range, other.range),
        );

      const required = Math.max(0, rule.quantity) * clubsCount;
      const available = isInvalidRange
        ? 0
        : selectedPlayers.filter(
            (player) =>
              player.overall >= rule.range.min &&
              player.overall <= rule.range.max,
          ).length;

      const isOutsideCatalogOvrRange =
        Boolean(catalogOvrBounds) &&
        !isInvalidRange &&
        (rule.range.max < catalogOvrBounds!.min ||
          rule.range.min > catalogOvrBounds!.max ||
          !allPlayers.some(
            (player) =>
              player.overall >= rule.range.min &&
              player.overall <= rule.range.max,
          ));

      if (isOutsideCatalogOvrRange) {
        incompatibleOverallRuleIds.push(rule.id);
      }

      if (!hasMinClubs) {
        return {
          rule,
          required,
          available,
          missing: 0,
          surplus: 0,
          coveragePct: 0,
          isValid: !isInvalidRange && !hasDuplicateId && !hasOverlap,
          isAwaitingClubs: true,
          hasOverlap,
          isInvalidRange,
          hasDuplicateId,
          isOutsideCatalogOvrRange,
        };
      }

      const missing = isInvalidRange ? required : Math.max(0, required - available);
      const surplus = isInvalidRange ? 0 : Math.max(0, available - required);
      const coveragePct =
        required === 0
          ? 0
          : Math.min(100, Math.round((available / required) * 100));

      return {
        rule,
        required,
        available,
        missing,
        surplus,
        coveragePct,
        isValid:
          !isInvalidRange &&
          !hasDuplicateId &&
          !hasOverlap &&
          missing === 0,
        isAwaitingClubs: false,
        hasOverlap,
        isInvalidRange,
        hasDuplicateId,
        isOutsideCatalogOvrRange,
      };
    },
  );

  // Regra: A04-04, T01-06 — pré-alocações órfãs, fora da pool e duplicadas
  const orphanedPreAllocations = state.preAllocatedPlayers.filter(
    (allocation) => !selectedClubSet.has(allocation.allocatedClubId),
  );
  const unpooledPreAllocations = state.preAllocatedPlayers.filter(
    (allocation) => !selectedPlayerSet.has(allocation.playerId),
  );

  const preAllocCountByPlayer = new Map<string, number>();
  for (const allocation of state.preAllocatedPlayers) {
    preAllocCountByPlayer.set(
      allocation.playerId,
      (preAllocCountByPlayer.get(allocation.playerId) ?? 0) + 1,
    );
  }
  const duplicatePreAllocationPlayerIds = Array.from(
    preAllocCountByPlayer.entries(),
  )
    .filter(([, count]) => count > 1)
    .map(([playerId]) => playerId);

  const checklist: DraftChecklistItem[] = [];

  // 1. Option File / Catálogo
  if (state.catalogLoadError) {
    checklist.push({
      id: "opt-load-error",
      code: "DRAFT_SETUP_OPT_LOAD_ERROR",
      messageKey: "draft.setup.opt_load_error",
      params: {},
      path: "optSnapshotId",
      severity: "error",
      title: "Erro ao Carregar Option File",
      description: state.catalogLoadError,
      targetSection: "step1-opt-upload",
      actionLabel: "Revisar Option File",
    });
  } else if (state.optStatus === "error") {
    checklist.push({
      id: "opt-error",
      code: "DRAFT_SETUP_OPT_ERROR",
      messageKey: "draft.setup.opt_error",
      params: {},
      path: "optStatus",
      severity: "error",
      title: "Falha no Option File",
      description:
        "O arquivo selecionado não é um Option File válido do PES 6 (KONAMI-WIN32PES6OPT, KONAMI-WIN32WEXUOPT, .opt, .psu ou .xps).",
      targetSection: "step1-opt-upload",
      actionLabel: "Corrigir Option File",
    });
  } else if (!state.optSnapshotId || allPlayers.length === 0) {
    // Regra: A04-06 — optSnapshotId / catálogo obrigatório é erro bloqueante
    checklist.push({
      id: "opt-missing",
      code: "DRAFT_SETUP_OPT_REQUIRED",
      messageKey: "draft.setup.opt_required",
      params: { playersCount: allPlayers.length },
      path: "optSnapshotId",
      severity: "error",
      title: "Option File Obrigatório",
      description:
        "Nenhum catálogo válido do Option File está carregado. Importe seu KONAMI-WIN32PES6OPT (.opt, .psu ou .xps) ou recarregue a base padrão acima.",
      targetSection: "step1-opt-upload",
      actionLabel: "Importar OPT",
    });
  } else if (state.optStatus === "completed") {
    checklist.push({
      id: "opt-ready",
      code: "DRAFT_SETUP_OPT_READY",
      messageKey: "draft.setup.opt_ready",
      params: { playersCount: allPlayers.length },
      path: "optSnapshotId",
      severity: "success",
      title: "Option File Sincronizado",
      description: `Base carregada a partir de ${state.optFileName ?? "KONAMI-WIN32PES6OPT"}.`,
    });
  } else {
    checklist.push({
      id: "opt-demo",
      code: "DRAFT_SETUP_OPT_DEFAULT",
      messageKey: "draft.setup.opt_default",
      params: { playersCount: allPlayers.length },
      path: "optSnapshotId",
      severity: "info",
      title: "Base Padrão em Uso",
      description:
        "Você está usando o catálogo padrão PES 6 do servidor. Importe seu próprio KONAMI-WIN32PES6OPT acima se utilizar patch customizado.",
      targetSection: "step1-opt-upload",
      actionLabel: "Importar OPT",
    });
  }

  // 2. Clubes
  if (!hasMinClubs) {
    checklist.push({
      id: "clubs-min",
      code: "DRAFT_SETUP_CLUBS_MIN",
      messageKey: "draft.setup.clubs_min",
      params: { clubsCount, minClubs: MIN_CLUBS_REQUIRED },
      path: "selectedClubIds",
      severity: "error",
      title: "Clubes Insuficientes",
      description: `Selecione pelo menos ${MIN_CLUBS_REQUIRED} clubes participantes para calcular as cotas e estruturar a federação.`,
      targetSection: "step1-club-selector",
      actionLabel: "Selecionar Clubes",
    });
  }

  // 3. Estrutura do plantel (DRF-QUO-01, A04-06)
  const zeroSectors = POSITION_META.filter(
    (meta) => state.positionCounts[meta.field] < 1,
  );
  if (zeroSectors.length > 0) {
    const sectorList = zeroSectors.map((s) => s.shortLabel).join(", ");
    checklist.push({
      id: "squad-sector-min",
      code: "DRAFT_SETUP_SECTOR_MIN",
      messageKey: "draft.setup.sector_min",
      params: { sectors: sectorList, minPerSector: 1 },
      path: "positionCounts",
      severity: "error",
      title: "Setor Tático Zerado",
      description: `Cada clube precisa ter pelo menos 1 atleta em cada setor tático. Ajuste: ${sectorList}.`,
      targetSection: "step1-squad-structure",
      actionLabel: "Ajustar Estrutura",
    });
  }

  const hasInvalidSquadSize =
    totalPlayersPerClub < MIN_PLAYERS_PER_CLUB ||
    totalPlayersPerClub > MAX_PLAYERS_PER_CLUB;
  if (hasInvalidSquadSize) {
    checklist.push({
      id: "squad-size",
      code: "DRAFT_SETUP_SQUAD_SIZE",
      messageKey: "draft.setup.squad_size",
      params: {
        totalPlayersPerClub,
        minPlayers: MIN_PLAYERS_PER_CLUB,
        maxPlayers: MAX_PLAYERS_PER_CLUB,
      },
      path: "positionCounts",
      severity: "error",
      title: "Tamanho de Elenco Inválido",
      description: `O elenco por equipe deve ter entre ${MIN_PLAYERS_PER_CLUB} e ${MAX_PLAYERS_PER_CLUB} atletas.`,
      targetSection: "step1-squad-structure",
      actionLabel: "Ajustar Estrutura",
    });
  }

  // 4. Capacidade total da pool (apenas com >= 2 clubes)
  if (hasMinClubs) {
    if (missingPlayers > 0) {
      checklist.push({
        id: "pool-capacity-error",
        code: "DRAFT_SETUP_POOL_CAPACITY",
        messageKey: "draft.setup.pool_capacity",
        params: {
          missingPlayers,
          selectedPlayers: totalSelectedPlayers,
          requiredPlayers: requiredTotalForDraft,
          clubsCount,
        },
        path: "selectedPlayerIds",
        severity: "error",
        title: `${missingPlayers === 1 ? "Falta" : "Faltam"} ${missingPlayers} ${missingPlayers === 1 ? "Jogador" : "Jogadores"} na Base`,
        description: `Você selecionou ${totalSelectedPlayers} de ${requiredTotalForDraft} jogadores necessários (${totalPlayersPerClub} por clube para ${clubsCount} clubes). Adicione mais ${missingPlayers} para liberar o sorteio.`,
        targetSection: "step1-player-selector",
        actionLabel: "Selecionar Jogadores",
      });
    } else if (surplusPlayers < RECOMMENDED_AUCTION_SURPLUS) {
      checklist.push({
        id: "pool-surplus-low",
        code: "DRAFT_SETUP_POOL_SURPLUS_LOW",
        messageKey: "draft.setup.pool_surplus_low",
        params: {
          surplusPlayers,
          recommendedSurplus: RECOMMENDED_AUCTION_SURPLUS,
          requiredPlayers: requiredTotalForDraft,
        },
        path: "selectedPlayerIds",
        severity: "warning",
        title: "Poucos Jogadores Extras para Leilão",
        description: `Os ${requiredTotalForDraft} atletas do sorteio estão garantidos, mas sobram apenas ${surplusPlayers} para o mercado. Recomendamos deixar pelo menos ${RECOMMENDED_AUCTION_SURPLUS} extras.`,
        targetSection: "step1-player-selector",
        actionLabel: "Adicionar Excedentes",
      });
    } else {
      checklist.push({
        id: "pool-capacity-ok",
        code: "DRAFT_SETUP_POOL_CAPACITY_OK",
        messageKey: "draft.setup.pool_capacity_ok",
        params: {
          requiredPlayers: requiredTotalForDraft,
          surplusPlayers,
        },
        path: "selectedPlayerIds",
        severity: "success",
        title: "Draft & Mercado Garantidos",
        description: `A base cobre as ${requiredTotalForDraft} vagas do sorteio e ainda deixa ${surplusPlayers} jogadores livres para o mercado.`,
      });
    }
  }

  // 5. Cotas por setor
  const shortagePositions = positionRows.filter(
    (row) => row.status === "shortage" && row.missing > 0,
  );
  if (hasMinClubs && shortagePositions.length > 0) {
    for (const row of shortagePositions) {
      const roleName = row.missing === 1 ? row.singularLabel : row.label;
      checklist.push({
        id: `pos-shortage-${row.category}`,
        code: "DRAFT_SETUP_POSITION_SHORTAGE",
        messageKey: "draft.setup.position_shortage",
        params: {
          category: row.category,
          missing: row.missing,
          available: row.available,
          required: row.required,
          clubsCount,
        },
        path: `positionCounts.${row.field}`,
        severity: "error",
        title: `${row.missing === 1 ? "Falta" : "Faltam"} ${row.missing} ${roleName}`,
        description: `Você selecionou ${row.available} de ${row.required} ${row.label.toLowerCase()} necessários (${row.perClub} por clube para ${clubsCount} clubes). Adicione mais ${row.missing} na base ou reduza a quantidade por elenco.`,
        targetSection: "step1-player-selector",
        targetPositionFilter: row.category,
        actionLabel: `Filtrar ${row.shortLabel} na Base`,
        secondarySection: "step1-squad-structure",
        secondaryActionLabel: "Ajustar Cota",
      });
    }
  } else if (hasMinClubs && zeroSectors.length === 0) {
    checklist.push({
      id: "pos-all-ok",
      code: "DRAFT_SETUP_POSITIONS_OK",
      messageKey: "draft.setup.positions_ok",
      params: { clubsCount },
      path: "positionCounts",
      severity: "success",
      title: "Equilíbrio Posicional Validado",
      description:
        "Todas as quatro linhas táticas (GK, DEF, MID e FWD) possuem atletas suficientes na base para preencher os elencos.",
    });
  }

  // 6. Regras de Overall — estrutura (A04-06, A04-07, T01-08)
  const invalidOverallRows = overallRows.filter((row) => row.isInvalidRange);
  if (invalidOverallRows.length > 0) {
    checklist.push({
      id: "ovr-invalid-rule",
      code: "DRAFT_OVERALL_RULE_INVALID",
      messageKey: "draft.setup.overall_rule_invalid",
      params: { count: invalidOverallRows.length },
      path: "overallRules",
      severity: "error",
      title: "Regra de Overall Inválida",
      description: `${invalidOverallRows.length} regra(s) possuem faixa OVR fora de ${MIN_OVR}–${MAX_OVR}, intervalo invertido (mín > máx) ou quantidade por clube menor que 1.`,
      targetSection: "step1-overall-rules",
      actionLabel: "Corrigir Regras de OVR",
    });
  }

  if (duplicateIdRuleIds.size > 0) {
    checklist.push({
      id: "ovr-duplicate-id",
      code: "DRAFT_OVERALL_RULE_DUPLICATE_ID",
      messageKey: "draft.setup.overall_rule_duplicate_id",
      params: { count: duplicateIdRuleIds.size },
      path: "overallRules",
      severity: "error",
      title: "IDs Duplicados em Regras de Overall",
      description:
        "Foram detectadas regras de Overall com o mesmo identificador. Remova ou recrie a regra duplicada para continuar.",
      targetSection: "step1-overall-rules",
      actionLabel: "Revisar Regras de OVR",
    });
  }

  if (overallSlotsOverflow > 0) {
    checklist.push({
      id: "ovr-overflow",
      code: "DRAFT_OVERALL_SLOTS_OVERFLOW",
      messageKey: "draft.setup.overall_slots_overflow",
      params: {
        totalOverallSlotsPerClub,
        totalPlayersPerClub,
        overflow: overallSlotsOverflow,
      },
      path: "overallRules",
      severity: "error",
      title: "Cotas de Overall Excedem o Elenco",
      description: `As cotas mínimas somam ${totalOverallSlotsPerClub} vagas por clube, mas o elenco permite no máximo ${totalPlayersPerClub}. Reduza ${overallSlotsOverflow} ${overallSlotsOverflow === 1 ? "vaga" : "vagas"}.`,
      targetSection: "step1-overall-rules",
      actionLabel: "Revisar Regras de OVR",
      secondarySection: "step1-squad-structure",
      secondaryActionLabel: "Aumentar Elenco",
    });
  }

  // Regra: DRF-OVR-01, A04-07 — faixas sobrepostas são ERRO BLOQUEANTE
  const overlappingRules = overallRows.filter((row) => row.hasOverlap);
  if (overlappingRules.length > 0) {
    checklist.push({
      id: "ovr-overlap",
      code: "DRAFT_OVERALL_RULE_OVERLAP",
      messageKey: "draft.setup.overall_rule_overlap",
      params: { count: overlappingRules.length },
      path: "overallRules",
      severity: "error",
      title: "Faixas de Overall Sobrepostas",
      description:
        "Regras de Overall devem ser estritamente disjuntas entre si para garantir contagem exata da pool e validação financeira do Leilão de Abertura (DRF-FIN-01). Ajuste os intervalos para que não se cruzem.",
      targetSection: "step1-overall-rules",
      actionLabel: "Ajustar Faixas",
    });
  }

  const shortageOverallRows = overallRows.filter(
    (row) => !row.isInvalidRange && row.missing > 0,
  );
  if (hasMinClubs && shortageOverallRows.length > 0) {
    for (const row of shortageOverallRows) {
      const optRangeHint =
        row.isOutsideCatalogOvrRange && catalogOvrBounds
          ? ` Este Option File possui atletas apenas na faixa OVR ${catalogOvrBounds.min}–${catalogOvrBounds.max}.`
          : "";

      checklist.push({
        id: `ovr-shortage-${row.rule.id}`,
        code: "DRAFT_OVERALL_POOL_SHORTAGE",
        messageKey: "draft.setup.overall_pool_shortage",
        params: {
          ruleId: row.rule.id,
          min: row.rule.range.min,
          max: row.rule.range.max,
          missing: row.missing,
          available: row.available,
          required: row.required,
          clubsCount,
        },
        path: `overallRules.${row.rule.id}`,
        severity: "error",
        title: `${row.missing === 1 ? "Falta" : "Faltam"} ${row.missing} ${row.missing === 1 ? "Atleta" : "Atletas"} (OVR ${row.rule.range.min}–${row.rule.range.max})`,
        description: `Você selecionou ${row.available} de ${row.required} atletas necessários nessa faixa (mín. ${row.rule.quantity} por clube para ${clubsCount} clubes). Adicione mais ${row.missing} na base ou ajuste a regra.${optRangeHint}`,
        targetSection: "step1-player-selector",
        targetOverallRange: [row.rule.range.min, row.rule.range.max],
        actionLabel: `Filtrar OVR ${row.rule.range.min}–${row.rule.range.max}`,
        secondarySection: "step1-overall-rules",
        secondaryActionLabel: "Editar Regra",
      });
    }
  } else if (
    hasMinClubs &&
    state.overallRules.length > 0 &&
    overallSlotsOverflow === 0 &&
    invalidOverallRows.length === 0 &&
    duplicateIdRuleIds.size === 0 &&
    overlappingRules.length === 0
  ) {
    checklist.push({
      id: "ovr-all-ok",
      code: "DRAFT_OVERALL_RULES_OK",
      messageKey: "draft.setup.overall_rules_ok",
      params: { rulesCount: state.overallRules.length },
      path: "overallRules",
      severity: "success",
      title: "Regras de Overall Atendidas",
      description: `Todas as ${state.overallRules.length} faixas configuradas são disjuntas e possuem atletas suficientes na pool selecionada.`,
    });
  }

  // 7. Pré-alocações como erro bloqueante (A04-04, T01-06)
  if (orphanedPreAllocations.length > 0) {
    const names = orphanedPreAllocations
      .map((item) => `${item.name} (${item.allocatedAt})`)
      .join(", ");
    checklist.push({
      id: "prealloc-orphaned",
      code: "DRAFT_PREALLOC_INACTIVE_CLUB",
      messageKey: "draft.setup.prealloc_inactive_club",
      params: { count: orphanedPreAllocations.length },
      path: "preAllocatedPlayers",
      severity: "error",
      title: "Pré-alocação em Clube Inativo",
      description: `${orphanedPreAllocations.length} atleta(s) vinculado(s) a clube(s) fora da seleção atual: ${names}. Reative o clube ou remova o vínculo.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Revisar Vínculos",
      secondarySection: "step1-club-selector",
      secondaryActionLabel: "Ativar Clubes",
    });
  }

  if (unpooledPreAllocations.length > 0) {
    const names = unpooledPreAllocations.map((item) => item.name).join(", ");
    checklist.push({
      id: "prealloc-outside-pool",
      code: "DRAFT_PREALLOC_OUTSIDE_POOL",
      messageKey: "draft.setup.prealloc_outside_pool",
      params: { count: unpooledPreAllocations.length },
      path: "preAllocatedPlayers",
      severity: "error",
      title: "Pré-alocado Fora da Base",
      description: `${unpooledPreAllocations.length} atleta(s) pré-alocado(s) não está(ão) selecionado(s) na pool: ${names}. Re-inclua na base ou remova o vínculo.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Revisar Vínculos",
      secondarySection: "step1-player-selector",
      secondaryActionLabel: "Revisar Pool",
    });
  }

  if (duplicatePreAllocationPlayerIds.length > 0) {
    checklist.push({
      id: "prealloc-duplicate-player",
      code: "DRAFT_PREALLOC_DUPLICATE_PLAYER",
      messageKey: "draft.setup.prealloc_duplicate_player",
      params: { count: duplicatePreAllocationPlayerIds.length },
      path: "preAllocatedPlayers",
      severity: "error",
      title: "Atleta Pré-alocado em Duplicidade",
      description: `${duplicatePreAllocationPlayerIds.length} atleta(s) aparecem mais de uma vez nas pré-alocações. Remova o vínculo duplicado.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Revisar Vínculos",
    });
  }

  // Regra Unificada DRF-OVR-01 / A04-08 / T01-06:
  // Usa sempre os atributos atuais do catálogo/pool e aplica Cota Mínima + Vagas Livres + Excedente Global (sem teto rígido).
  const positionLimitByCategory: Record<PositionCategory, number> = {
    GK: state.positionCounts.goalkeepers,
    DEF: state.positionCounts.defenders,
    MID: state.positionCounts.midfielders,
    FWD: state.positionCounts.forwards,
  };

  const poolFeasibilityInputs: FeasibilityPlayerInput[] = [];
  for (const player of selectedPlayers) {
    const cat = resolveDraftPositionCategory(player.position);
    if (!cat) continue;
    poolFeasibilityInputs.push({
      id: player.id,
      category: cat,
      overall: player.overall,
    });
  }

  const allocationsByClub = new Map<string, FeasibilityPlayerInput[]>();
  const clubLabelById = new Map<string, string>();
  const seenPreAllocatedPlayers = new Set<string>();

  for (const allocation of state.preAllocatedPlayers) {
    if (!selectedClubSet.has(allocation.allocatedClubId)) continue;
    if (seenPreAllocatedPlayers.has(allocation.playerId)) continue;
    const poolPlayer = selectedPlayerById.get(allocation.playerId);
    if (!poolPlayer) continue;
    const cat = resolveDraftPositionCategory(poolPlayer.position);
    if (!cat) continue;

    seenPreAllocatedPlayers.add(poolPlayer.id);
    clubLabelById.set(allocation.allocatedClubId, allocation.allocatedAt);
    const list = allocationsByClub.get(allocation.allocatedClubId) ?? [];
    list.push({
      id: poolPlayer.id,
      category: cat,
      overall: poolPlayer.overall,
    });
    allocationsByClub.set(allocation.allocatedClubId, list);
  }

  const selectedClubIdsList = Array.from(selectedClubSet);
  const preAllocQuotaViolations: string[] = [];

  for (const [clubId, clubPlayers] of allocationsByClub.entries()) {
    const clubName = clubLabelById.get(clubId) ?? "Clube";

    if (clubPlayers.length > totalPlayersPerClub) {
      preAllocQuotaViolations.push(
        `${clubName}: ${clubPlayers.length}/${totalPlayersPerClub} atletas no elenco`,
      );
    }

    const posCounts: Record<PositionCategory, number> = {
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };
    for (const player of clubPlayers) {
      posCounts[player.category] += 1;
    }

    for (const meta of POSITION_META) {
      if (posCounts[meta.category] > positionLimitByCategory[meta.category]) {
        preAllocQuotaViolations.push(
          `${clubName}: ${posCounts[meta.category]}/${positionLimitByCategory[meta.category]} ${meta.shortLabel}`,
        );
      }
    }

    if (
      hasMinClubs &&
      rulesStructure.valid &&
      overallSlotsOverflow === 0 &&
      state.overallRules.length > 0
    ) {
      const freeSlotsSnapshot = computeClubOverallFreeSlotsSnapshot({
        clubId,
        clubIds: selectedClubIdsList,
        totalSquadTarget: totalPlayersPerClub,
        overallRules: state.overallRules,
        pool: poolFeasibilityInputs,
        allocationsByClub,
      });

      if (freeSlotsSnapshot.freeOverallSlotsRemaining < 0) {
        preAllocQuotaViolations.push(
          `${clubName}: excede vagas livres de OVR (${freeSlotsSnapshot.freeOverallSlotsUsed}/${freeSlotsSnapshot.freeOverallSlotsTotal} usadas)`,
        );
      }
    }
  }

  // Proteção de excedente global da pool (DRF-OVR-01 / A04-08): garante sobra para demais clubes
  if (
    hasMinClubs &&
    rulesStructure.valid &&
    overallSlotsOverflow === 0 &&
    state.overallRules.length > 0 &&
    selectedClubIdsList.length > 0
  ) {
    const globalSnapshot = computeClubOverallFreeSlotsSnapshot({
      clubId: selectedClubIdsList[0]!,
      clubIds: selectedClubIdsList,
      totalSquadTarget: totalPlayersPerClub,
      overallRules: state.overallRules,
      pool: poolFeasibilityInputs,
      allocationsByClub,
    });

    for (const ruleSnap of globalSnapshot.rules) {
      if (ruleSnap.globalSurplusRemaining < 0 && ruleSnap.poolTotal >= ruleSnap.requiredPerClub * clubsCount) {
        preAllocQuotaViolations.push(
          `OVR ${ruleSnap.min}–${ruleSnap.max}: excedentes pré-alocados comprometem ${Math.abs(ruleSnap.globalSurplusRemaining)} vaga(s) dos demais clubes`,
        );
      }
    }
  }

  if (preAllocQuotaViolations.length > 0) {
    checklist.push({
      id: "prealloc-quota-exceeded",
      code: "DRAFT_PREALLOC_QUOTA_EXCEEDED",
      messageKey: "draft.setup.prealloc_quota_exceeded",
      params: { violationsCount: preAllocQuotaViolations.length },
      path: "preAllocatedPlayers",
      severity: "error",
      title: "Pré-alocações Excedem Cotas ou Vagas Livres",
      description: `Ajuste os vínculos diretos para preservar as cotas mínimas e o excedente global da pool: ${preAllocQuotaViolations.join("; ")}.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Ajustar Vínculos",
      secondarySection: "step1-squad-structure",
      secondaryActionLabel: "Ajustar Estrutura",
    });
  }

  // 8. Posições PES 6 inválidas na base
  if (invalidPositionPlayersCount > 0) {
    checklist.push({
      id: "pool-invalid-positions",
      code: "DRAFT_SETUP_INVALID_POSITIONS",
      messageKey: "draft.setup.invalid_positions",
      params: { count: invalidPositionPlayersCount },
      path: "selectedPlayerIds",
      severity: "error",
      title: "Atletas com Posição PES 6 Inválida",
      description: `${invalidPositionPlayersCount} atleta(s) selecionado(s) possuem posição não reconhecida pelo motor (GK, DEF, MID ou FWD). Remova-os da base para prosseguir.`,
      targetSection: "step1-player-selector",
      actionLabel: "Revisar Base",
    });
  }

  // 9. Validação conjunta 2D Posição × Faixas de Overall (DRF-VIA-02)
  const hasMarginalOrStructuralBlockers =
    !hasMinClubs ||
    hasInvalidSquadSize ||
    zeroSectors.length > 0 ||
    !rulesStructure.valid ||
    invalidOverallRows.length > 0 ||
    duplicateIdRuleIds.size > 0 ||
    overlappingRules.length > 0 ||
    invalidPositionPlayersCount > 0 ||
    missingPlayers > 0 ||
    shortagePositions.length > 0 ||
    shortageOverallRows.length > 0 ||
    overallSlotsOverflow > 0 ||
    orphanedPreAllocations.length > 0 ||
    unpooledPreAllocations.length > 0 ||
    duplicatePreAllocationPlayerIds.length > 0 ||
    preAllocQuotaViolations.length > 0;

  if (!hasMarginalOrStructuralBlockers && state.overallRules.length > 0) {
    const availablePool = poolFeasibilityInputs.filter(
      (player) => !seenPreAllocatedPlayers.has(player.id),
    );

    const clubDemands: FeasibilityClubDemand[] = selectedClubIdsList.map(
      (clubId) => {
        const prePlayers = allocationsByClub.get(clubId) ?? [];
        const prePos: Record<PositionCategory, number> = {
          GK: 0,
          DEF: 0,
          MID: 0,
          FWD: 0,
        };
        for (const p of prePlayers) {
          prePos[p.category] += 1;
        }
        const remPos: Record<PositionCategory, number> = {
          GK: Math.max(0, state.positionCounts.goalkeepers - prePos.GK),
          DEF: Math.max(0, state.positionCounts.defenders - prePos.DEF),
          MID: Math.max(0, state.positionCounts.midfielders - prePos.MID),
          FWD: Math.max(0, state.positionCounts.forwards - prePos.FWD),
        };
        const remRules: Record<string, number> = {};
        for (const rule of state.overallRules) {
          const already = prePlayers.filter(
            (p) => p.overall >= rule.range.min && p.overall <= rule.range.max,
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
      overallRules: state.overallRules,
    });

    if (!jointFeasibility.feasible) {
      for (let i = checklist.length - 1; i >= 0; i -= 1) {
        if (
          checklist[i]?.id === "pos-all-ok" ||
          checklist[i]?.id === "ovr-all-ok"
        ) {
          checklist.splice(i, 1);
        }
      }

      const blockingRule = jointFeasibility.blockingRule;
      const blockingPosMeta = jointFeasibility.blockingCategory
        ? POSITION_META.find(
            (meta) => meta.category === jointFeasibility.blockingCategory,
          )
        : null;

      const detail =
        blockingRule && blockingPosMeta
          ? `Mesmo com totais isolados suficientes, a pool não possui combinação válida para fechar ${blockingPosMeta.label} junto com a faixa OVR ${blockingRule.range.min}–${blockingRule.range.max} em todos os ${clubsCount} clubes. Ajuste as faixas de OVR ou adicione atletas dessa combinação na base.`
          : blockingRule
            ? `A distribuição de posições na pool impede cumprir a faixa OVR ${blockingRule.range.min}–${blockingRule.range.max} junto com as cotas posicionais nos ${clubsCount} clubes. Ajuste as faixas ou amplie a base.`
            : `As cotas de posição e as faixas de Overall configuradas não possuem combinação válida simultânea na pool selecionada para os ${clubsCount} clubes.`;

      checklist.push({
        id: "ovr-pos-joint-infeasible",
        code: "DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE",
        messageKey: "draft.setup.position_overall_joint_infeasible",
        params: {
          clubsCount,
          blockingCategory: jointFeasibility.blockingCategory ?? "",
          ruleMin: blockingRule?.range.min ?? 0,
          ruleMax: blockingRule?.range.max ?? 0,
        },
        path: "overallRules",
        severity: "error",
        title: "Combinação Posição × Faixa de OVR Inviável",
        description: detail,
        targetSection: "step1-overall-rules",
        actionLabel: "Revisar Faixas de OVR",
        secondarySection: "step1-player-selector",
        secondaryActionLabel: "Ajustar Base",
        targetPositionFilter: jointFeasibility.blockingCategory ?? undefined,
        targetOverallRange: blockingRule
          ? [blockingRule.range.min, blockingRule.range.max]
          : undefined,
      });
    }
  }

  const blockingErrorsCount = checklist.filter(
    (item) => item.severity === "error",
  ).length;
  const warningsCount = checklist.filter(
    (item) => item.severity === "warning",
  ).length;

  return {
    clubsCount,
    totalPlayersPerClub,
    requiredTotalForDraft,
    totalSelectedPlayers,
    missingPlayers,
    surplusPlayers,
    totalOverallSlotsPerClub,
    freeOverallSlotsPerClub,
    overallSlotsOverflow,
    catalogOvrBounds,
    incompatibleOverallRuleIds,
    positionRows,
    overallRows,
    orphanedPreAllocations,
    unpooledPreAllocations,
    duplicatePreAllocationPlayerIds,
    blockingErrorsCount,
    warningsCount,
    isValid: blockingErrorsCount === 0,
    checklist,
  };
}
