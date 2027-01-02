import {
  COMPETITION_ACRONYM_MAX_LENGTH,
  COMPETITION_ACRONYM_MIN_LENGTH,
  COMPETITION_NAME_MAX_LENGTH,
  COMPETITION_NAME_MIN_LENGTH,
  DEFAULT_FEDERATION_TIMEZONE,
  HEX_COLOR_PATTERN,
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_CUPS,
  MAX_DIVISIONS,
  MAX_QUALIFICATION_RULES_PER_CUP,
  MAX_ROUND_DURATION_DAYS,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_ROUND_DURATION_DAYS,
  POINTS_KNOCKOUT_MIN_CLUBS,
  POINTS_KNOCKOUT_QUALIFIER_OPTIONS,
  WEEKDAYS,
  calculateCupStage1TotalRounds,
  calculateCupTotalCycles,
  calculateLeagueTotalCycles,
  calculateLeagueTotalRounds,
  computeDivisionBounds,
  evaluateCupMissingOrigins,
  getEffectiveCupKnockoutSlots,
  isSingleCycleCompetition,
  isStrictUtcIsoDateTime,
  isValidIanaTimezone,
  validateCompetitionsDag,
  validateDivisionPyramid,
  validatePointsScoring,
  validateTiebreakers,
  type CupMissingOriginsEvaluation,
} from "@repo/contracts";
import {
  MISSING_ORIGIN_CONTINGENCY_LABELS,
  getActiveTiebreakerIds,
  type CompetitionReference,
  type CupConfig,
  type CupEntryStage,
  type CupQualificationRule,
  type LeagueConfig,
  type ScheduleSettings,
} from "./types";

export type StandingsZoneKind =
  | "champion"
  | "knockout_qualifiers"
  | "promotion"
  | "cup_primary"
  | "cup_secondary"
  | "maintenance"
  | "relegation";

export type StandingsSlotInfo = {
  position: number;
  kind: StandingsZoneKind;
  zoneName: string;
  description: string;
  /** Cor customizada da copa quando a posição representa vaga em copa (`A05-14`). */
  customColor?: string;
};

export type ZoneLegendEntry = {
  key: string;
  kind: StandingsZoneKind;
  label: string;
  range: string;
  customColor?: string;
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
  hasOverflow: boolean;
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
  /** ID do elemento DOM para rolar e focar diretamente dentro da aba (`CMP-QLF-02`). */
  focusElementId?: string;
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
  step1ClubsCount: number | null;
  clubsMatchStep1: boolean;
  errorCount: number;
  warningCount: number;
  items: CompetitionValidationItem[];
};

export interface ValidateCompetitionsOptions {
  readonly step1ClubIds?: readonly string[];
  readonly timezone?: string;
  readonly now?: Date;
}

export { evaluateCupMissingOrigins, type CupMissingOriginsEvaluation };

const VALID_WEEKDAY_SET = new Set<string>(WEEKDAYS);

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
  return calculateLeagueTotalRounds(clubsCount, format);
}

export function formatPositionRange(start: number, end: number): string {
  if (start > end) return "—";
  if (start === end) return `${start}º`;
  return `${start}º ao ${end}º`;
}

