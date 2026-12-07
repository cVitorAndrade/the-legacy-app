import type {
  CompetitionReference,
  CupConfig,
  CupEntryStage,
  CupQualificationRule,
  LeagueConfig,
} from "./types";

export type StandingsZoneKind =
  | "champion"
  | "promotion"
  | "cup_primary"
  | "cup_secondary"
  | "promotion_playoff"
  | "maintenance"
  | "relegation_playoff"
  | "relegation";

export type StandingsSlotInfo = {
  position: number;
  kind: StandingsZoneKind;
  zoneName: string;
  description: string;
};

export type ZoneLegendEntry = {
  key: string;
  kind: StandingsZoneKind;
  label: string;
  range: string;
};

export type DerivedLeagueCupQualification = {
  cupId: string;
  cupName: string;
  cupColor: string;
  kind: "positions" | "all_clubs";
  visualTier: "cup_primary" | "cup_secondary";
  positionFrom: number;
  positionTo: number;
  slotsCount: number;
  rangeLabel: string;
};

export type CupRuleBreakdownItem = {
  ruleId: string;
  sourceName: string;
  color: string;
  rawSlots: number;
  slots: number;
  duplicateSlots: number;
  detail: string;
  entryStage: CupEntryStage;
  hasMissingSource: boolean;
  hasPositionOverflow: boolean;
};

export type CupFlowTargetStageId = "initial" | "knockout_bye";

export type CupFlowEdge = {
  id: string;
  ruleId: string;
  sourceId: string;
  sourceName: string;
  sourceBadge: string;
  sourceColor: string;
  targetStageId: CupFlowTargetStageId;
  targetStageLabel: string;
  slotsCount: number;
  rawSlotsCount: number;
  duplicateSlotsCount: number;
  positionsLabel: string;
  compactPositionsLabel: string;
  detailText: string;
  viaAllFederation: boolean;
  hasIssue: boolean;
  issueReason?: string;
};

export type CupFlowSourceNode = {
  id: string;
  name: string;
  badge: string;
  color: string;
  totalClubsLabel: string;
  edges: CupFlowEdge[];
};

export type CupFlowStageNode = {
  id: CupFlowTargetStageId;
  title: string;
  subtitle: string;
  incomingSlots: number;
  accentKind: "groups" | "league" | "knockout";
};

export type ValidationSeverity = "success" | "warning" | "error" | "info";

export type CompetitionTabKey =
  | "general"
  | "zones"
  | "qualification"
  | "schedule";

export type ValidationTarget = {
  competitionId: string;
  label: string;
  tab?: CompetitionTabKey;
};

export type CompetitionValidationItem = {
  id: string;
  severity: ValidationSeverity;
  title: string;
  description: string;
  targets?: ValidationTarget[];
};

export type CompetitionsValidationSummary = {
  isValid: boolean;
  totalLeagues: number;
  totalCups: number;
  totalClubs: number;
  errorCount: number;
  warningCount: number;
  items: CompetitionValidationItem[];
};

export function isPowerOfTwo(n: number): boolean {
  return n >= 2 && (n & (n - 1)) === 0;
}

export function calculateKnockoutPhases(slots: number): number {
  if (slots < 2) return 0;
  return Math.ceil(Math.log2(slots));
}

export function getKnockoutStageName(slots: number): string {
  if (slots <= 2) return "Final";
  if (slots <= 4) return "Semifinais";
  if (slots <= 8) return "Quartas de Final";
  if (slots <= 16) return "Oitavas de Final";
  if (slots <= 32) return "16-avos de Final";
  return "32-avos de Final";
}

export function calculateTotalRounds(
  clubsCount: number,
  format: LeagueConfig["format"],
): number {
  if (clubsCount < 2) return 0;
  const effectiveTeams = clubsCount % 2 === 0 ? clubsCount : clubsCount + 1;
  const singleTurnRounds = effectiveTeams - 1;
  return format === "round_trip" ? singleTurnRounds * 2 : singleTurnRounds;
}

export function formatPositionRange(start: number, end: number): string {
  if (start > end) return "—";
  if (start === end) return `${start}º`;
  return `${start}º ao ${end}º`;
}

export function buildCompetitionReferences(
  leagues: LeagueConfig[],
  cups: CupConfig[],
): CompetitionReference[] {
  const leagueRefs: CompetitionReference[] = leagues.map((league) => ({
    id: league.id,
    name: league.name.trim() || `${league.divisionLevel}ª Divisão`,
    kind: "league",
    color: league.color,
    clubsCount: league.clubsCount,
    badgeLabel: `${league.divisionLevel}ª Div.`,
  }));

  const cupRefs: CompetitionReference[] = cups.map((cup) => ({
    id: cup.id,
    name: cup.name.trim() || "Copa sem nome",
    kind: "cup",
    color: cup.color,
    clubsCount: cup.totalSlots,
    badgeLabel: "Copa",
  }));

  return [...leagueRefs, ...cupRefs];
}

