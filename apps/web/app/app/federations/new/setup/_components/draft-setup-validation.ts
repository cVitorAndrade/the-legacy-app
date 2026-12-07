import type { PositionCategory } from "../../../../../../types/players";
import {
  checkInitialDraftSetupFeasibility,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
} from "../../../_shared/draft-feasibility-solver";
import { resolveDraftPositionCategory } from "../../draft/_components/draft-types";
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
  status: "shortage" | "exact" | "healthy";
};

export type OverallRuleValidationRow = {
  rule: OverallDistributionRule;
  required: number;
  available: number;
  missing: number;
  surplus: number;
  coveragePct: number;
  isValid: boolean;
  hasOverlap: boolean;
};

export type DraftChecklistItem = {
  id: string;
  code?: string;
  messageKey?: string;
  params?: Record<string, string | number>;
  path?: string;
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
  overallSlotsOverflow: number;
  positionRows: PositionValidationRow[];
  overallRows: OverallRuleValidationRow[];
  orphanedPreAllocations: PreAllocatedPlayer[];
  blockingErrorsCount: number;
  warningsCount: number;
  isValid: boolean;
  checklist: DraftChecklistItem[];
};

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
    positionsHint: "SW, CB, SB, WB, LB, RB",
  },
  {
    category: "MID",
    field: "midfielders",
    label: "Meio-campistas",
    singularLabel: "Meio-campista",
    shortLabel: "MID",
    positionsHint: "DM, CM, SM, AM, DMF, CMF, AMF",
  },
  {
    category: "FWD",
    field: "forwards",
    label: "Atacantes",
    singularLabel: "Atacante",
    shortLabel: "FWD",
    positionsHint: "WF, LWF, RWF, SS, CF",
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
>;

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

  const clubsCount = selectedClubSet.size;
  const totalPlayersPerClub =
    state.positionCounts.goalkeepers +
    state.positionCounts.defenders +
    state.positionCounts.midfielders +
    state.positionCounts.forwards;

  const requiredTotalForDraft = totalPlayersPerClub * clubsCount;
  const totalSelectedPlayers = selectedPlayers.length;
  const missingPlayers = Math.max(
    0,
    requiredTotalForDraft - totalSelectedPlayers,
  );
  const surplusPlayers = Math.max(
    0,
    totalSelectedPlayers - requiredTotalForDraft,
  );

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
    const missing = Math.max(0, required - available);
    const surplus = Math.max(0, available - required);
    const coveragePct =
      required === 0
        ? 100
        : Math.min(100, Math.round((available / required) * 100));

    let status: PositionValidationRow["status"] = "healthy";
    if (missing > 0) {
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
    (sum, rule) => sum + rule.quantity,
    0,
  );
  const overallSlotsOverflow = Math.max(
    0,
    totalOverallSlotsPerClub - totalPlayersPerClub,
  );

  const overallRows: OverallRuleValidationRow[] = state.overallRules.map(
    (rule) => {
      const required = rule.quantity * clubsCount;
      const available = selectedPlayers.filter(
        (player) =>
          player.overall >= rule.range.min && player.overall <= rule.range.max,
      ).length;
      const missing = Math.max(0, required - available);
      const surplus = Math.max(0, available - required);
      const coveragePct =
        required === 0
          ? 100
          : Math.min(100, Math.round((available / required) * 100));
      const hasOverlap = state.overallRules.some(
        (other) =>
          other.id !== rule.id &&
          doOverallRangesOverlap(rule.range, other.range),
      );

      return {
        rule,
        required,
        available,
        missing,
        surplus,
        coveragePct,
        isValid: missing === 0,
        hasOverlap,
      };
    },
  );

  const orphanedPreAllocations = state.preAllocatedPlayers.filter(
    (allocation) => !selectedClubSet.has(allocation.allocatedClubId),
  );

  const checklist: DraftChecklistItem[] = [];

  if (state.optStatus === "error") {
    checklist.push({
      id: "opt-error",
      severity: "error",
      title: "Falha no Option File",
      description:
        "O arquivo selecionado não é um Option File válido do PES 6 (KONAMI-WIN32PES6OPT).",
      targetSection: "step1-opt-upload",
      actionLabel: "Corrigir Option File",
    });
  } else if (state.optStatus === "completed") {
    checklist.push({
      id: "opt-ready",
      severity: "success",
      title: "Option File Sincronizado",
      description: `Base carregada a partir de ${state.optFileName ?? "KONAMI-WIN32PES6OPT"}.`,
    });
  } else if (allPlayers.length === 0) {
    checklist.push({
      id: "opt-missing",
      severity: "info",
      title: "Option File Necessário",
      description:
        "Nenhum catálogo padrão está carregado no servidor. Importe seu KONAMI-WIN32PES6OPT (.opt, .psu ou .xps) acima para carregar clubes e atletas reais.",
      targetSection: "step1-opt-upload",
      actionLabel: "Importar OPT",
    });
  } else {
    checklist.push({
      id: "opt-demo",
      severity: "info",
      title: "Base Padrão em Uso",
      description:
        "Você pode testar o setup com o catálogo padrão ou importar o seu KONAMI-WIN32PES6OPT acima.",
      targetSection: "step1-opt-upload",
      actionLabel: "Importar OPT",
    });
  }

  if (clubsCount < MIN_CLUBS_REQUIRED) {
    checklist.push({
      id: "clubs-min",
      severity: "error",
      title: "Clubes Insuficientes",
      description: `Selecione pelo menos ${MIN_CLUBS_REQUIRED} clubes participantes para estruturar a federação.`,
      targetSection: "step1-club-selector",
      actionLabel: "Selecionar Clubes",
    });
  }

  if (
    totalPlayersPerClub < MIN_PLAYERS_PER_CLUB ||
    totalPlayersPerClub > MAX_PLAYERS_PER_CLUB
  ) {
    checklist.push({
      id: "squad-size",
      severity: "error",
      title: "Tamanho de Elenco Inválido",
      description: `O elenco por equipe deve ter entre ${MIN_PLAYERS_PER_CLUB} e ${MAX_PLAYERS_PER_CLUB} atletas.`,
      targetSection: "step1-squad-structure",
      actionLabel: "Ajustar Estrutura",
    });
  }

  if (clubsCount >= MIN_CLUBS_REQUIRED) {
    if (missingPlayers > 0) {
      checklist.push({
        id: "pool-capacity-error",
        severity: "error",
        title: `${missingPlayers === 1 ? "Falta" : "Faltam"} ${missingPlayers} ${missingPlayers === 1 ? "Jogador" : "Jogadores"} na Base`,
        description: `Você selecionou ${totalSelectedPlayers} de ${requiredTotalForDraft} jogadores necessários (${totalPlayersPerClub} por clube para ${clubsCount} clubes). Adicione mais ${missingPlayers} para liberar o sorteio.`,
        targetSection: "step1-player-selector",
        actionLabel: "Selecionar Jogadores",
      });
    } else if (surplusPlayers < RECOMMENDED_AUCTION_SURPLUS) {
      checklist.push({
        id: "pool-surplus-low",
        severity: "warning",
        title: "Poucos Jogadores Extras para Leilão",
        description: `Os ${requiredTotalForDraft} atletas do sorteio estão garantidos, mas sobram apenas ${surplusPlayers} para o mercado. Recomendamos deixar pelo menos ${RECOMMENDED_AUCTION_SURPLUS} extras.`,
        targetSection: "step1-player-selector",
        actionLabel: "Adicionar Excedentes",
      });
    } else {
      checklist.push({
        id: "pool-capacity-ok",
        severity: "success",
        title: "Draft & Mercado Garantidos",
        description: `A base cobre as ${requiredTotalForDraft} vagas do sorteio e ainda deixa ${surplusPlayers} jogadores livres para o leilão.`,
      });
    }
  }

  const shortagePositions = positionRows.filter(
    (row) => row.status === "shortage",
  );
  if (shortagePositions.length > 0 && clubsCount >= MIN_CLUBS_REQUIRED) {
    for (const row of shortagePositions) {
      const roleName =
        row.missing === 1 ? row.singularLabel : row.label;
      checklist.push({
        id: `pos-shortage-${row.category}`,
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
  } else if (clubsCount >= MIN_CLUBS_REQUIRED) {
    checklist.push({
      id: "pos-all-ok",
      severity: "success",
      title: "Equilíbrio Posicional Validado",
      description:
        "Todas as quatro linhas táticas (GK, DEF, MID e FWD) possuem atletas suficientes na base para preencher os elencos.",
    });
  }

  if (overallSlotsOverflow > 0) {
    checklist.push({
      id: "ovr-overflow",
      severity: "error",
      title: "Cotas de Overall Excedem o Elenco",
      description: `As regras somam ${totalOverallSlotsPerClub} vagas por clube, mas o elenco permite no máximo ${totalPlayersPerClub}. Reduza ${overallSlotsOverflow} ${overallSlotsOverflow === 1 ? "vaga" : "vagas"}.`,
      targetSection: "step1-overall-rules",
      actionLabel: "Revisar Regras de OVR",
      secondarySection: "step1-squad-structure",
      secondaryActionLabel: "Aumentar Elenco",
    });
  }

  const overlappingRules = overallRows.filter((row) => row.hasOverlap);
  if (overlappingRules.length > 0) {
    checklist.push({
      id: "ovr-overlap",
      severity: "warning",
      title: "Faixas de Overall Sobrepostas",
      description:
        "Existem regras de Overall com intervalos que se cruzam. Isso pode causar disputa pelos mesmos atletas durante o sorteio.",
      targetSection: "step1-overall-rules",
      actionLabel: "Ajustar Faixas",
    });
  }

  const shortageOverallRows = overallRows.filter((row) => !row.isValid);
  if (shortageOverallRows.length > 0 && clubsCount >= MIN_CLUBS_REQUIRED) {
    for (const row of shortageOverallRows) {
      checklist.push({
        id: `ovr-shortage-${row.rule.id}`,
        severity: "error",
        title: `${row.missing === 1 ? "Falta" : "Faltam"} ${row.missing} ${row.missing === 1 ? "Atleta" : "Atletas"} (OVR ${row.rule.range.min}–${row.rule.range.max})`,
        description: `Você selecionou ${row.available} de ${row.required} atletas necessários nessa faixa (${row.rule.quantity} por clube para ${clubsCount} clubes). Adicione mais ${row.missing} na base ou ajuste a regra.`,
        targetSection: "step1-player-selector",
        targetOverallRange: [row.rule.range.min, row.rule.range.max],
        actionLabel: `Filtrar OVR ${row.rule.range.min}–${row.rule.range.max}`,
        secondarySection: "step1-overall-rules",
        secondaryActionLabel: "Editar Regra",
      });
    }
  } else if (
    state.overallRules.length > 0 &&
    overallSlotsOverflow === 0 &&
    clubsCount >= MIN_CLUBS_REQUIRED
  ) {
    checklist.push({
      id: "ovr-all-ok",
      severity: "success",
      title: "Regras de Overall Atendidas",
      description: `Todas as ${state.overallRules.length} faixas configuradas possuem atletas suficientes na pool selecionada.`,
    });
  }

  if (orphanedPreAllocations.length > 0) {
    const names = orphanedPreAllocations
      .map((item) => `${item.name} (${item.allocatedAt})`)
      .join(", ");
    checklist.push({
      id: "prealloc-orphaned",
      severity: "warning",
      title: "Pré-alocação em Clube Inativo",
      description: `${orphanedPreAllocations.length} atleta(s) vinculado(s) a clube(s) fora da seleção atual: ${names}.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Revisar Vínculos",
      secondarySection: "step1-club-selector",
      secondaryActionLabel: "Ativar Clubes",
    });
  }

  const activePreAllocations = state.preAllocatedPlayers.filter((allocation) =>
    selectedClubSet.has(allocation.allocatedClubId),
  );

  const unpooledPreAllocations = activePreAllocations.filter(
    (allocation) => !selectedPlayerSet.has(allocation.playerId),
  );
  if (unpooledPreAllocations.length > 0) {
    const names = unpooledPreAllocations.map((item) => item.name).join(", ");
    checklist.push({
      id: "prealloc-outside-pool",
      severity: "warning",
      title: "Pré-alocado Fora da Base",
      description: `${unpooledPreAllocations.length} atleta(s) pré-alocado(s) não está(ão) selecionado(s) na pool: ${names}.`,
      targetSection: "step1-player-selector",
      actionLabel: "Revisar Pool",
      secondarySection: "step1-pre-allocations",
      secondaryActionLabel: "Revisar Vínculos",
    });
  }

  const positionLimitByCategory: Record<PositionCategory, number> = {
    GK: state.positionCounts.goalkeepers,
    DEF: state.positionCounts.defenders,
    MID: state.positionCounts.midfielders,
    FWD: state.positionCounts.forwards,
  };

  const preAllocationsByClub = new Map<string, PreAllocatedPlayer[]>();
  for (const allocation of activePreAllocations) {
    const clubList = preAllocationsByClub.get(allocation.allocatedClubId) ?? [];
    clubList.push(allocation);
    preAllocationsByClub.set(allocation.allocatedClubId, clubList);
  }

  const preAllocQuotaViolations: string[] = [];
  for (const clubAllocations of preAllocationsByClub.values()) {
    const clubName = clubAllocations[0]?.allocatedAt ?? "Clube";
    const posCounts: Record<PositionCategory, number> = {
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };

    for (const item of clubAllocations) {
      const primaryPos = item.positions[0];
      if (!primaryPos) continue;
      const resolvedCat = resolveDraftPositionCategory(primaryPos);
      if (resolvedCat) {
        posCounts[resolvedCat] += 1;
      }
    }

    for (const meta of POSITION_META) {
      if (posCounts[meta.category] > positionLimitByCategory[meta.category]) {
        preAllocQuotaViolations.push(
          `${clubName}: ${posCounts[meta.category]}/${positionLimitByCategory[meta.category]} ${meta.shortLabel}`,
        );
      }
    }

    for (const rule of state.overallRules) {
      const inRangeCount = clubAllocations.filter(
        (item) =>
          item.overall >= rule.range.min && item.overall <= rule.range.max,
      ).length;
      if (inRangeCount > rule.quantity) {
        preAllocQuotaViolations.push(
          `${clubName}: ${inRangeCount}/${rule.quantity} em OVR ${rule.range.min}–${rule.range.max}`,
        );
      }
    }
  }

  if (preAllocQuotaViolations.length > 0) {
    checklist.push({
      id: "prealloc-quota-exceeded",
      severity: "error",
      title: "Pré-alocações Excedem Cotas",
      description: `Alguns clubes possuem mais atletas pré-alocados do que as regras atuais permitem: ${preAllocQuotaViolations.join("; ")}.`,
      targetSection: "step1-pre-allocations",
      actionLabel: "Ajustar Vínculos",
      secondarySection: "step1-squad-structure",
      secondaryActionLabel: "Ajustar Estrutura",
    });
  }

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

  // Validação conjunta Posição × Faixas de Overall (impede combinações matematicamente impossíveis)
  const hasInvalidOverallRule = state.overallRules.some(
    (rule) => rule.range.min > rule.range.max || rule.quantity <= 0,
  );
  const hasInvalidSquadSize =
    totalPlayersPerClub < MIN_PLAYERS_PER_CLUB ||
    totalPlayersPerClub > MAX_PLAYERS_PER_CLUB;
  const hasMarginalShortages =
    clubsCount < MIN_CLUBS_REQUIRED ||
    hasInvalidSquadSize ||
    hasInvalidOverallRule ||
    invalidPositionPlayersCount > 0 ||
    missingPlayers > 0 ||
    shortagePositions.length > 0 ||
    shortageOverallRows.length > 0 ||
    overallSlotsOverflow > 0 ||
    preAllocQuotaViolations.length > 0;

  if (!hasMarginalShortages && state.overallRules.length > 0) {
    const preAllocPlayerIds = new Set<string>();
    const prePosByClub = new Map<string, Record<PositionCategory, number>>();
    const preOvrByClub = new Map<string, number[]>();

    for (const allocation of activePreAllocations) {
      if (preAllocPlayerIds.has(allocation.playerId)) continue;
      const poolPlayer = selectedPlayerById.get(allocation.playerId);
      if (!poolPlayer) continue;
      const cat = resolveDraftPositionCategory(poolPlayer.position);
      if (!cat) continue;

      preAllocPlayerIds.add(poolPlayer.id);
      const clubPos = prePosByClub.get(allocation.allocatedClubId) ?? {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      clubPos[cat] += 1;
      prePosByClub.set(allocation.allocatedClubId, clubPos);

      const clubOvrs = preOvrByClub.get(allocation.allocatedClubId) ?? [];
      clubOvrs.push(poolPlayer.overall);
      preOvrByClub.set(allocation.allocatedClubId, clubOvrs);
    }

    const availablePool: FeasibilityPlayerInput[] = [];
    for (const player of selectedPlayers) {
      if (preAllocPlayerIds.has(player.id)) continue;
      const cat = resolveDraftPositionCategory(player.position);
      if (!cat) continue;
      availablePool.push({
        id: player.id,
        category: cat,
        overall: player.overall,
      });
    }

    const clubDemands: FeasibilityClubDemand[] = Array.from(
      selectedClubSet,
    ).map((clubId) => {
      const prePos = prePosByClub.get(clubId) ?? {
        GK: 0,
        DEF: 0,
        MID: 0,
        FWD: 0,
      };
      const preOvrs = preOvrByClub.get(clubId) ?? [];
      const remPos: Record<PositionCategory, number> = {
        GK: Math.max(0, state.positionCounts.goalkeepers - prePos.GK),
        DEF: Math.max(0, state.positionCounts.defenders - prePos.DEF),
        MID: Math.max(0, state.positionCounts.midfielders - prePos.MID),
        FWD: Math.max(0, state.positionCounts.forwards - prePos.FWD),
      };
      const remRules: Record<string, number> = {};
      for (const rule of state.overallRules) {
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
    });

    const jointFeasibility = checkInitialDraftSetupFeasibility({
      availablePool,
      clubs: clubDemands,
      overallRules: state.overallRules,
    });

    if (!jointFeasibility.feasible) {
      // Remove badges de sucesso isolados para evitar mensagem contraditória no checklist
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
    overallSlotsOverflow,
    positionRows,
    overallRows,
    orphanedPreAllocations,
    blockingErrorsCount,
    warningsCount,
    isValid: blockingErrorsCount === 0,
    checklist,
  };
}