export function getCupStage1RoundsCount(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
): number | null {
  if (cup.cupFormat === "knockout") {
    return null;
  }
  const summary = computeCupQualificationSummary(cup, leagues, cups);
  const initialSlots =
    summary.initialStageSlots > 0
      ? summary.initialStageSlots
      : Math.max(0, cup.totalSlots - summary.byeStageSlots);

  return calculateCupStage1TotalRounds({
    cupFormat: cup.cupFormat,
    initialStageSlots: initialSlots,
    groupsCount: cup.groupsCount,
    groupStageMatchFormat: cup.groupStageMatchFormat,
  });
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
    roundsCount: calculateLeagueTotalRounds(league.clubsCount, league.format),
  }));

  const cupRefs: CompetitionReference[] = cups.map((cup) => ({
    id: cup.id,
    name: cup.name.trim() || "Copa sem nome",
    kind: "cup",
    color: cup.color,
    clubsCount: cup.totalSlots,
    badgeLabel: "Copa",
    roundsCount: getCupStage1RoundsCount(cup, leagues, cups),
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
        hasOverflow: false,
      });
      continue;
    }

    const coveredPositions = new Set<number>();
    let cupRuleOverflow = false;
    for (const rule of cup.qualificationRules) {
      if (
        rule.sourceType === "league_positions" &&
        rule.sourceCompetitionId === league.id &&
        rule.slotsCount > 0
      ) {
        const start = Math.max(1, rule.positionFrom);
        const rawEnd = start + rule.slotsCount - 1;
        if (rawEnd > league.clubsCount) {
          cupRuleOverflow = true;
        }
        const end = Math.min(league.clubsCount, rawEnd);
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
        hasOverflow: cupRuleOverflow,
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
  const hasAllFederationRule = cup.qualificationRules.some(
    (rule) => rule.sourceType === "all_federation",
  );
  const hasInvalidAllFederationCombination =
    hasAllFederationRule && cup.qualificationRules.length > 1;
  const hasInvalidByeInDirectKnockout =
    cup.cupFormat === "knockout" &&
    cup.qualificationRules.some((rule) => rule.entryStage === "knockout_bye");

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
          detail = "Definição manual (/standings)";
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
        entryStage:
          cup.cupFormat === "knockout" ? "initial" : rule.entryStage,
        hasMissingSource,
        hasPositionOverflow,
      };
    },
  );

  const initialStageSlots = breakdown
    .filter((item) => item.entryStage === "initial")
    .reduce((sum, item) => sum + item.slots, 0);
  const byeStageSlots =
    cup.cupFormat === "knockout"
      ? 0
      : breakdown
          .filter((item) => item.entryStage === "knockout_bye")
          .reduce((sum, item) => sum + item.slots, 0);

  const allocatedSlots = claimedClubKeys.size;
  const totalDuplicateSlots = breakdown.reduce(
    (sum, item) => sum + item.duplicateSlots,
    0,
  );
  const remainingSlots = Math.max(0, cup.totalSlots - allocatedSlots);
  const overflowSlots = Math.max(0, allocatedSlots - cup.totalSlots);

  return {
    breakdown,
    initialStageSlots,
    byeStageSlots,
    allocatedSlots,
    totalDuplicateSlots,
    remainingSlots,
    overflowSlots,
    hasMissingSource: breakdown.some((b) => b.hasMissingSource),
    hasPositionOverflow: breakdown.some((b) => b.hasPositionOverflow),
    hasDuplicateLeaguePositions: totalDuplicateSlots > 0,
    hasInvalidAllFederationCombination,
    hasInvalidByeInDirectKnockout,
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
  const isTwoStageCup = cup.cupFormat !== "knockout";
  const hasByeEntry =
    isTwoStageCup &&
    cup.qualificationRules.some((rule) => rule.entryStage === "knockout_bye");

  const effectiveKnockoutLegs =
    cup.cupFormat === "knockout" && cup.totalSlots <= 2
      ? cup.finalLegs
      : cup.knockoutLegs;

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
              effectiveKnockoutLegs === "two_legs"
                ? "Eliminação direta • Ida e Volta"
                : "Eliminação direta • Jogo Único",
            accentKind: "knockout",
          };

  const byeStageMeta: Omit<CupFlowStageNode, "incomingSlots"> = {
    id: "knockout_bye",
    title: "Mata-mata Direto (Bye)",
    subtitle: "Pré-classificados (entram direto na fase eliminatória)",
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
    const targetStageId: CupFlowTargetStageId =
      isTwoStageCup && rule.entryStage === "knockout_bye"
        ? "knockout_bye"
        : "initial";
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
        const leagueName =
          league.name.trim() || `${league.divisionLevel}ª Divisão`;
        const node = ensureSourceNode({
          id: `league-${league.id}`,
          name: leagueName,
          badge: `${league.divisionLevel}ª Divisão`,
          color: league.color,
          totalClubsLabel: `${league.clubsCount} clubes`,
        });

        const issueReason = summary.hasInvalidAllFederationCombination
          ? '"Todos da Federação" não pode ser combinado com outra regra'
          : duplicates > 0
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

    if (
      rule.sourceType === "league_all" ||
      rule.sourceType === "league_positions"
    ) {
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
      detailText: `Regra #${index + 1}: ${effective} vaga(s) por convite direto entram em ${targetStageLabel} (definidos em /standings).`,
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

/**
 * Regra: CMP-CAL-02, PLT-TIM-01 (A07-01, A07-03, A07-06, A07-07)
 * Valida integralmente os parâmetros de calendário de uma Liga ou Copa.
 */
export function validateCompetitionSchedule(params: {
  competitionId: string;
  competitionName: string;
  settings: ScheduleSettings;
  allReferences: readonly CompetitionReference[];
  totalCycles?: number;
  now?: Date;
}): CompetitionValidationItem[] {
  const {
    competitionId,
    competitionName,
    settings,
    allReferences,
    totalCycles,
    now,
  } = params;
  const issues: CompetitionValidationItem[] = [];
  const target: ValidationTarget[] = [
    { competitionId, label: competitionName, tab: "schedule" },
  ];
  const isSingleCycle =
    totalCycles !== undefined && isSingleCycleCompetition(totalCycles);

  const otherRefsById = new Map<string, CompetitionReference>();
  for (const ref of allReferences) {
    if (ref.id !== competitionId) {
      otherRefsById.set(ref.id, ref);
    }
  }

  if (settings.startTrigger === "date") {
    const rawDate = settings.startDateTime.trim();
    if (!rawDate) {
      issues.push({
        id: `schedule-date-missing-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Data de Início Obrigatória`,
        description:
          'Informe data e hora válidas ou altere o gatilho de início para "Manual".',
        targets: target,
      });
    } else if (!isStrictUtcIsoDateTime(rawDate)) {
      issues.push({
        id: `schedule-date-invalid-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Data de Início Inválida`,
        description:
          "A data de início deve ser convertida em formato ISO-8601 UTC válido.",
        targets: target,
      });
    } else {
      const referenceNowMs = (now ?? new Date()).getTime();
      const startMs = Date.parse(rawDate);
      if (startMs < referenceNowMs) {
        issues.push({
          id: `schedule-date-past-${competitionId}`,
          severity: "error",
          title: `${competitionName}: Data de Início no Passado`,
          description:
            'Agende uma data e hora futura (mesmo dia permitido se no futuro) ou use início "Manual".',
          targets: target,
        });
      }
    }
  }

  if (settings.startTrigger === "after_round") {
    const refId = settings.startReferenceCompetitionId.trim();
    const ref = refId && refId !== "none" ? otherRefsById.get(refId) : undefined;
    if (!ref) {
      issues.push({
        id: `schedule-after-round-ref-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Competição de Referência Obrigatória`,
        description:
          'Selecione uma liga ou copa com fase de rodadas para o gatilho "Após Rodada X".',
        targets: target,
      });
    } else if (ref.roundsCount === null || ref.roundsCount < 2) {
      issues.push({
        id: `schedule-after-round-unsupported-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Referência Sem Fase por Rodadas`,
        description: `${ref.name} não possui fase classificatória com rodadas suficientes para disparar "Após Rodada X". Use "Após Encerramento" ou escolha uma liga/copa com grupos.`,
        targets: target,
      });
    } else {
      const maxAllowedRound = ref.roundsCount - 1;
      if (
        !Number.isInteger(settings.startAfterRound) ||
        settings.startAfterRound < 1 ||
        settings.startAfterRound > maxAllowedRound
      ) {
        issues.push({
          id: `schedule-after-round-range-${competitionId}`,
          severity: "error",
          title: `${competitionName}: Rodada Gatilho Fora do Limite`,
          description: `Para ${ref.name} (${ref.roundsCount} rodadas), a rodada gatilho deve estar entre 1 e ${maxAllowedRound}. Para iniciar ao fim completo, use "Após Encerramento".`,
          targets: target,
        });
      }
    }
  }

  if (settings.startTrigger === "after_competition") {
    const refs = settings.startReferenceCompetitionIds.filter(
      (id) => id.trim().length > 0 && id !== "none",
    );
    const uniqueRefs = new Set(refs);
    const hasInvalidRef = refs.some((id) => !otherRefsById.has(id));
    if (refs.length === 0 || hasInvalidRef || uniqueRefs.size !== refs.length) {
      issues.push({
        id: `schedule-after-comp-ref-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Origem de Encerramento Inválida`,
        description:
          'Selecione ao menos uma outra competição válida para aguardar o encerramento em "Após Encerramento".',
        targets: target,
      });
    }
  }

  if (settings.roundDateModel === "fixed") {
    if (
      !Number.isInteger(settings.roundDurationDays) ||
      settings.roundDurationDays < MIN_ROUND_DURATION_DAYS ||
      settings.roundDurationDays > MAX_ROUND_DURATION_DAYS
    ) {
      issues.push({
        id: `schedule-duration-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Duração de Ciclo Inválida`,
        description: `Informe um número inteiro entre ${MIN_ROUND_DURATION_DAYS} e ${MAX_ROUND_DURATION_DAYS} dias.`,
        targets: target,
      });
    }
  }

  if (settings.roundDateModel === "recurrent") {
    if (isSingleCycle) {
      // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único não permite recorrência semanal
      issues.push({
        id: `schedule-single-cycle-recurrent-${competitionId}`,
        severity: "error",
        title: `${competitionName}: Recorrente Semanal Indisponível em Jogo Único`,
        description:
          'Competições de jogo/ciclo único não suportam recorrência semanal. Utilize "Duração Fixa" (prazo da partida única), "Manual por Ciclo" ou "Sem Datas".',
        targets: target,
      });
    } else {
      const days = settings.roundOpeningWeekdays;
      const validUnique =
        Array.isArray(days) &&
        days.length >= 1 &&
        new Set(days).size === days.length &&
        days.every((day) => VALID_WEEKDAY_SET.has(day));
      if (!validUnique) {
        issues.push({
          id: `schedule-weekdays-${competitionId}`,
          severity: "error",
          title: `${competitionName}: Dias de Abertura Inválidos`,
          description:
            "Selecione ao menos um dia fixo da semana (Seg a Dom) para o calendário recorrente.",
          targets: target,
        });
      }
    }
  }

  if (isSingleCycle && settings.autoOpenNextRound) {
    // Regra: CMP-CAL-02 (7C-2) — competição de jogo/ciclo único trava autoOpenNextRound = false
    issues.push({
      id: `schedule-single-cycle-auto-open-${competitionId}`,
      severity: "error",
      title: `${competitionName}: Abertura Automática Indisponível em Jogo Único`,
      description:
        "Em competições de fase/jogo único não há próxima fase para abrir antecipadamente.",
      targets: target,
    });
  } else if (
    (settings.roundDateModel === "manual" ||
      settings.roundDateModel === "none") &&
    settings.autoOpenNextRound
  ) {
    issues.push({
      id: `schedule-auto-open-${competitionId}`,
      severity: "error",
      title: `${competitionName}: Abertura Automática Incompatível`,
      description:
        'A abertura automática da próxima rodada fica desativada nos modos "Manual por Ciclo" e "Sem Datas".',
      targets: target,
    });
  }

  return issues;
}

export function getCupCriticalIssues(
  cup: CupConfig,
  leagues: LeagueConfig[],
  cups: CupConfig[],
  precomputedSummary?: ReturnType<typeof computeCupQualificationSummary>,
  options?: {
    allReferences?: readonly CompetitionReference[];
    totalFederationClubs?: number;
    now?: Date;
  },
): CompetitionValidationItem[] {
  const issues: CompetitionValidationItem[] = [];
  const cupName = cup.name.trim() || "Copa sem nome";
  const summary =
    precomputedSummary ?? computeCupQualificationSummary(cup, leagues, cups);
  const totalFederationClubs =
    options?.totalFederationClubs ??
    leagues.reduce((sum, l) => sum + l.clubsCount, 0);

  const cupGeneralTarget: ValidationTarget[] = [
    { competitionId: cup.id, label: cupName, tab: "general" },
  ];
  const cupQualificationTarget: ValidationTarget[] = [
    { competitionId: cup.id, label: cupName, tab: "qualification" },
  ];

  if (
    cup.name.trim().length < COMPETITION_NAME_MIN_LENGTH ||
    cup.name.trim().length > COMPETITION_NAME_MAX_LENGTH ||
    cup.acronym.trim().length < COMPETITION_ACRONYM_MIN_LENGTH ||
    cup.acronym.trim().length > COMPETITION_ACRONYM_MAX_LENGTH
  ) {
    issues.push({
      id: `cup-identity-${cup.id}`,
      severity: "error",
      title: `${cupName}: Identidade Inválida`,
      description: `Informe nome (${COMPETITION_NAME_MIN_LENGTH} a ${COMPETITION_NAME_MAX_LENGTH} caracteres) e sigla (${COMPETITION_ACRONYM_MIN_LENGTH} a ${COMPETITION_ACRONYM_MAX_LENGTH} caracteres).`,
      targets: cupGeneralTarget,
    });
  }

  if (!HEX_COLOR_PATTERN.test(cup.color)) {
    issues.push({
      id: `cup-color-${cup.id}`,
      severity: "error",
      title: `${cupName}: Cor Inválida`,
      description: "Informe uma cor hexadecimal válida no formato #RRGGBB.",
      targets: cupGeneralTarget,
    });
  }

  if (
    !Number.isInteger(cup.totalSlots) ||
    cup.totalSlots < MIN_CLUBS ||
    cup.totalSlots > MAX_CLUBS ||
    (totalFederationClubs >= MIN_CLUBS && cup.totalSlots > totalFederationClubs)
  ) {
    issues.push({
      id: `cup-slots-capacity-${cup.id}`,
      severity: "error",
      title: `${cupName}: Capacidade Fora do Limite`,
      description: `A copa deve ter entre ${MIN_CLUBS} e ${Math.min(MAX_CLUBS, Math.max(MIN_CLUBS, totalFederationClubs))} participantes (total de clubes da federação).`,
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

  if (cup.qualificationRules.length > MAX_QUALIFICATION_RULES_PER_CUP) {
    issues.push({
      id: `cup-max-rules-${cup.id}`,
      severity: "error",
      title: `${cupName}: Limite de Regras Excedido`,
      description: `Cada copa suporta no máximo ${MAX_QUALIFICATION_RULES_PER_CUP} regras de classificação.`,
      targets: cupQualificationTarget,
    });
  }

  const hasInvalidCupChampionRule = cup.qualificationRules.some(
    (rule) =>
      rule.sourceType === "cup_champion" &&
      (!Number.isInteger(rule.slotsCount) ||
        rule.slotsCount < 1 ||
        rule.slotsCount > 2 ||
        rule.positionFrom !== 1),
  );
  if (hasInvalidCupChampionRule) {
    issues.push({
      id: `cup-champion-rule-invalid-${cup.id}`,
      severity: "error",
      title: `${cupName}: Regra de Campeão de Copa Inválida`,
      description:
        'A regra "Campeão / Finalistas de Copa" aceita apenas 1 (Campeão) ou 2 (Finalistas) vagas a partir da 1ª posição.',
      targets: cupQualificationTarget,
    });
  }

  if (summary.hasInvalidAllFederationCombination) {
    issues.push({
      id: `cup-all-fed-exclusive-${cup.id}`,
      severity: "error",
      title: `${cupName}: "Todos da Federação" Exclusivo`,
      description:
        'A regra "Todos os Clubes da Federação" já inclui 100% dos clubes e não pode ser combinada com outras regras.',
      targets: cupQualificationTarget,
    });
  }

  if (summary.hasInvalidByeInDirectKnockout) {
    issues.push({
      id: `cup-bye-direct-ko-${cup.id}`,
      severity: "error",
      title: `${cupName}: Pré-classificação Apenas em 2 Fases`,
      description:
        'A entrada "Pré-classificado (Mata-mata)" só é permitida em copas de 2 fases (Grupos + Mata-mata ou Pontos Corridos + Mata-mata).',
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

  // Regra: CMP-QLF-01 (A06-08) — vagas em aberto agora são erro bloqueante
  if (
    cup.qualificationRules.length > 0 &&
    summary.remainingSlots > 0 &&
    summary.overflowSlots === 0
  ) {
    issues.push({
      id: `cup-missing-slots-${cup.id}`,
      severity: "error",
      title: `${cupName}: Vagas Sem Origem`,
      description: `Preencha todas as ${cup.totalSlots} vagas da copa (faltam ${summary.remainingSlots}). Para vagas livres, use "Convite / Vaga Livre".`,
      targets: cupQualificationTarget,
    });
  }

  // Regra: CMP-FMT-01 (A06-04, A06-05) — separação explícita initialStageSlots vs byeStageSlots
  const initialStageSlots = summary.initialStageSlots;
  const byeStageSlots = summary.byeStageSlots;

  if (cup.cupFormat === "groups_knockout") {
    if (cup.totalSlots < POINTS_KNOCKOUT_MIN_CLUBS) {
      issues.push({
        id: `cup-groups-min-total-${cup.id}`,
        severity: "error",
        title: `${cupName}: Mínimo de 4 Clubes`,
        description:
          "Copas em Grupos + Mata-mata exigem ao menos 4 clubes participantes na fase de grupos.",
        targets: cupGeneralTarget,
      });
    } else if (
      cup.qualificationRules.length > 0 &&
      summary.remainingSlots === 0 &&
      initialStageSlots < POINTS_KNOCKOUT_MIN_CLUBS
    ) {
      issues.push({
        id: `cup-groups-initial-slots-${cup.id}`,
        severity: "error",
        title: `${cupName}: Fase de Grupos Insuficiente`,
        description: `Apenas ${initialStageSlots} clube(s) entram na Fase de Grupos (mínimo 4, pois ${byeStageSlots} entram direto no mata-mata).`,
        targets: cupQualificationTarget,
      });
    } else {
      const effectiveInitial =
        cup.qualificationRules.length > 0 && summary.remainingSlots === 0
          ? initialStageSlots
          : Math.max(0, cup.totalSlots - byeStageSlots);
      const teamsPerGroup = Math.floor(
        effectiveInitial / Math.max(1, cup.groupsCount),
      );
      if (cup.groupsCount < 2 || teamsPerGroup < 2) {
        issues.push({
          id: `cup-groups-size-${cup.id}`,
          severity: "error",
          title: `${cupName}: Distribuição de Grupos Inválida`,
          description:
            "Exige ao menos 2 grupos com no mínimo 2 clubes por grupo na fase inicial.",
          targets: cupGeneralTarget,
        });
      } else if (
        cup.advancePerGroup < 1 ||
        cup.advancePerGroup > teamsPerGroup
      ) {
        issues.push({
          id: `cup-advance-invalid-${cup.id}`,
          severity: "error",
          title: `${cupName}: Classificados por Grupo`,
          description: `O número de classificados por grupo (${cup.advancePerGroup}) não pode exceder os ${teamsPerGroup} clubes de cada grupo.`,
          targets: cupGeneralTarget,
        });
      } else if (cup.advancePerGroup === teamsPerGroup) {
        // Regra: CMP-FMT-01 (A06 #4) — quando todos avançam: clubsPerGroup >= 3 e bloqueia random
        if (teamsPerGroup < 3) {
          issues.push({
            id: `cup-groups-all-advance-size-${cup.id}`,
            severity: "error",
            title: `${cupName}: Todos Avançam Exige 3+ por Grupo`,
            description:
              "Quando todos os clubes avançam da fase de grupos, cada grupo deve ter ao menos 3 clubes.",
            targets: cupGeneralTarget,
          });
        }
        if (cup.seedingMode === "random") {
          issues.push({
            id: `cup-groups-all-advance-seeding-${cup.id}`,
            severity: "error",
            title: `${cupName}: Chaveamento por Mérito Obrigatório`,
            description:
              'Quando todos os clubes avançam da fase de grupos, o "Sorteio Livre" fica bloqueado; use "Potes por Divisão / Ranking" ou "Chave Fixa por Campanha".',
            targets: cupGeneralTarget,
          });
        }
      }

      const knockoutTotal = cup.groupsCount * cup.advancePerGroup + byeStageSlots;
      if (knockoutTotal < 2) {
        issues.push({
          id: `cup-groups-ko-min-${cup.id}`,
          severity: "error",
          title: `${cupName}: Mata-mata Sem Clubes Suficientes`,
          description:
            "A fase eliminatória precisa receber pelo menos 2 clubes.",
          targets: cupGeneralTarget,
        });
      }
    }
  }

  if (cup.cupFormat === "league_knockout") {
    if (cup.totalSlots < POINTS_KNOCKOUT_MIN_CLUBS) {
      issues.push({
        id: `cup-league-min-total-${cup.id}`,
        severity: "error",
        title: `${cupName}: Mínimo de 4 Clubes`,
        description:
          "Copas em Pontos Corridos + Mata-mata exigem ao menos 4 clubes participantes na fase inicial.",
        targets: cupGeneralTarget,
      });
    } else if (
      cup.qualificationRules.length > 0 &&
      summary.remainingSlots === 0 &&
      initialStageSlots < POINTS_KNOCKOUT_MIN_CLUBS
    ) {
      issues.push({
        id: `cup-league-initial-slots-${cup.id}`,
        severity: "error",
        title: `${cupName}: Fase Classificatória Insuficiente`,
        description: `Apenas ${initialStageSlots} clube(s) disputam a fase de pontos corridos (mínimo 4, pois ${byeStageSlots} entram direto no mata-mata).`,
        targets: cupQualificationTarget,
      });
    } else {
      const effectiveInitial =
        cup.qualificationRules.length > 0 && summary.remainingSlots === 0
          ? initialStageSlots
          : Math.max(0, cup.totalSlots - byeStageSlots);

      if (
        cup.leagueStageQualifiers < 2 ||
        cup.leagueStageQualifiers > effectiveInitial
      ) {
        issues.push({
          id: `cup-league-ko-${cup.id}`,
          severity: "error",
          title: `${cupName}: Classificados ao Mata-mata`,
          description: `A quantidade de classificados ao mata-mata deve estar entre 2 e ${effectiveInitial} (clubes na fase classificatória).`,
          targets: cupGeneralTarget,
        });
      } else if (
        cup.leagueStageQualifiers === effectiveInitial &&
        cup.seedingMode !== "seeded_ranking"
      ) {
        // Regra: CMP-FMT-01 (A06 #4) — quando todos avançam em league_knockout, exige seeded_ranking
        issues.push({
          id: `cup-league-all-advance-seeding-${cup.id}`,
          severity: "error",
          title: `${cupName}: Chaveamento por Campanha Obrigatório`,
          description:
            'Quando todos os clubes da fase de pontos corridos avançam, utilize "Potes por Divisão / Ranking" (cruzamento por campanha).',
          targets: cupGeneralTarget,
        });
      }
    }
  }

  // Regra: CMP-PTS-01 (A06-09) — pontuação e desempates em copas com fase classificatória
  if (cup.cupFormat !== "knockout") {
    const scoringCheck = validatePointsScoring(
      cup.pointsWin,
      cup.pointsDraw,
      cup.pointsLoss,
    );
    if (!scoringCheck.valid) {
      issues.push({
        id: `cup-points-scoring-${cup.id}`,
        severity: "error",
        title: `${cupName}: Pontuação Inválida`,
        description:
          "Use inteiros entre 0 e 10 obedecendo Vitória > Empate ≥ Derrota (com Vitória ≥ 1).",
        targets: cupGeneralTarget,
      });
    }

    const activeTiebreakers = getActiveTiebreakerIds(cup.tiebreakers);
    const tiebreakersCheck = validateTiebreakers(activeTiebreakers);
    if (!tiebreakersCheck.valid) {
      issues.push({
        id: `cup-tiebreakers-${cup.id}`,
        severity: "error",
        title: `${cupName}: Critérios de Desempate Inválidos`,
        description:
          'Mantenha ao menos 1 critério esportivo ativo e "Sorteio" fixo na última posição.',
        targets: cupQualificationTarget,
      });
    }
  }

  // Regra: CMP-QLF-02 (A06-01, 7C-2) — contingência explícita obrigatória quando alguma origem não terá tabela encerrada na T1
  const missingOriginsEval = evaluateCupMissingOrigins(cup, leagues, cups);
  if (
    missingOriginsEval.hasPendingOrigins &&
    cup.missingOriginContingency === null
  ) {
    issues.push({
      id: `cup-missing-origin-contingency-${cup.id}`,
      severity: "error",
      title: `${cupName}: Contingência Obrigatória na T1`,
      description:
        missingOriginsEval.inheritedSkipFromCupIds.length > 0
          ? 'Uma copa de origem será pulada na T1 ("Pular Edição"). Escolha explicitamente a contingência (Pular Edição, Definir Manualmente ou Sorteio Automático) antes de avançar.'
          : 'Uma ou mais origens ainda não estarão encerradas no início desta copa na T1. Ajuste o calendário para "Após Encerramento" de todas as origens ou escolha explicitamente Pular Edição, Definir Manualmente ou Sorteio Automático.',
      targets: [
        {
          competitionId: cup.id,
          label: `${cupName} (Classificação)`,
          tab: "qualification",
          focusElementId: `${cup.id}-missing-origin-contingency`,
        },
        {
          competitionId: cup.id,
          label: `${cupName} (Calendário)`,
          tab: "schedule",
          focusElementId: `${cup.id}-schedule-missing-origin-contingency`,
        },
      ],
    });
  }

  // Regra: CMP-CAL-02 (A07-01/03/07, 7C-2)
  if (options?.allReferences) {
    const effectiveInitialForCycles =
      summary.initialStageSlots > 0
        ? summary.initialStageSlots
        : Math.max(0, cup.totalSlots - byeStageSlots);
    const totalCycles = calculateCupTotalCycles({
      cupFormat: cup.cupFormat,
      totalSlots: cup.totalSlots,
      initialStageSlots: effectiveInitialForCycles,
      groupsCount: cup.groupsCount,
      advancePerGroup: cup.advancePerGroup,
      groupStageMatchFormat: cup.groupStageMatchFormat,
      leagueStageQualifiers: cup.leagueStageQualifiers,
      byeSlots: byeStageSlots,
      knockoutLegs: cup.knockoutLegs,
      finalLegs: cup.finalLegs,
    });
    issues.push(
      ...validateCompetitionSchedule({
        competitionId: cup.id,
        competitionName: cupName,
        settings: cup,
        allReferences: options.allReferences,
        totalCycles,
        now: options.now,
      }),
    );
  }

  return issues;
}

/**
 * Regra: CMP-ZON-01, CMP-FMT-01 (A05-01, A05-06, A05-07, A05-14)
 * Calcula zonas de classificação de uma liga sem playoffs de acesso/permanência,
 * destacando Top N em `points_knockout` e preservando cores individuais de copas.
 */
export function computeStandingsSlots(
  league: LeagueConfig,
  cups: CupConfig[],
  totalLeaguesCount?: number,
): {
  slots: StandingsSlotInfo[];
  legend: ZoneLegendEntry[];
  hasZoneOverflow: boolean;
  derivedCups: DerivedLeagueCupQualification[];
} {
  const total = Math.max(2, league.clubsCount);
  const isTopDivision = league.divisionLevel === 1;
  const isBottomDivision =
    totalLeaguesCount !== undefined
      ? league.divisionLevel >= totalLeaguesCount
      : false;
  const derivedCups = getDerivedLeagueCupQualifications(league, cups);

  const promotionCount = isTopDivision ? 0 : Math.max(0, league.promotionSlots);
  const relegationCount = isBottomDivision
    ? 0
    : Math.max(0, league.relegationSlots);

  const hasZoneOverflow =
    promotionCount >= total ||
    relegationCount >= total ||
    promotionCount + relegationCount >= total;

  const relegationStart = total - relegationCount + 1;
  const championPromotes = !isTopDivision && promotionCount > 0;
  const isPointsKnockout = league.leagueFormat === "points_knockout";
  const knockoutCutoff = isPointsKnockout
    ? Math.min(total, Math.max(2, league.knockoutQualifiers))
    : 0;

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

    if (pos === 1) {
      if (isPointsKnockout) {
        return {
          position: pos,
          kind: "knockout_qualifiers",
          zoneName: championPromotes
            ? "1º da 1ª Fase • Mata-Mata & Acesso"
            : "1º da 1ª Fase • Mata-Mata Final",
          description: `Líder da fase classificatória com vantagem de mando no Mata-Mata Final (título decidido nas eliminatórias).${cupSuffix}`,
        };
      }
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

    if (relegationCount > 0 && pos >= relegationStart) {
      return {
        position: pos,
        kind: "relegation",
        zoneName: "Rebaixamento Direto",
        description: `Queda direta para a divisão inferior na próxima temporada.${cupSuffix}`,
      };
    }

    if (!isTopDivision && pos <= promotionCount) {
      return {
        position: pos,
        kind: "promotion",
        zoneName:
          isPointsKnockout && pos <= knockoutCutoff
            ? "Acesso Direto & Mata-Mata Final"
            : matchingCupNames.length > 0
              ? `Acesso & ${matchingCupNames[0]}`
              : "Acesso Direto",
        description: `Garante subida direta para a divisão superior na próxima temporada.${cupSuffix}`,
      };
    }

    if (isPointsKnockout && pos <= knockoutCutoff) {
      return {
        position: pos,
        kind: "knockout_qualifiers",
        zoneName:
          matchingCupNames.length > 0
            ? `Mata-Mata Final & ${matchingCupNames[0]}`
            : "Mata-Mata Final",
        description: `Classificação ao Mata-Mata Final da divisão (cruzamento por campanha 1º × ${knockoutCutoff}º).${cupSuffix}`,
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
        customColor: primaryCupMatch.cupColor,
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

  if (isPointsKnockout) {
    legend.push({
      key: "knockout_qualifiers",
      kind: "knockout_qualifiers",
      label: "Mata-Mata Final",
      range: formatPositionRange(1, knockoutCutoff),
    });
    if (!isTopDivision && promotionCount > 0) {
      legend.push({
        key: "promotion",
        kind: "promotion",
        label: "Acesso Direto",
        range: formatPositionRange(1, promotionCount),
      });
    }
  } else {
    pushStaticRange(
      "champion",
      championPromotes ? "Campeão & Acesso" : "Campeão",
    );
    pushStaticRange("promotion", "Acesso Direto");
  }

  for (const cupQual of derivedCups) {
    legend.push({
      key: `cup-${cupQual.cupId}-${cupQual.kind}-${cupQual.positionFrom}-${cupQual.positionTo}`,
      kind: cupQual.visualTier,
      label: cupQual.hasOverflow
        ? `${cupQual.cupName} (excede tabela)`
        : cupQual.cupName,
      range: cupQual.rangeLabel,
      customColor: cupQual.cupColor,
    });
  }

  pushStaticRange("maintenance", "Manutenção");
  pushStaticRange("relegation", "Rebaixamento Direto");

  return { slots, legend, hasZoneOverflow, derivedCups };
}

export function validateCompetitions(
  leagues: LeagueConfig[],
  cups: CupConfig[],
  options: ValidateCompetitionsOptions = {},
): CompetitionsValidationSummary {
  const items: CompetitionValidationItem[] = [];
  const totalLeagues = leagues.length;
  const totalCups = cups.length;
  const totalClubs = leagues.reduce((acc, l) => acc + l.clubsCount, 0);
  const step1UniqueClubIds = options.step1ClubIds
    ? Array.from(new Set(options.step1ClubIds))
    : null;
  const step1ClubsCount = step1UniqueClubIds ? step1UniqueClubIds.length : null;
  const timezone = options.timezone ?? DEFAULT_FEDERATION_TIMEZONE;

  const allReferences = buildCompetitionReferences(leagues, cups);
  const leaguesById = new Map(leagues.map((l) => [l.id, l]));

  if (!isValidIanaTimezone(timezone)) {
    items.push({
      id: "invalid-timezone",
      severity: "error",
      title: "Fuso Horário Inválido",
      description: `O fuso horário "${timezone}" não é um identificador IANA válido (ex.: America/Sao_Paulo, UTC).`,
    });
  }

  if (totalLeagues === 0) {
    items.push({
      id: "no-leagues",
      severity: "error",
      title: "Nenhuma Liga Criada",
      description:
        "Crie pelo menos uma liga para estruturar a temporada da federação.",
    });
  }

  if (totalLeagues > MAX_DIVISIONS) {
    items.push({
      id: "max-divisions-exceeded",
      severity: "error",
      title: `Limite de ${MAX_DIVISIONS} Divisões Excedido`,
      description: `A plataforma suporta no máximo ${MAX_DIVISIONS} divisões por temporada.`,
    });
  }

  if (totalCups > MAX_CUPS) {
    items.push({
      id: "max-cups-exceeded",
      severity: "error",
      title: `Limite de ${MAX_CUPS} Copas Excedido`,
      description: `A plataforma suporta no máximo ${MAX_CUPS} copas por temporada.`,
    });
  }

  // Regra: CMP-DIV-01 (A05-02, A05-03) — conservação estrita contra clubes do Passo 01 e integridade de clubIds
  let clubsMatchStep1 = true;
  if (totalClubs > MAX_CLUBS) {
    clubsMatchStep1 = false;
    items.push({
      id: "total-clubs-exceeded",
      severity: "error",
      title: `Limite de ${MAX_CLUBS} Clubes Excedido`,
      description: `A soma das ligas (${totalClubs} clubes) ultrapassa o limite máximo de ${MAX_CLUBS} clubes na federação.`,
    });
  }

  if (step1UniqueClubIds !== null) {
    if (
      step1UniqueClubIds.length < MIN_CLUBS ||
      step1UniqueClubIds.length > MAX_CLUBS
    ) {
      clubsMatchStep1 = false;
      items.push({
        id: "step1-clubs-out-of-range",
        severity: "error",
        title: "Clubes Insuficientes no Passo 01",
        description: `Selecione entre ${MIN_CLUBS} e ${MAX_CLUBS} clubes no Passo 01 antes de configurar as competições.`,
      });
    } else {
      const pyramidCheck = validateDivisionPyramid(
        leagues.map((l) => l.clubIds),
        step1UniqueClubIds,
      );
      const anyCountMismatch = leagues.some(
        (l) => l.clubIds.length !== l.clubsCount,
      );
      if (
        !pyramidCheck.valid ||
        anyCountMismatch ||
        totalClubs !== step1UniqueClubIds.length
      ) {
        clubsMatchStep1 = false;
        items.push({
          id: "step1-clubs-mismatch",
          severity: "error",
          title: "Distribuição Divergente do Passo 01",
          description: `O Passo 01 possui ${step1UniqueClubIds.length} clube(s) selecionado(s), mas as divisões somam ${totalClubs} vaga(s) ou possuem clubes órfãos/duplicados.`,
          targets: leagues[0]
            ? [
                {
                  competitionId: leagues[0].id,
                  label: leagues[0].name.trim() || "1ª Divisão",
                  tab: "general",
                },
              ]
            : undefined,
        });
      }
    }
  } else if (totalLeagues > 0) {
    const seenClubIds = new Set<string>();
    let hasDuplicateClub = false;
    let hasInvalidClubList = false;

    for (const league of leagues) {
      if (
        league.clubIds.length < MIN_CLUBS_PER_LEAGUE ||
        league.clubIds.length !== league.clubsCount
      ) {
        hasInvalidClubList = true;
      }
      for (const clubId of league.clubIds) {
        if (seenClubIds.has(clubId)) {
          hasDuplicateClub = true;
        }
        seenClubIds.add(clubId);
      }
    }

    if (hasInvalidClubList || hasDuplicateClub) {
      clubsMatchStep1 = false;
      items.push({
        id: "league-club-ids-invalid",
        severity: "error",
        title: "Alocação de Clubes Inválida nas Divisões",
        description: hasDuplicateClub
          ? "Um mesmo clube aparece alocado em mais de uma divisão."
          : "Cada divisão deve possuir sua lista explícita de clubes correspondente à capacidade configurada.",
        targets: leagues[0]
          ? [
              {
                competitionId: leagues[0].id,
                label: leagues[0].name.trim() || "1ª Divisão",
                tab: "general",
              },
            ]
          : undefined,
      });
    }
  }

  // Regra: CMP-DIV-01 (A05-09) — divisionLevel único e contíguo 1..D
  const sortedLevels = leagues.map((l) => l.divisionLevel).sort((a, b) => a - b);
  const levelsValid = sortedLevels.every((level, idx) => level === idx + 1);
  if (totalLeagues > 0 && !levelsValid) {
    items.push({
      id: "invalid-division-levels",
      severity: "error",
      title: "Níveis de Divisão Inválidos",
      description:
        "As divisões devem possuir níveis únicos e contínuos de 1ª até a última divisão.",
    });
  }

  // Regra: CMP-DIV-01 (A05-09, A06-10) — unicidade de nomes e siglas na temporada (case-insensitive)
  const nameGroups = new Map<
    string,
    Array<{ id: string; label: string; kind: "league" | "cup" }>
  >();
  const acronymGroups = new Map<
    string,
    Array<{ id: string; label: string; kind: "league" | "cup" }>
  >();

  for (const league of leagues) {
    const n = league.name.trim().toLowerCase();
    const a = league.acronym.trim().toLowerCase();
    const label = league.name.trim() || `${league.divisionLevel}ª Divisão`;
    if (n.length >= COMPETITION_NAME_MIN_LENGTH) {
      const list = nameGroups.get(n) ?? [];
      list.push({ id: league.id, label, kind: "league" });
      nameGroups.set(n, list);
    }
    if (a.length >= COMPETITION_ACRONYM_MIN_LENGTH) {
      const list = acronymGroups.get(a) ?? [];
      list.push({ id: league.id, label, kind: "league" });
      acronymGroups.set(a, list);
    }
  }

  for (const cup of cups) {
    const n = cup.name.trim().toLowerCase();
    const a = cup.acronym.trim().toLowerCase();
    const label = cup.name.trim() || "Copa sem nome";
    if (n.length >= COMPETITION_NAME_MIN_LENGTH) {
      const list = nameGroups.get(n) ?? [];
      list.push({ id: cup.id, label, kind: "cup" });
      nameGroups.set(n, list);
    }
    if (a.length >= COMPETITION_ACRONYM_MIN_LENGTH) {
      const list = acronymGroups.get(a) ?? [];
      list.push({ id: cup.id, label, kind: "cup" });
      acronymGroups.set(a, list);
    }
  }

  for (const [normName, entries] of nameGroups) {
    if (entries.length > 1) {
      items.push({
        id: `duplicate-competition-name-${normName}`,
        severity: "error",
        title: "Nome de Competição Duplicado",
        description: `O nome "${entries[0]!.label}" está repetido em ${entries.length} competições da mesma temporada.`,
        targets: entries.map((e) => ({
          competitionId: e.id,
          label: e.label,
          tab: "general",
        })),
      });
    }
  }

  for (const [normAcronym, entries] of acronymGroups) {
    if (entries.length > 1) {
      items.push({
        id: `duplicate-competition-acronym-${normAcronym}`,
        severity: "error",
        title: "Sigla de Competição Duplicada",
        description: `A sigla "${normAcronym.toUpperCase()}" está repetida em ${entries.length} competições da mesma temporada.`,
        targets: entries.map((e) => ({
          competitionId: e.id,
          label: e.label,
          tab: "general",
        })),
      });
    }
  }

  // Validação por liga
  for (const league of leagues) {
    const leagueName =
      league.name.trim() || `${league.divisionLevel}ª Divisão`;
    const generalTarget: ValidationTarget[] = [
      { competitionId: league.id, label: leagueName, tab: "general" },
    ];
    const zonesTarget: ValidationTarget[] = [
      { competitionId: league.id, label: leagueName, tab: "zones" },
    ];

    if (
      league.name.trim().length < COMPETITION_NAME_MIN_LENGTH ||
      league.name.trim().length > COMPETITION_NAME_MAX_LENGTH ||
      league.acronym.trim().length < COMPETITION_ACRONYM_MIN_LENGTH ||
      league.acronym.trim().length > COMPETITION_ACRONYM_MAX_LENGTH
    ) {
      items.push({
        id: `league-identity-${league.id}`,
        severity: "error",
        title: `${leagueName}: Identidade Inválida`,
        description: `Informe nome (${COMPETITION_NAME_MIN_LENGTH} a ${COMPETITION_NAME_MAX_LENGTH} caracteres) e sigla (${COMPETITION_ACRONYM_MIN_LENGTH} a ${COMPETITION_ACRONYM_MAX_LENGTH} caracteres).`,
        targets: generalTarget,
      });
    }

    if (!HEX_COLOR_PATTERN.test(league.color)) {
      items.push({
        id: `league-color-${league.id}`,
        severity: "error",
        title: `${leagueName}: Cor Inválida`,
        description: "Informe uma cor hexadecimal válida no formato #RRGGBB.",
        targets: generalTarget,
      });
    }

    if (
      !Number.isInteger(league.clubsCount) ||
      league.clubsCount < MIN_CLUBS_PER_LEAGUE ||
      league.clubsCount > MAX_CLUBS_PER_LEAGUE
    ) {
      items.push({
        id: `league-clubs-bounds-${league.id}`,
        severity: "error",
        title: `${leagueName}: Quantidade de Clubes Inválida`,
        description: `Cada divisão deve possuir entre ${MIN_CLUBS_PER_LEAGUE} e ${MAX_CLUBS_PER_LEAGUE} clubes.`,
        targets: generalTarget,
      });
    }

    // Regra: CMP-FMT-01 (A05-06) — points_knockout (Mata-Mata Final)
    if (league.leagueFormat === "points_knockout") {
      if (league.clubsCount < POINTS_KNOCKOUT_MIN_CLUBS) {
        items.push({
          id: `league-ko-min-clubs-${league.id}`,
          severity: "error",
          title: `${leagueName}: Mata-Mata Final Exige 4+ Clubes`,
          description: `Ligas em Pontos Corridos + Mata-Mata exigem ao menos ${POINTS_KNOCKOUT_MIN_CLUBS} clubes participantes.`,
          targets: generalTarget,
        });
      } else if (
        !(POINTS_KNOCKOUT_QUALIFIER_OPTIONS as readonly number[]).includes(
          league.knockoutQualifiers,
        ) ||
        league.knockoutQualifiers > league.clubsCount
      ) {
        items.push({
          id: `league-ko-qualifiers-${league.id}`,
          severity: "error",
          title: `${leagueName}: Classificados ao Mata-Mata Final`,
          description: `Escolha uma potência de 2 (2, 4, 8, 16 ou 32) menor ou igual aos ${league.clubsCount} clubes da liga.`,
          targets: generalTarget,
        });
      }
    }

    // Regra: CMP-PTS-01 (A05-08, T04-08)
    const scoringCheck = validatePointsScoring(
      league.pointsWin,
      league.pointsDraw,
      league.pointsLoss,
    );
    if (!scoringCheck.valid) {
      items.push({
        id: `league-points-scoring-${league.id}`,
        severity: "error",
        title: `${leagueName}: Pontuação Inválida`,
        description:
          "Use inteiros entre 0 e 10 obedecendo Vitória > Empate ≥ Derrota (com Vitória ≥ 1).",
        targets: generalTarget,
      });
    }

    const activeTiebreakers = getActiveTiebreakerIds(league.tiebreakers);
    const tiebreakersCheck = validateTiebreakers(activeTiebreakers);
    if (!tiebreakersCheck.valid) {
      items.push({
        id: `league-tiebreakers-${league.id}`,
        severity: "error",
        title: `${leagueName}: Critérios de Desempate Inválidos`,
        description:
          'Mantenha ao menos 1 critério esportivo ativo e "Sorteio" fixo na última posição.',
        targets: zonesTarget,
      });
    }

    // Regra: CMP-ZON-01 (A05-01, A05-07) — extremos travados em 0 + destinos hierárquicos válidos
    const isTopDivision = league.divisionLevel === 1;
    const isBottomDivision = league.divisionLevel === totalLeagues;

    if (
      isTopDivision &&
      (league.promotionSlots > 0 ||
        (league.promotionDestinationId &&
          league.promotionDestinationId !== "none"))
    ) {
      items.push({
        id: `league-top-promotion-${league.id}`,
        severity: "error",
        title: `${leagueName}: Acesso Inválido na 1ª Divisão`,
        description:
          "A 1ª Divisão é o topo da pirâmide e deve manter 0 vagas de acesso.",
        targets: zonesTarget,
      });
    }

    if (
      isBottomDivision &&
      (league.relegationSlots > 0 ||
        (league.relegationDestinationId &&
          league.relegationDestinationId !== "none"))
    ) {
      items.push({
        id: `league-bottom-relegation-${league.id}`,
        severity: "error",
        title: `${leagueName}: Rebaixamento Inválido na Base`,
        description:
          "A última divisão (ou liga única) é a base da pirâmide e deve manter 0 vagas de rebaixamento.",
        targets: zonesTarget,
      });
    }

    if (
      !isTopDivision &&
      league.promotionSlots === 0 &&
      league.promotionDestinationId &&
      league.promotionDestinationId !== "none"
    ) {
      items.push({
        id: `league-promotion-dest-without-slots-${league.id}`,
        severity: "error",
        title: `${leagueName}: Destino de Acesso Sem Vagas`,
        description:
          'Limpe o destino de acesso ("Sem destino vinculado") quando as vagas de acesso estiverem em 0.',
        targets: zonesTarget,
      });
    }

    if (!isTopDivision && league.promotionSlots > 0) {
      const dest = leaguesById.get(league.promotionDestinationId);
      if (
        !dest ||
        dest.id === league.id ||
        dest.divisionLevel >= league.divisionLevel
      ) {
        items.push({
          id: `league-promotion-dest-${league.id}`,
          severity: "error",
          title: `${leagueName}: Destino de Acesso Inválido`,
          description:
            "Selecione uma divisão hierarquicamente superior como destino dos promovidos.",
          targets: zonesTarget,
        });
      }
    }

    if (
      !isBottomDivision &&
      league.relegationSlots === 0 &&
      league.relegationDestinationId &&
      league.relegationDestinationId !== "none"
    ) {
      items.push({
        id: `league-relegation-dest-without-slots-${league.id}`,
        severity: "error",
        title: `${leagueName}: Destino de Rebaixamento Sem Vagas`,
        description:
          'Limpe o destino de rebaixamento ("Sem destino vinculado") quando as vagas de rebaixamento estiverem em 0.',
        targets: zonesTarget,
      });
    }

    if (!isBottomDivision && league.relegationSlots > 0) {
      const dest = leaguesById.get(league.relegationDestinationId);
      if (
        !dest ||
        dest.id === league.id ||
        dest.divisionLevel <= league.divisionLevel
      ) {
        items.push({
          id: `league-relegation-dest-${league.id}`,
          severity: "error",
          title: `${leagueName}: Destino de Rebaixamento Inválido`,
          description:
            "Selecione uma divisão hierarquicamente inferior como destino dos rebaixados.",
          targets: zonesTarget,
        });
      }
    }

    if (computeStandingsSlots(league, cups, totalLeagues).hasZoneOverflow) {
      items.push({
        id: `zone-overflow-${league.id}`,
        severity: "error",
        title: `${leagueName}: Sobreposição de Zonas`,
        description:
          "A soma de vagas de acesso e rebaixamento não pode igualar ou exceder o total de clubes da divisão.",
        targets: zonesTarget,
      });
    }

    // Regra: CMP-QLF-02 (7C-2) — liga nunca pode aguardar via startTrigger uma copa pulada ("SKIP") na T1
    const leagueTriggerRefs: string[] =
      league.startTrigger === "after_competition"
        ? league.startReferenceCompetitionIds
        : league.startTrigger === "after_round" &&
            league.startReferenceCompetitionId !== "none"
          ? [league.startReferenceCompetitionId]
          : [];
    for (const refId of leagueTriggerRefs) {
      const refCup = cups.find((c) => c.id === refId);
      if (
        refCup &&
        evaluateCupMissingOrigins(refCup, leagues, cups)
          .effectiveSkippedInSeason1
      ) {
        const refCupName = refCup.name.trim() || "Copa";
        items.push({
          id: `league-trigger-skipped-cup-${league.id}-${refCup.id}`,
          severity: "error",
          title: `${leagueName}: Gatilho Aponta para Copa Pulada`,
          description: `Esta liga aguarda no calendário a copa ${refCupName}, que está configurada como "Pular Edição" na Temporada 1. Altere o gatilho da liga ou a contingência da copa.`,
          targets: [
            { competitionId: league.id, label: leagueName, tab: "schedule" },
            {
              competitionId: refCup.id,
              label: refCupName,
              tab: "qualification",
              focusElementId: `${refCup.id}-missing-origin-contingency`,
            },
          ],
        });
      }
    }

    // Regra: CMP-CAL-02 (A07-01/03/07, 7C-2)
    const leagueTotalCycles = calculateLeagueTotalCycles({
      clubsCount: league.clubsCount,
      format: league.format,
      leagueFormat: league.leagueFormat,
      knockoutQualifiers: league.knockoutQualifiers,
      knockoutLegs: league.knockoutLegs,
      knockoutFinalLegs: league.knockoutFinalLegs,
    });
    items.push(
      ...validateCompetitionSchedule({
        competitionId: league.id,
        competitionName: leagueName,
        settings: league,
        allReferences,
        totalCycles: leagueTotalCycles,
        now: options.now,
      }),
    );
  }

  // Validação por copa
  const effectiveFederationClubs =
    step1ClubsCount ?? (totalClubs > 0 ? totalClubs : MAX_CLUBS);

  for (const cup of cups) {
    const cupName = cup.name.trim() || "Copa sem nome";
    const summary = computeCupQualificationSummary(cup, leagues, cups);
    const criticalCupIssues = getCupCriticalIssues(cup, leagues, cups, summary, {
      allReferences,
      totalFederationClubs: effectiveFederationClubs,
      now: options.now,
    });
    items.push(...criticalCupIssues);

    const initialStageSlots = summary.initialStageSlots;
    const byeStageSlots = summary.byeStageSlots;

    if (
      cup.cupFormat === "groups_knockout" &&
      initialStageSlots >= POINTS_KNOCKOUT_MIN_CLUBS &&
      cup.groupsCount >= 2
    ) {
      if (initialStageSlots % cup.groupsCount !== 0) {
        items.push({
          id: `cup-groups-uneven-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Grupos Desiguais`,
          description: `${initialStageSlots} clubes na fase de grupos divididos em ${cup.groupsCount} grupos gera grupos com quantidades diferentes.`,
          targets: [{ competitionId: cup.id, label: cupName, tab: "general" }],
        });
      }
      const knockoutTotal = cup.groupsCount * cup.advancePerGroup + byeStageSlots;
      if (knockoutTotal >= 2 && !isPowerOfTwo(knockoutTotal)) {
        items.push({
          id: `cup-ko-bracket-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Chave Preliminar no Mata-mata`,
          description: `${knockoutTotal} clubes na fase eliminatória (${cup.groupsCount * cup.advancePerGroup} dos grupos${byeStageSlots > 0 ? ` + ${byeStageSlots} pré-classificados` : ""}) não forma potência de 2; o motor criará preliminar/byes automáticos.`,
          targets: [{ competitionId: cup.id, label: cupName, tab: "general" }],
        });
      }
    }

    if (
      cup.cupFormat === "league_knockout" &&
      initialStageSlots >= POINTS_KNOCKOUT_MIN_CLUBS
    ) {
      const knockoutTotal = cup.leagueStageQualifiers + byeStageSlots;
      if (knockoutTotal >= 2 && !isPowerOfTwo(knockoutTotal)) {
        items.push({
          id: `cup-league-ko-bracket-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Chave Preliminar no Mata-mata`,
          description: `${knockoutTotal} clubes na fase eliminatória não forma potência de 2; o motor criará preliminar/byes automáticos.`,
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

    // Regra: CMP-QLF-02 (7C-2) — mantém aviso explícito permanente na Sidebar sempre que há contingência ativa na T1
    const missingEval = evaluateCupMissingOrigins(cup, leagues, cups);
    if (
      missingEval.hasPendingOrigins &&
      cup.missingOriginContingency !== null
    ) {
      const contingencyMeta =
        MISSING_ORIGIN_CONTINGENCY_LABELS[cup.missingOriginContingency];
      if (
        missingEval.inheritedSkipFromCupIds.length > 0 &&
        cup.missingOriginContingency !== "SKIP"
      ) {
        items.push({
          id: `cup-inherited-skip-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Origem Pulada na T1 (${contingencyMeta.shortTitle})`,
          description: `Esta copa depende de outra copa configurada como "Pular Edição" na T1; contingência ativa: "${contingencyMeta.title}". Revise em Classificação & Vagas.`,
          targets: [
            {
              competitionId: cup.id,
              label: cupName,
              tab: "qualification",
              focusElementId: `${cup.id}-missing-origin-contingency`,
            },
          ],
        });
      } else {
        const activeDescription =
          cup.missingOriginContingency === "SKIP"
            ? 'Esta copa não será disputada na Temporada 1 (persistida como "Pulada" no deploy) e propaga o aviso às copas dependentes.'
            : cup.missingOriginContingency === "MANUAL"
              ? "As vagas sem tabela encerrada na T1 serão definidas manualmente pelo organizador em Classificação & Copas (/standings) antes de iniciar."
              : "As vagas sem tabela encerrada na T1 serão preenchidas por sorteio automático auditável em Classificação & Copas (/standings).";
        items.push({
          id: `cup-contingency-active-${cup.id}`,
          severity: "warning",
          title: `${cupName}: Contingência T1 — ${contingencyMeta.title}`,
          description: activeDescription,
          targets: [
            {
              competitionId: cup.id,
              label: cupName,
              tab: "qualification",
              focusElementId: `${cup.id}-missing-origin-contingency`,
            },
          ],
        });
      }
    }
  }

  // Regra: CMP-QLF-02 (A06-02) — Validador DAG Unificado (qualificationRules + startTrigger)
  const dagNodes = [
    ...leagues.map((league) => {
      const deps: string[] = [];
      if (
        league.startTrigger === "after_round" &&
        league.startReferenceCompetitionId !== "none"
      ) {
        deps.push(league.startReferenceCompetitionId);
      } else if (league.startTrigger === "after_competition") {
        deps.push(...league.startReferenceCompetitionIds);
      }
      return { id: league.id, dependencies: Array.from(new Set(deps)) };
    }),
    ...cups.map((cup) => {
      const deps: string[] = [];
      for (const rule of cup.qualificationRules) {
        if (
          (rule.sourceType === "league_positions" ||
            rule.sourceType === "cup_champion") &&
          rule.sourceCompetitionId &&
          rule.sourceCompetitionId !== "none"
        ) {
          deps.push(rule.sourceCompetitionId);
        }
      }
      if (
        cup.startTrigger === "after_round" &&
        cup.startReferenceCompetitionId !== "none"
      ) {
        deps.push(cup.startReferenceCompetitionId);
      } else if (cup.startTrigger === "after_competition") {
        deps.push(...cup.startReferenceCompetitionIds);
      }
      return { id: cup.id, dependencies: Array.from(new Set(deps)) };
    }),
  ];

  const dagResult = validateCompetitionsDag(dagNodes);
  if (!dagResult.valid && dagResult.cycle) {
    const nameById = new Map(allReferences.map((r) => [r.id, r.name]));
    const cycleLabels = dagResult.cycle.map((id) => nameById.get(id) ?? id);
    const uniqueCycleIds = Array.from(new Set(dagResult.cycle));
    items.push({
      id: "competitions-dependency-cycle",
      severity: "error",
      title: "Dependência Cíclica Detectada (Loop)",
      description: `Há um ciclo entre regras de classificação e/ou gatilhos de início: ${cycleLabels.join(" → ")}. Remova o loop para habilitar o deploy.`,
      targets: uniqueCycleIds.map((id) => ({
        competitionId: id,
        label: nameById.get(id) ?? id,
        tab: "schedule",
      })),
    });
  }

  // Pirâmide: verifica slots E destinos reais (elimina falso positivo A05-07)
  const sortedByDivision = [...leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );
  let pyramidMismatchFound = false;

  for (let i = 0; i < sortedByDivision.length - 1; i++) {
    const upper = sortedByDivision[i];
    const lower = sortedByDivision[i + 1];
    if (!upper || !lower) continue;

    const slotsDiverge = upper.relegationSlots !== lower.promotionSlots;
    const linksDiverge =
      (upper.relegationSlots > 0 &&
        upper.relegationDestinationId !== lower.id) ||
      (lower.promotionSlots > 0 && lower.promotionDestinationId !== upper.id);

    if (slotsDiverge || linksDiverge) {
      pyramidMismatchFound = true;
      const upperLabel = upper.name.trim() || `${upper.divisionLevel}ª Divisão`;
      const lowerLabel = lower.name.trim() || `${lower.divisionLevel}ª Divisão`;
      items.push({
        id: `pyramid-mismatch-${upper.id}-${lower.id}`,
        severity: "warning",
        title: "Divergência na Pirâmide",
        description: slotsDiverge
          ? `${upperLabel} rebaixa ${upper.relegationSlots} clube(s), mas ${lowerLabel} promove ${lower.promotionSlots}.`
          : `Os destinos de acesso/rebaixamento entre ${upperLabel} e ${lowerLabel} não apontam reciprocamente um para o outro.`,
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
        "Acesso, rebaixamento e destinos entre divisões adjacentes estão perfeitamente alinhados.",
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
        "Todas as ligas, copas, regras de classificação e calendários passaram nas verificações críticas.",
    });
  }

  return {
    isValid: errorCount === 0,
    totalLeagues,
    totalCups,
    totalClubs,
    step1ClubsCount,
    clubsMatchStep1,
    errorCount,
    warningCount,
    items,
  };
}

/**
 * Lista todas as competições impactadas ao remover uma liga ou copa (`A06-13`, `A07-10`).
 */
export function getCompetitionImpactedByRemoval(
  competitionId: string,
  leagues: LeagueConfig[],
  cups: CupConfig[],
): string[] {
  const impacts: string[] = [];

  for (const league of leagues) {
    if (league.id === competitionId) continue;
    const name = league.name.trim() || `${league.divisionLevel}ª Divisão`;
    const reasons: string[] = [];
    if (league.promotionDestinationId === competitionId) {
      reasons.push("destino de acesso");
    }
    if (league.relegationDestinationId === competitionId) {
      reasons.push("destino de rebaixamento");
    }
    if (
      (league.startTrigger === "after_round" &&
        league.startReferenceCompetitionId === competitionId) ||
      (league.startTrigger === "after_competition" &&
        league.startReferenceCompetitionIds.includes(competitionId))
    ) {
      reasons.push("gatilho de calendário");
    }
    if (reasons.length > 0) {
      impacts.push(`${name} (${reasons.join(", ")})`);
    }
  }

  for (const cup of cups) {
    if (cup.id === competitionId) continue;
    const name = cup.name.trim() || "Copa sem nome";
    const reasons: string[] = [];
    const usesInRules = cup.qualificationRules.some(
      (rule) =>
        (rule.sourceType === "league_positions" ||
          rule.sourceType === "league_all" ||
          rule.sourceType === "cup_champion") &&
        rule.sourceCompetitionId === competitionId,
    );
    if (usesInRules) {
      reasons.push("regra de classificação");
    }
    if (
      (cup.startTrigger === "after_round" &&
        cup.startReferenceCompetitionId === competitionId) ||
      (cup.startTrigger === "after_competition" &&
        cup.startReferenceCompetitionIds.includes(competitionId))
    ) {
      reasons.push("gatilho de calendário");
    }
    if (reasons.length > 0) {
      impacts.push(`${name} (${reasons.join(", ")})`);
    }
  }

  return impacts;
}

/**
 * Conta erros bloqueantes distintos que apontam para uma competição (`A07-10`, `7C-2`),
 * evitando contagem dupla quando um mesmo erro aponta para múltiplas abas (ex.: `CMP-QLF-02`).
 */
export function getCompetitionErrorCount(
  validation: CompetitionsValidationSummary,
  competitionId: string,
): number {
  let count = 0;
  for (const item of validation.items) {
    if (item.severity !== "error" || !item.targets) continue;
    if (item.targets.some((target) => target.competitionId === competitionId)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Calcula a contagem de erros bloqueantes por aba de uma competição (`A07-10`).
 */
export function getCompetitionTabErrorCounts(
  validation: CompetitionsValidationSummary,
  competitionId: string,
): Record<CompetitionTabKey, number> {
  const counts: Record<CompetitionTabKey, number> = {
    general: 0,
    zones: 0,
    qualification: 0,
    schedule: 0,
  };

  for (const item of validation.items) {
    if (item.severity !== "error" || !item.targets) continue;
    const seenTabs = new Set<CompetitionTabKey>();
    for (const target of item.targets) {
      if (
        target.competitionId === competitionId &&
        target.tab &&
        !seenTabs.has(target.tab)
      ) {
        seenTabs.add(target.tab);
        counts[target.tab] += 1;
      }
    }
  }

  return counts;
}

export { computeDivisionBounds, getEffectiveCupKnockoutSlots };