export function getDerivedLeagueCupQualifications(
  league: LeagueConfig,
  cups: CupConfig[],
): DerivedLeagueCupQualification[] {
  const rawEntries: Omit<DerivedLeagueCupQualification, "visualTier">[] = [];

  for (const cup of cups) {
    const cupName = cup.name.trim() || "Copa";
    const coveredByAll = cup.qualificationRules.some(
      (rule) =>
        (rule.sourceType === "league_all" &&
          rule.sourceCompetitionId === league.id) ||
        rule.sourceType === "all_federation",
    );

    if (coveredByAll) {
      rawEntries.push({
        cupId: cup.id,
        cupName,
        cupColor: cup.color,
        kind: "all_clubs",
        positionFrom: 1,
        positionTo: league.clubsCount,
        slotsCount: league.clubsCount,
        rangeLabel: `Todos • 1º ao ${league.clubsCount}º`,
      });
      continue;
    }

    const coveredPositions = new Set<number>();
    for (const rule of cup.qualificationRules) {
      if (
        rule.sourceType === "league_positions" &&
        rule.sourceCompetitionId === league.id &&
        rule.slotsCount > 0
      ) {
        const start = Math.max(1, rule.positionFrom);
        const end = Math.min(league.clubsCount, start + rule.slotsCount - 1);
        for (let pos = start; pos <= end; pos++) {
          coveredPositions.add(pos);
        }
      }
    }

    if (coveredPositions.size === 0) continue;

    const sorted = Array.from(coveredPositions).sort((a, b) => a - b);
    let rangeStart = sorted[0] ?? 1;
    let prev = rangeStart;

    for (let i = 1; i <= sorted.length; i++) {
      const current = sorted[i];
      if (current !== undefined && current === prev + 1) {
        prev = current;
        continue;
      }

      rawEntries.push({
        cupId: cup.id,
        cupName,
        cupColor: cup.color,
        kind: "positions",
        positionFrom: rangeStart,
        positionTo: prev,
        slotsCount: prev - rangeStart + 1,
        rangeLabel: formatPositionRange(rangeStart, prev),
      });

      if (current !== undefined) {
        rangeStart = current;
        prev = current;
      }
    }
  }

  // Regras posicionais específicas têm prioridade visual sobre "todos os clubes"
  rawEntries.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "positions" ? -1 : 1;
    return a.positionFrom - b.positionFrom;
  });

  const cupTierMap = new Map<string, "cup_primary" | "cup_secondary">();
  let nextCupOrder = 0;

  return rawEntries.map((entry) => {
    let visualTier = cupTierMap.get(entry.cupId);
    if (!visualTier) {
      visualTier = nextCupOrder === 0 ? "cup_primary" : "cup_secondary";
      cupTierMap.set(entry.cupId, visualTier);
      nextCupOrder += 1;
    }
    return {
      ...entry,
      visualTier,
    };
  });
}

function makeLeagueClubKey(leagueId: string, pos: number): string {
  return `league:${leagueId}:pos:${pos}`;
}

function collectRuleClubKeys(
  rule: CupQualificationRule,
  leagues: LeagueConfig[],
  cups: CupConfig[],
  currentCupId?: string,
): string[] {
  switch (rule.sourceType) {
    case "all_federation": {
      const keys: string[] = [];
      for (const league of leagues) {
        for (let pos = 1; pos <= league.clubsCount; pos++) {
          keys.push(makeLeagueClubKey(league.id, pos));
        }
      }
      return keys;
    }
    case "league_all": {
      const league = leagues.find((l) => l.id === rule.sourceCompetitionId);
      if (!league) return [];
      const keys: string[] = [];
      for (let pos = 1; pos <= league.clubsCount; pos++) {
        keys.push(makeLeagueClubKey(league.id, pos));
      }
      return keys;
    }
    case "league_positions": {
      const league = leagues.find((l) => l.id === rule.sourceCompetitionId);
      if (!league) return [];
      const start = Math.max(1, rule.positionFrom);
      const count = Math.max(0, rule.slotsCount);
      const end = Math.min(league.clubsCount, start + count - 1);
      const keys: string[] = [];
      for (let pos = start; pos <= end; pos++) {
        keys.push(makeLeagueClubKey(league.id, pos));
      }
      return keys;
    }
    case "cup_champion": {
      const refCup = cups.find(
        (c) => c.id === rule.sourceCompetitionId && c.id !== currentCupId,
      );
      if (!refCup) return [];
      const count = Math.max(1, Math.min(2, rule.slotsCount));
      const keys: string[] = [];
      for (let rank = 1; rank <= count; rank++) {
        keys.push(`cup:${refCup.id}:rank:${rank}`);
      }
      return keys;
    }
    case "manual_invite": {
      const count = Math.max(0, rule.slotsCount);
      const keys: string[] = [];
      for (let i = 1; i <= count; i++) {
        keys.push(`manual:${rule.id}:${i}`);
      }
      return keys;
    }
  }
}

export function resolveRuleSlotsCount(
  rule: CupQualificationRule,
  leagues: LeagueConfig[],
  cups: CupConfig[],
  currentCupId?: string,
): number {
  return collectRuleClubKeys(rule, leagues, cups, currentCupId).length;
}

export function computeCupQualificationSummary(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
) {
  const claimedClubKeys = new Set<string>();

  const breakdown: CupRuleBreakdownItem[] = cup.qualificationRules.map(
    (rule) => {
      const clubKeys = collectRuleClubKeys(rule, leagues, cups, cup.id);
      const rawSlots = clubKeys.length;
      let effectiveSlots = 0;

      for (const key of clubKeys) {
        if (!claimedClubKeys.has(key)) {
          claimedClubKeys.add(key);
          effectiveSlots += 1;
        }
      }

      const duplicateSlots = rawSlots - effectiveSlots;
      const league = leagues.find((l) => l.id === rule.sourceCompetitionId);
      const refCup = cups.find(
        (c) => c.id === rule.sourceCompetitionId && c.id !== cup.id,
      );

      let sourceName = "Federação";
      let color = cup.color;
      let detail = "";
      let hasMissingSource = false;
      let hasPositionOverflow = false;

      switch (rule.sourceType) {
        case "league_all":
          hasMissingSource = !league;
          sourceName = league?.name.trim() || "Liga não selecionada";
          color = league?.color ?? "var(--primary)";
          detail = league ? "Todos os clubes" : "Selecione uma liga";
          break;
        case "league_positions": {
          hasMissingSource = !league;
          sourceName = league?.name.trim() || "Liga não selecionada";
          color = league?.color ?? "var(--primary)";
          const endPos = rule.positionFrom + Math.max(1, rule.slotsCount) - 1;
          hasPositionOverflow = Boolean(league && endPos > league.clubsCount);
          detail = league
            ? formatPositionRange(rule.positionFrom, endPos)
            : "Selecione uma liga";
          break;
        }
        case "cup_champion":
          hasMissingSource = !refCup;
          sourceName = refCup?.name.trim() || "Copa não selecionada";
          color = refCup?.color ?? "var(--secondary)";
          detail = refCup
            ? rawSlots > 1
              ? "Campeão e Vice"
              : "Campeão"
            : "Selecione uma copa";
          break;
        case "all_federation":
          sourceName = "Toda a Federação";
          color = "var(--quaternary)";
          detail = "Todas as divisões";
          break;
        case "manual_invite":
          sourceName = "Convite / Vaga Livre";
          color = "var(--serie-1)";
          detail = "Definição manual";
          break;
      }

      return {
        ruleId: rule.id,
        sourceName,
        color,
        rawSlots,
        slots: effectiveSlots,
        duplicateSlots,
        detail,
        entryStage: rule.entryStage,
        hasMissingSource,
        hasPositionOverflow,
      };
    },
  );

  const allocatedSlots = claimedClubKeys.size;
  const totalDuplicateSlots = breakdown.reduce(
    (sum, item) => sum + item.duplicateSlots,
    0,
  );
  const remainingSlots = Math.max(0, cup.totalSlots - allocatedSlots);
  const overflowSlots = Math.max(0, allocatedSlots - cup.totalSlots);

  return {
    breakdown,
    allocatedSlots,
    totalDuplicateSlots,
    remainingSlots,
    overflowSlots,
    hasMissingSource: breakdown.some((b) => b.hasMissingSource),
    hasPositionOverflow: breakdown.some((b) => b.hasPositionOverflow),
    hasDuplicateLeaguePositions: totalDuplicateSlots > 0,
    isExactMatch: allocatedSlots === cup.totalSlots && cup.totalSlots > 0,
  };
}

export function buildCupRelationFlow(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
): {
  sourceNodes: CupFlowSourceNode[];
  stageNodes: CupFlowStageNode[];
  edges: CupFlowEdge[];
  summary: ReturnType<typeof computeCupQualificationSummary>;
} {
  const summary = computeCupQualificationSummary(cup, leagues, cups);
  const hasByeEntry = cup.qualificationRules.some(
    (rule) => rule.entryStage === "knockout_bye",
  );

  const initialStageMeta: Omit<CupFlowStageNode, "incomingSlots"> =
    cup.cupFormat === "groups_knockout"
      ? {
          id: "initial",
          title: "Fase de Grupos",
          subtitle: `${cup.groupsCount} grupos • ${cup.advancePerGroup} por grupo avançam`,
          accentKind: "groups",
        }
      : cup.cupFormat === "league_knockout"
        ? {
            id: "initial",
            title: "Fase de Pontos Corridos",
            subtitle: `Tabela única • Top ${cup.leagueStageQualifiers} vão ao mata-mata`,
            accentKind: "league",
          }
        : {
            id: "initial",
            title: `Mata-mata (${getKnockoutStageName(cup.totalSlots)})`,
            subtitle:
              cup.knockoutLegs === "two_legs"
                ? "Eliminação direta • Ida e Volta"
                : "Eliminação direta • Jogo Único",
            accentKind: "knockout",
          };

  const byeStageMeta: Omit<CupFlowStageNode, "incomingSlots"> = {
    id: "knockout_bye",
    title:
      cup.cupFormat === "knockout"
        ? "Mata-mata • Fase Avançada"
        : "Mata-mata Direto",
    subtitle: "Pré-classificados (entram direto nas eliminatórias)",
    accentKind: "knockout",
  };

  const sourceMap = new Map<string, CupFlowSourceNode>();
  const allEdges: CupFlowEdge[] = [];
  const claimedKeys = new Set<string>();

  const ensureSourceNode = (node: Omit<CupFlowSourceNode, "edges">) => {
    const existing = sourceMap.get(node.id);
    if (existing) return existing;
    const created: CupFlowSourceNode = { ...node, edges: [] };
    sourceMap.set(node.id, created);
    return created;
  };

  const getTargetLabel = (stageId: CupFlowTargetStageId) =>
    stageId === "knockout_bye" ? byeStageMeta.title : initialStageMeta.title;

  cup.qualificationRules.forEach((rule, index) => {
    const targetStageId: CupFlowTargetStageId = rule.entryStage;
    const targetStageLabel = getTargetLabel(targetStageId);

    if (rule.sourceType === "all_federation") {
      leagues.forEach((league) => {
        let effective = 0;
        for (let pos = 1; pos <= league.clubsCount; pos++) {
          const key = makeLeagueClubKey(league.id, pos);
          if (!claimedKeys.has(key)) {
            claimedKeys.add(key);
            effective += 1;
          }
        }
        const duplicates = league.clubsCount - effective;
        const leagueName = league.name.trim() || `${league.divisionLevel}ª Divisão`;
        const node = ensureSourceNode({
          id: `league-${league.id}`,
          name: leagueName,
          badge: `${league.divisionLevel}ª Divisão`,
          color: league.color,
          totalClubsLabel: `${league.clubsCount} clubes`,
        });

        const issueReason =
          duplicates > 0
            ? `${duplicates} vaga(s) sobreposta(s) com outra regra`
            : undefined;

        const edge: CupFlowEdge = {
          id: `${rule.id}-${league.id}`,
          ruleId: rule.id,
          sourceId: node.id,
          sourceName: leagueName,
          sourceBadge: `${league.divisionLevel}ª Divisão`,
          sourceColor: league.color,
          targetStageId,
          targetStageLabel,
          slotsCount: effective,
          rawSlotsCount: league.clubsCount,
          duplicateSlotsCount: duplicates,
          positionsLabel: `1º ao ${league.clubsCount}º (Todos)`,
          compactPositionsLabel: "Todos",
          detailText:
            duplicates > 0
              ? `Regra #${index + 1} (Toda a Federação): ${effective} vaga(s) única(s) de ${leagueName} entram em ${targetStageLabel} (${duplicates} já incluída(s) por outra regra).`
              : `Regra #${index + 1} (Toda a Federação): todos os ${effective} clubes da ${leagueName} entram em ${targetStageLabel}.`,
          viaAllFederation: true,
          hasIssue: Boolean(issueReason),
          issueReason,
        };

        node.edges.push(edge);
        allEdges.push(edge);
      });
      return;
    }

    const breakdownItem = summary.breakdown[index];
    const clubKeys = collectRuleClubKeys(rule, leagues, cups, cup.id);
    let effective = 0;
    for (const key of clubKeys) {
      if (!claimedKeys.has(key)) {
        claimedKeys.add(key);
        effective += 1;
      }
    }
    const duplicates = clubKeys.length - effective;

    if (rule.sourceType === "league_all" || rule.sourceType === "league_positions") {
      const league = leagues.find((l) => l.id === rule.sourceCompetitionId);
      const sourceId = league ? `league-${league.id}` : `missing-${rule.id}`;
      const sourceName =
        league?.name.trim() ||
        (league ? `${league.divisionLevel}ª Divisão` : "Liga não selecionada");
      const sourceBadge = league ? `${league.divisionLevel}ª Divisão` : "Pendente";
      const sourceColor = league?.color ?? "var(--destructive)";

      const node = ensureSourceNode({
        id: sourceId,
        name: sourceName,
        badge: sourceBadge,
        color: sourceColor,
        totalClubsLabel: league ? `${league.clubsCount} clubes` : "Sem origem",
      });

      const endPos =
        rule.sourceType === "league_all"
          ? (league?.clubsCount ?? 0)
          : rule.positionFrom + Math.max(1, rule.slotsCount) - 1;
      const rangeStr = formatPositionRange(
        rule.sourceType === "league_all" ? 1 : rule.positionFrom,
        endPos,
      );

      const issueReason = breakdownItem?.hasMissingSource
        ? "Liga de origem não selecionada"
        : breakdownItem?.hasPositionOverflow
          ? `Posições (${rangeStr}) excedem os ${league?.clubsCount ?? 0} clubes da liga`
          : duplicates > 0
            ? `${duplicates} vaga(s) sobreposta(s) com outra regra`
            : undefined;

      const edge: CupFlowEdge = {
        id: rule.id,
        ruleId: rule.id,
        sourceId: node.id,
        sourceName,
        sourceBadge,
        sourceColor,
        targetStageId,
        targetStageLabel,
        slotsCount: effective,
        rawSlotsCount: clubKeys.length,
        duplicateSlotsCount: duplicates,
        positionsLabel: !league
          ? "Sem origem"
          : rule.sourceType === "league_all"
            ? `Todos (1º ao ${league.clubsCount}º)`
            : rangeStr,
        compactPositionsLabel: !league
          ? "Sem origem"
          : rule.sourceType === "league_all"
            ? "Todos"
            : rangeStr,
        detailText: !league
          ? `Regra #${index + 1}: selecione uma liga de origem.`
          : duplicates > 0
            ? `Regra #${index + 1}: ${effective} vaga(s) única(s) da ${sourceName} (${rule.sourceType === "league_all" ? "todos os clubes" : `posições ${rangeStr}`}) vão para ${targetStageLabel} (${duplicates} sobreposta(s)).`
            : `Regra #${index + 1}: ${effective} clube(s) da ${sourceName} (${rule.sourceType === "league_all" ? "todos os clubes" : `posições ${rangeStr}`}) vão para ${targetStageLabel}.`,
        viaAllFederation: false,
        hasIssue: Boolean(issueReason),
        issueReason,
      };

      node.edges.push(edge);
      allEdges.push(edge);
      return;
    }

    if (rule.sourceType === "cup_champion") {
      const refCup = cups.find(
        (c) => c.id === rule.sourceCompetitionId && c.id !== cup.id,
      );
      const sourceId = refCup ? `cup-${refCup.id}` : `missing-cup-${rule.id}`;
      const sourceName = refCup?.name.trim() || "Copa não selecionada";
      const sourceColor = refCup?.color ?? "var(--secondary)";

      const node = ensureSourceNode({
        id: sourceId,
        name: sourceName,
        badge: "Copa",
        color: sourceColor,
        totalClubsLabel: refCup ? `${refCup.totalSlots} clubes` : "Sem origem",
      });

      const posLabel = !refCup
        ? "Sem origem"
        : clubKeys.length > 1
          ? "Campeão e Vice"
          : "Campeão";

      const issueReason = breakdownItem?.hasMissingSource
        ? "Copa de origem não selecionada"
        : duplicates > 0
          ? `${duplicates} vaga(s) sobreposta(s) com outra regra`
          : undefined;

      const edge: CupFlowEdge = {
        id: rule.id,
        ruleId: rule.id,
        sourceId: node.id,
        sourceName,
        sourceBadge: "Copa",
        sourceColor,
        targetStageId,
        targetStageLabel,
        slotsCount: effective,
        rawSlotsCount: clubKeys.length,
        duplicateSlotsCount: duplicates,
        positionsLabel: posLabel,
        compactPositionsLabel: posLabel,
        detailText: refCup
          ? `Regra #${index + 1}: ${posLabel} da ${sourceName} entra em ${targetStageLabel}.`
          : `Regra #${index + 1}: selecione uma copa de origem.`,
        viaAllFederation: false,
        hasIssue: Boolean(issueReason),
        issueReason,
      };

      node.edges.push(edge);
      allEdges.push(edge);
      return;
    }

    const node = ensureSourceNode({
      id: "manual-invite",
      name: "Convite / Vaga Livre",
      badge: "Organizador",
      color: "var(--serie-1)",
      totalClubsLabel: "Definição manual",
    });

    const edge: CupFlowEdge = {
      id: rule.id,
      ruleId: rule.id,
      sourceId: node.id,
      sourceName: "Convite / Vaga Livre",
      sourceBadge: "Organizador",
      sourceColor: "var(--serie-1)",
      targetStageId,
      targetStageLabel,
      slotsCount: effective,
      rawSlotsCount: clubKeys.length,
      duplicateSlotsCount: 0,
      positionsLabel: "Convite direto",
      compactPositionsLabel: "Convite",
      detailText: `Regra #${index + 1}: ${effective} vaga(s) por convite direto entram em ${targetStageLabel}.`,
      viaAllFederation: false,
      hasIssue: false,
    };

    node.edges.push(edge);
    allEdges.push(edge);
  });

  const initialIncoming = allEdges
    .filter((edge) => edge.targetStageId === "initial")
    .reduce((sum, edge) => sum + edge.slotsCount, 0);

  const byeIncoming = allEdges
    .filter((edge) => edge.targetStageId === "knockout_bye")
    .reduce((sum, edge) => sum + edge.slotsCount, 0);

  const stageNodes: CupFlowStageNode[] = [
    { ...initialStageMeta, incomingSlots: initialIncoming },
    ...(hasByeEntry
      ? [{ ...byeStageMeta, incomingSlots: byeIncoming }]
      : []),
  ];

  return {
    sourceNodes: Array.from(sourceMap.values()),
    stageNodes,
    edges: allEdges,
    summary,
  };
}

export function getCupCriticalIssues(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
  precomputedSummary?: ReturnType<typeof computeCupQualificationSummary>,
): CompetitionValidationItem[] {
  const issues: CompetitionValidationItem[] = [];
  const cupName = cup.name.trim() || "Copa sem nome";
  const summary =
    precomputedSummary ?? computeCupQualificationSummary(cup, leagues, cups);

  const cupGeneralTarget: ValidationTarget[] = [
    { competitionId: cup.id, label: cupName, tab: "general" },
  ];
  const cupQualificationTarget: ValidationTarget[] = [
    { competitionId: cup.id, label: cupName, tab: "qualification" },
  ];

  if (
    cup.name.trim().length < 2 ||
    cup.name.trim().length > 60 ||
    cup.acronym.trim().length < 2 ||
    cup.acronym.trim().length > 10
  ) {
    issues.push({
      id: `cup-identity-${cup.id}`,
      severity: "error",
      title: `${cupName}: Identidade Inválida`,
      description:
        "Informe nome (2 a 60 caracteres) e sigla (2 a 10 caracteres).",
      targets: cupGeneralTarget,
    });
  }

  if (cup.qualificationRules.length === 0) {
    issues.push({
      id: `cup-no-rules-${cup.id}`,
      severity: "error",
      title: `${cupName}: Sem Classificação`,
      description:
        "Defina de quais competições e quantos clubes se classificam para esta copa.",
      targets: cupQualificationTarget,
    });
  }

  if (summary.hasMissingSource) {
    issues.push({
      id: `cup-missing-source-${cup.id}`,
      severity: "error",
      title: `${cupName}: Origem Não Selecionada`,
      description:
        "Uma ou mais regras de classificação estão sem competição de origem vinculada.",
      targets: cupQualificationTarget,
    });
  }

  if (summary.hasPositionOverflow) {
    issues.push({
      id: `cup-pos-overflow-${cup.id}`,
      severity: "error",
      title: `${cupName}: Posição Fora da Tabela`,
      description:
        "Uma regra de classificação seleciona posições maiores do que o total de clubes da liga de origem.",
      targets: cupQualificationTarget,
    });
  }

  if (summary.hasDuplicateLeaguePositions) {
    issues.push({
      id: `cup-dup-positions-${cup.id}`,
      severity: "error",
      title: `${cupName}: Regras Sobrepostas`,
      description: `${summary.totalDuplicateSlots} vaga(s) duplicada(s) entre regras foram desconsideradas; remova ou ajuste a regra redundante.`,
      targets: cupQualificationTarget,
    });
  }

  if (summary.overflowSlots > 0) {
    issues.push({
      id: `cup-overflow-${cup.id}`,
      severity: "error",
      title: `${cupName}: Excesso de Vagas`,
      description: `As regras somam ${summary.allocatedSlots} clubes únicos, mas a copa suporta ${cup.totalSlots}.`,
      targets: cupQualificationTarget,
    });
  }

  if (cup.cupFormat === "groups_knockout") {
    const teamsPerGroup = Math.floor(
      cup.totalSlots / Math.max(1, cup.groupsCount),
    );
    if (cup.advancePerGroup >= teamsPerGroup) {
      issues.push({
        id: `cup-advance-invalid-${cup.id}`,
        severity: "error",
        title: `${cupName}: Classificados por Grupo`,
        description:
          "O número de classificados por grupo precisa ser menor que o total de clubes em cada grupo.",
        targets: cupGeneralTarget,
      });
    }
  }

  if (
    cup.cupFormat === "league_knockout" &&
    cup.leagueStageQualifiers >= cup.totalSlots
  ) {
    issues.push({
      id: `cup-league-ko-${cup.id}`,
      severity: "error",
      title: `${cupName}: Classificados ao Mata-mata`,
      description:
        "A quantidade de classificados ao mata-mata deve ser menor que o total de participantes da copa.",
      targets: cupGeneralTarget,
    });
  }

  return issues;
}

export function computeStandingsSlots(
  league: LeagueConfig,
  cups: CupConfig[],
): {
  slots: StandingsSlotInfo[];
  legend: ZoneLegendEntry[];
  hasZoneOverflow: boolean;
  derivedCups: DerivedLeagueCupQualification[];
} {
  const total = Math.max(2, league.clubsCount);
  const isTopDivision = league.divisionLevel === 1;
  const derivedCups = getDerivedLeagueCupQualifications(league, cups);

  const promotionCount = isTopDivision ? 0 : Math.max(0, league.promotionSlots);
  const promotionPlayoffCount = isTopDivision
    ? 0
    : Math.max(0, league.promotionPlayoffSlots);
  const relegationCount = Math.max(0, league.relegationSlots);
  const relegationPlayoffCount = Math.max(0, league.relegationPlayoffSlots);

  const upperBoundary = Math.max(
    1,
    isTopDivision ? 1 : promotionCount + promotionPlayoffCount,
  );
  const lowerBoundary = relegationCount + relegationPlayoffCount;
  const hasZoneOverflow = upperBoundary + lowerBoundary > total;

  const relegationStart = total - relegationCount + 1;
  const relegationPlayoffStart = relegationStart - relegationPlayoffCount;
  const championPromotes = !isTopDivision && promotionCount > 0;

  const slots: StandingsSlotInfo[] = Array.from({ length: total }, (_, idx) => {
    const pos = idx + 1;
    const matchingCups = derivedCups.filter(
      (item) => pos >= item.positionFrom && pos <= item.positionTo,
    );
    const primaryCupMatch = matchingCups[0];
    const matchingCupNames = Array.from(
      new Set(matchingCups.map((item) => item.cupName)),
    );
    const cupSuffix =
      matchingCupNames.length > 0
        ? ` Também garante vaga em: ${matchingCupNames.join(", ")}.`
        : "";

    if (relegationCount > 0 && pos >= relegationStart) {
      return {
        position: pos,
        kind: "relegation",
        zoneName: "Rebaixamento Direto",
        description: `Queda para a divisão inferior na próxima temporada.${cupSuffix}`,
      };
    }

    if (
      relegationPlayoffCount > 0 &&
      pos >= relegationPlayoffStart &&
      pos < relegationStart
    ) {
      return {
        position: pos,
        kind: "relegation_playoff",
        zoneName: "Playoff de Permanência",
        description: `Disputa repescagem para garantir permanência na divisão atual.${cupSuffix}`,
      };
    }

    if (pos === 1) {
      return {
        position: pos,
        kind: "champion",
        zoneName: championPromotes ? "Campeão & Acesso" : "Campeão",
        description: isTopDivision
          ? `Premiação máxima e título da divisão de elite.${cupSuffix}`
          : championPromotes
            ? `Título da divisão com acesso direto à divisão superior.${cupSuffix}`
            : `Título da divisão na temporada atual.${cupSuffix}`,
      };
    }

    if (!isTopDivision && pos <= promotionCount) {
      return {
        position: pos,
        kind: "promotion",
        zoneName:
          matchingCupNames.length > 0
            ? `Acesso & ${matchingCupNames[0]}`
            : "Acesso Direto",
        description: `Garante subida direta para a divisão superior na próxima temporada.${cupSuffix}`,
      };
    }

    if (
      !isTopDivision &&
      promotionPlayoffCount > 0 &&
      pos > promotionCount &&
      pos <= promotionCount + promotionPlayoffCount
    ) {
      return {
        position: pos,
        kind: "promotion_playoff",
        zoneName:
          matchingCupNames.length > 0
            ? `Playoff & ${matchingCupNames[0]}`
            : "Playoff de Acesso",
        description: `Classificação para a repescagem valendo vaga na divisão superior.${cupSuffix}`,
      };
    }

    if (primaryCupMatch) {
      return {
        position: pos,
        kind: primaryCupMatch.visualTier,
        zoneName:
          matchingCupNames.length > 1
            ? `Vagas: ${matchingCupNames.join(" + ")}`
            : `Vaga: ${primaryCupMatch.cupName}`,
        description:
          primaryCupMatch.kind === "all_clubs"
            ? `Todos os clubes da divisão participam de ${matchingCupNames.join(" e ")} (sincronizado pela regra da copa).`
            : `Acesso direto à disputa de ${matchingCupNames.join(" e ")} (sincronizado pela regra da copa).`,
      };
    }

    return {
      position: pos,
      kind: "maintenance",
      zoneName: "Manutenção",
      description:
        "Garante a permanência na divisão atual para a próxima temporada.",
    };
  });

  const legend: ZoneLegendEntry[] = [];

  const pushStaticRange = (kind: StandingsZoneKind, label: string) => {
    const matching = slots.filter((s) => s.kind === kind);
    if (matching.length === 0) return;
    const first = matching[0];
    const last = matching[matching.length - 1];
    if (!first || !last) return;
    legend.push({
      key: kind,
      kind,
      label,
      range: formatPositionRange(first.position, last.position),
    });
  };

  pushStaticRange(
    "champion",
    championPromotes ? "Campeão & Acesso" : "Campeão",
  );
  pushStaticRange("promotion", "Acesso Direto");

  for (const cupQual of derivedCups) {
    legend.push({
      key: `cup-${cupQual.cupId}-${cupQual.kind}-${cupQual.positionFrom}-${cupQual.positionTo}`,
      kind: cupQual.visualTier,
      label: cupQual.cupName,
      range: cupQual.rangeLabel,
    });
  }

  pushStaticRange("promotion_playoff", "Playoff");
  pushStaticRange("maintenance", "Manutenção");
  pushStaticRange("relegation_playoff", "Playoff Permanência");
  pushStaticRange("relegation", "Rebaixamento");

  return { slots, legend, hasZoneOverflow, derivedCups };
}

export function validateCompetitions(
  leagues: LeagueConfig[],
  cups: CupConfig[],
): CompetitionsValidationSummary {
  const items: CompetitionValidationItem[] = [];
  const totalLeagues = leagues.length;
  const totalCups = cups.length;
  const totalClubs = leagues.reduce((acc, l) => acc + l.clubsCount, 0);

  if (totalLeagues === 0) {
    items.push({
      id: "no-leagues",
      severity: "error",
      title: "Nenhuma Liga Criada",
      description:
        "Crie pelo menos uma liga para estruturar a temporada da federação.",
    });
  }

  const missingLeagueIdentity = leagues.filter(
    (l) =>
      l.name.trim().length < 2 ||
      l.name.trim().length > 60 ||
      l.acronym.trim().length < 2 ||
      l.acronym.trim().length > 10,
  );
  if (missingLeagueIdentity.length > 0) {
    items.push({
      id: "missing-league-identity",
      severity: "error",
      title: "Identidade de Liga Inválida",
      description: `${missingLeagueIdentity.length} liga(s) precisam de nome (2 a 60 caracteres) e sigla (2 a 10 caracteres).`,
      targets: missingLeagueIdentity.map((l) => ({
        competitionId: l.id,
        label: l.name.trim() || `${l.divisionLevel}ª Divisão`,
        tab: "general",
      })),
    });
  }

  const overflowLeagues = leagues.filter(
    (l) => computeStandingsSlots(l, cups).hasZoneOverflow,
  );
  if (overflowLeagues.length > 0) {
    const names = overflowLeagues
      .map((l) => l.name.trim() || `${l.divisionLevel}ª Divisão`)
      .join(", ");
    items.push({
      id: "zone-overflow",
      severity: "error",
      title: "Sobreposição de Zonas",
      description: `As vagas configuradas excedem o total de clubes em: ${names}.`,
      targets: overflowLeagues.map((l) => ({
        competitionId: l.id,
        label: l.name.trim() || `${l.divisionLevel}ª Divisão`,
        tab: "zones",
      })),
    });
  }

  const invalidLeaguePlayoffs = leagues.filter(
    (l) =>
      l.leagueFormat === "points_knockout" &&
      l.playoffQualifiers > l.clubsCount,
  );
  if (invalidLeaguePlayoffs.length > 0) {
    items.push({
      id: "league-playoff-overflow",
      severity: "error",
      title: "Mata-mata Maior que a Liga",
      description:
        "O número de classificados ao mata-mata excede o total de clubes da liga.",
      targets: invalidLeaguePlayoffs.map((l) => ({
        competitionId: l.id,
        label: l.name.trim() || `${l.divisionLevel}ª Divisão`,
        tab: "general",
      })),
    });
  }

  for (const cup of cups) {
    const cupName = cup.name.trim() || "Copa sem nome";
    const summary = computeCupQualificationSummary(cup, leagues, cups);
    const criticalCupIssues = getCupCriticalIssues(cup, leagues, cups, summary);
    items.push(...criticalCupIssues);

    if (
      cup.qualificationRules.length > 0 &&
      summary.remainingSlots > 0 &&
      summary.overflowSlots === 0
    ) {
      items.push({
        id: `cup-missing-slots-${cup.id}`,
        severity: "warning",
        title: `${cupName}: Vagas em Aberto`,
        description: `Faltam distribuir ${summary.remainingSlots} de ${cup.totalSlots} vagas nas regras de classificação.`,
        targets: [
          { competitionId: cup.id, label: cupName, tab: "qualification" },
        ],
      });
    }

    if (cup.cupFormat === "groups_knockout") {
      if (cup.totalSlots % cup.groupsCount !== 0) {
        items.push({
          id: `cup-groups-uneven-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Grupos Desiguais`,
          description: `${cup.totalSlots} clubes divididos em ${cup.groupsCount} grupos gera grupos com quantidades diferentes.`,
          targets: [{ competitionId: cup.id, label: cupName, tab: "general" }],
        });
      }
      const knockoutTotal = cup.groupsCount * cup.advancePerGroup;
      if (!isPowerOfTwo(knockoutTotal)) {
        items.push({
          id: `cup-ko-bracket-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Chave de Mata-mata`,
          description: `${knockoutTotal} classificados não forma potência de 2 (4, 8, 16, 32); será necessária fase preliminar ou melhores terceiros.`,
          targets: [{ competitionId: cup.id, label: cupName, tab: "general" }],
        });
      }
    }

    if (cup.cupFormat === "knockout" && !isPowerOfTwo(cup.totalSlots)) {
      items.push({
        id: `cup-ko-power2-${cup.id}`,
        severity: "warning",
        title: `${cupName}: Fase Preliminar`,
        description: `${cup.totalSlots} participantes no mata-mata direto exige fase prévia ou byes até fechar potência de 2.`,
        targets: [{ competitionId: cup.id, label: cupName, tab: "general" }],
      });
    }
  }

  const sortedByDivision = [...leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  let pyramidMismatchFound = false;

  for (let i = 0; i < sortedByDivision.length - 1; i++) {
    const upper = sortedByDivision[i];
    const lower = sortedByDivision[i + 1];
    if (!upper || !lower) continue;

    if (upper.relegationSlots !== lower.promotionSlots) {
      pyramidMismatchFound = true;
      const upperLabel = upper.name.trim() || `${upper.divisionLevel}ª Divisão`;
      const lowerLabel = lower.name.trim() || `${lower.divisionLevel}ª Divisão`;
      items.push({
        id: `pyramid-mismatch-${upper.id}-${lower.id}`,
        severity: "warning",
        title: "Divergência na Pirâmide",
        description: `${upperLabel} rebaixa ${upper.relegationSlots} clube(s), mas ${lowerLabel} promove ${lower.promotionSlots}.`,
        targets: [
          { competitionId: upper.id, label: upperLabel, tab: "zones" },
          { competitionId: lower.id, label: lowerLabel, tab: "zones" },
        ],
      });
    }
  }

  if (sortedByDivision.length > 1 && !pyramidMismatchFound) {
    items.push({
      id: "pyramid-balanced",
      severity: "info",
      title: "Pirâmide Equilibrada",
      description:
        "Acesso e rebaixamento entre divisões adjacentes estão perfeitamente alinhados.",
    });
  }

  const oddClubLeagues = leagues.filter((l) => l.clubsCount % 2 !== 0);
  if (oddClubLeagues.length > 0) {
    const names = oddClubLeagues
      .map((l) => l.name.trim() || `${l.divisionLevel}ª Divisão`)
      .join(", ");
    items.push({
      id: "odd-clubs",
      severity: "warning",
      title: "Clubes Ímpares Detectados",
      description: `${names} possui número ímpar de clubes; haverá 1 folga por rodada.`,
      targets: oddClubLeagues.map((l) => ({
        competitionId: l.id,
        label: l.name.trim() || `${l.divisionLevel}ª Divisão`,
        tab: "general",
      })),
    });
  }

  const errorCount = items.filter((i) => i.severity === "error").length;
  const warningCount = items.filter((i) => i.severity === "warning").length;

  if (errorCount === 0 && totalLeagues > 0) {
    items.unshift({
      id: "competitions-ok",
      severity: "success",
      title: "Estrutura Validada",
      description:
        "Todas as ligas e copas passaram nas verificações críticas de formato e classificação.",
    });
  }

  return {
    isValid: errorCount === 0,
    totalLeagues,
    totalCups,
    totalClubs,
    errorCount,
    warningCount,
    items,
  };
}
