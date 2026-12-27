import {
  FEASIBILITY_POSITION_ORDER,
  createDraftFeasibilityEvaluator,
  validateOverallRulesStructure,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
} from "./draft-feasibility-solver";
import type { PositionCategory } from "./draft-types";
import {
  DEFAULT_DRAFT_SEED,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  formatOvrAverage,
  resolveDraftPositionCategory,
  type ClubDraftResult,
  type ClubOverallRuleCompliance,
  type DraftClub,
  type DraftConfig,
  type DraftDivisionContext,
  type DraftedPlayerEntry,
  type DraftOverallRule,
  type DraftPlayer,
  type DraftPositionCounts,
  type DraftRuleAuditItem,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "./draft-types";

const POSITION_CATEGORIES: readonly PositionCategory[] = [
  "GK",
  "DEF",
  "MID",
  "FWD",
];

const CATEGORY_TO_FIELD: Record<PositionCategory, keyof DraftPositionCounts> = {
  GK: "goalkeepers",
  DEF: "defenders",
  MID: "midfielders",
  FWD: "forwards",
};

const MAX_BALANCE_SWAPS = 80;

export type SeededRng = () => number;

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Hash FNV-1a 32-bit determinístico para converter qualquer string em uint32.
 */
export function hashSeedToUint32(seed: string): number {
  const normalized = seed.trim() || DEFAULT_DRAFT_SEED;
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * PRNG determinístico Mulberry32 — sem dependência de Math.random() nem Date.now().
 */
export function createSeededRng(seed: string): SeededRng {
  let state = hashSeedToUint32(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Gera uma próxima seed determinística para re-sorteio a partir da seed atual e do contador.
 */
export function deriveNextSeed(currentSeed: string, rerollIndex: number): string {
  const normalized = currentSeed.trim() || DEFAULT_DRAFT_SEED;
  const sequentialMatch = /^(.*-)(\d{2,})$/.exec(normalized);
  if (sequentialMatch?.[1] && sequentialMatch[2]) {
    const prefix = sequentialMatch[1];
    const width = sequentialMatch[2].length;
    const currentNum = Number.parseInt(sequentialMatch[2], 10);
    if (Number.isFinite(currentNum)) {
      const nextNum = currentNum + 1;
      return `${prefix}${String(nextNum).padStart(width, "0")}`;
    }
  }

  const hash = hashSeedToUint32(`${normalized}#reroll#${rerollIndex}`);
  const code = hash.toString(36).toUpperCase().slice(0, 4).padStart(4, "0");
  return `LGC-${code}-${String(rerollIndex).padStart(2, "0")}`;
}

export function shuffleWithRng<T>(items: readonly T[], rng: SeededRng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function deduplicateById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

/**
 * Gera fingerprint determinístico das entradas relevantes para o snapshot do sorteio.
 * Permite detectar se o Passo 01/02 ou os parâmetros do sorteio mudaram após travar.
 */
export function computeDraftSnapshotFingerprint(
  setup: DraftSetupContext,
  config: Pick<
    DraftConfig,
    | "configVersion"
    | "draftMode"
    | "balanceOvrEnabled"
    | "maxOvrSpreadTenths"
    | "clubOrderMode"
    | "divisionPriority"
    | "manualClubOrder"
    | "seed"
  >,
): string {
  const clubIds = deduplicateById(setup.selectedClubs)
    .map((club) =>
      club.divisionId ? `${club.id}@${club.divisionId}` : club.id,
    )
    .sort(compareCodepoint);
  const playerIds = deduplicateById(setup.selectedPlayers)
    .map((player) => `${player.id}:${player.position}:${player.overall}`)
    .sort(compareCodepoint);
  const rules = [...setup.overallRules]
    .map((rule) => `${rule.id}:${rule.range.min}-${rule.range.max}:${rule.quantity}`)
    .sort(compareCodepoint);
  const preAllocs = [...setup.preAllocatedPlayers]
    .map((alloc) => `${alloc.playerId}->${alloc.allocatedClubId}:${alloc.overall}`)
    .sort(compareCodepoint);
  const divisions = [...setup.divisions]
    .map((div) => {
      const explicitIds = div.clubIds
        ? [...div.clubIds].sort(compareCodepoint).join(",")
        : "";
      return `${div.id}:${div.divisionLevel}:${div.clubsCount}:${explicitIds}`;
    })
    .sort(compareCodepoint);

  const canonical = JSON.stringify({
    engineVersion: DRAFT_ENGINE_VERSION,
    configVersion: config.configVersion ?? DRAFT_CONFIG_VERSION,
    seed: config.seed.trim() || DEFAULT_DRAFT_SEED,
    draftMode: config.draftMode,
    balanceOvrEnabled: config.balanceOvrEnabled,
    maxOvrSpreadTenths: config.maxOvrSpreadTenths,
    clubOrderMode: config.clubOrderMode,
    divisionPriority: config.divisionPriority,
    manualClubOrder:
      config.clubOrderMode === "manual" ? config.manualClubOrder : [],
    positionCounts: setup.positionCounts,
    clubIds,
    playerIds,
    rules,
    preAllocs,
    divisions,
  });

  const h1 = hashSeedToUint32(canonical).toString(16).padStart(8, "0");
  const h2 = hashSeedToUint32(`v2:${canonical}`).toString(16).padStart(8, "0");
  return `${h1}${h2}`;
}

/**
 * Regra: CMP-DIV-01, DRF-CFG-01 (T01-04, T01-05) — associa cada clube à sua divisão
 * priorizando vínculo explícito (`division.clubIds` e `club.divisionId`) e usando ordem
 * canônica (`canonicalClubs` ordenados por `id`) apenas como fallback legado determinístico.
 */
function getDivisionAssignments(
  canonicalClubs: readonly DraftClub[],
  divisions: readonly DraftDivisionContext[],
): Map<string, DraftDivisionContext> {
  const map = new Map<string, DraftDivisionContext>();
  if (divisions.length === 0) return map;

  const sortedDivisions = [...divisions].sort((a, b) => {
    if (a.divisionLevel !== b.divisionLevel) {
      return a.divisionLevel - b.divisionLevel;
    }
    return compareCodepoint(a.id, b.id);
  });

  const divisionById = new Map(sortedDivisions.map((d) => [d.id, d]));
  const clubIdSet = new Set(canonicalClubs.map((c) => c.id));

  // 1. Vínculo explícito via `division.clubIds` (CMP-DIV-01)
  for (const division of sortedDivisions) {
    if (!division.clubIds || division.clubIds.length === 0) continue;
    for (const clubId of division.clubIds) {
      if (clubIdSet.has(clubId) && !map.has(clubId)) {
        map.set(clubId, division);
      }
    }
  }

  // 2. Vínculo explícito via `club.divisionId`
  for (const club of canonicalClubs) {
    if (map.has(club.id) || !club.divisionId) continue;
    const division = divisionById.get(club.divisionId);
    if (division) {
      map.set(club.id, division);
    }
  }

  // 3. Fallback determinístico apenas para clubes sem vínculo explícito, respeitando vagas livres
  const remainingClubs = canonicalClubs.filter((club) => !map.has(club.id));
  if (remainingClubs.length === 0) {
    return map;
  }

  const assignedCountByDivId = new Map<string, number>();
  for (const div of map.values()) {
    assignedCountByDivId.set(div.id, (assignedCountByDivId.get(div.id) ?? 0) + 1);
  }

  let cursor = 0;
  for (const division of sortedDivisions) {
    const already = assignedCountByDivId.get(division.id) ?? 0;
    const remainingCap = Math.max(0, Math.max(1, division.clubsCount) - already);
    for (let i = 0; i < remainingCap && cursor < remainingClubs.length; i++, cursor++) {
      map.set(remainingClubs[cursor]!.id, division);
    }
  }

  const lastDivision = sortedDivisions[sortedDivisions.length - 1];
  while (cursor < remainingClubs.length && lastDivision) {
    map.set(remainingClubs[cursor]!.id, lastDivision);
    cursor++;
  }

  return map;
}

export function resolveClubOrder(
  clubs: readonly DraftClub[],
  config: Pick<
    DraftConfig,
    "clubOrderMode" | "divisionPriority" | "manualClubOrder" | "seed"
  >,
  divisions: readonly DraftDivisionContext[],
): { orderedClubs: DraftClub[]; divisionByClubId: Map<string, string> } {
  const uniqueClubs = deduplicateById(clubs);
  const canonicalClubs = [...uniqueClubs].sort((a, b) =>
    compareCodepoint(a.id, b.id),
  );
  const clubById = new Map(canonicalClubs.map((club) => [club.id, club]));

  // Regra: T01-04 — sempre passar `canonicalClubs` (nunca `uniqueClubs` dependente de ordem de entrada)
  const divisionMap = getDivisionAssignments(canonicalClubs, divisions);
  const divisionByClubId = new Map<string, string>();
  for (const [clubId, division] of divisionMap.entries()) {
    divisionByClubId.set(
      clubId,
      division.acronym.trim() ||
        division.name.trim() ||
        `Div ${division.divisionLevel}`,
    );
  }

  if (config.clubOrderMode === "manual") {
    const seen = new Set<string>();
    const ordered: DraftClub[] = [];
    for (const id of config.manualClubOrder) {
      const club = clubById.get(id);
      if (club && !seen.has(id)) {
        ordered.push(club);
        seen.add(id);
      }
    }
    for (const club of canonicalClubs) {
      if (!seen.has(club.id)) {
        ordered.push(club);
        seen.add(club.id);
      }
    }
    return { orderedClubs: ordered, divisionByClubId };
  }

  if (config.clubOrderMode === "by_division" && divisions.length > 0) {
    const rng = createSeededRng(`${config.seed.trim() || DEFAULT_DRAFT_SEED}:division-order`);
    const grouped = new Map<number, DraftClub[]>();
    for (const club of canonicalClubs) {
      const level = divisionMap.get(club.id)?.divisionLevel ?? 99;
      const bucket = grouped.get(level) ?? [];
      bucket.push(club);
      grouped.set(level, bucket);
    }

    const levels = Array.from(grouped.keys()).sort((a, b) =>
      config.divisionPriority === "lower_first" ? b - a : a - b,
    );

    const ordered: DraftClub[] = [];
    for (const level of levels) {
      const bucket = grouped.get(level) ?? [];
      ordered.push(...shuffleWithRng(bucket, rng));
    }
    return { orderedClubs: ordered, divisionByClubId };
  }

  const rng = createSeededRng(`${config.seed.trim() || DEFAULT_DRAFT_SEED}:club-order`);
  return {
    orderedClubs: shuffleWithRng(canonicalClubs, rng),
    divisionByClubId,
  };
}

function doesPlayerMatchRule(
  overall: number,
  rule: DraftOverallRule,
): boolean {
  return overall >= rule.range.min && overall <= rule.range.max;
}

function getMatchingRuleIdsSignature(
  overall: number,
  rules: readonly DraftOverallRule[],
): string {
  return rules
    .filter((rule) => doesPlayerMatchRule(overall, rule))
    .map((rule) => rule.id)
    .sort(compareCodepoint)
    .join("|");
}

function createEmptyPosCounts(): Record<PositionCategory, number> {
  return { GK: 0, DEF: 0, MID: 0, FWD: 0 };
}

function computeAverage(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const total = values.reduce((sum, item) => sum + item, 0);
  return Math.round((total / values.length) * 100) / 100;
}

function buildClubResult(
  club: DraftClub,
  orderIndex: number,
  divisionLabel: string | null,
  entries: DraftedPlayerEntry[],
  positionCountsRequired: DraftPositionCounts,
  overallRules: readonly DraftOverallRule[],
): ClubDraftResult {
  const sortedEntries = [...entries].sort((a, b) => {
    const catOrder =
      POSITION_CATEGORIES.indexOf(a.category) -
      POSITION_CATEGORIES.indexOf(b.category);
    if (catOrder !== 0) return catOrder;
    if (b.player.overall !== a.player.overall) {
      return b.player.overall - a.player.overall;
    }
    const nameOrder = compareCodepoint(
      a.player.name.toLowerCase(),
      b.player.name.toLowerCase(),
    );
    if (nameOrder !== 0) return nameOrder;
    return compareCodepoint(a.player.id, b.player.id);
  });

  const posCounts = createEmptyPosCounts();
  let preAllocatedCount = 0;
  let drawnCount = 0;

  for (const entry of sortedEntries) {
    posCounts[entry.category] += 1;
    if (entry.source === "pre_allocated") {
      preAllocatedCount += 1;
    } else {
      drawnCount += 1;
    }
  }

  const positionShortages: Record<PositionCategory, number> = {
    GK: Math.max(0, positionCountsRequired.goalkeepers - posCounts.GK),
    DEF: Math.max(0, positionCountsRequired.defenders - posCounts.DEF),
    MID: Math.max(0, positionCountsRequired.midfielders - posCounts.MID),
    FWD: Math.max(0, positionCountsRequired.forwards - posCounts.FWD),
  };

  const overallRuleCompliance: ClubOverallRuleCompliance[] = overallRules.map(
    (rule) => {
      const actual = sortedEntries.filter((entry) =>
        doesPlayerMatchRule(entry.player.overall, rule),
      ).length;
      return {
        ruleId: rule.id,
        min: rule.range.min,
        max: rule.range.max,
        required: rule.quantity,
        actual,
        satisfied: actual >= rule.quantity,
      };
    },
  );

  const overalls = sortedEntries.map((entry) => entry.player.overall);
  const topEleven = [...overalls].sort((a, b) => b - a).slice(0, 11);
  const expectedTotal =
    positionCountsRequired.goalkeepers +
    positionCountsRequired.defenders +
    positionCountsRequired.midfielders +
    positionCountsRequired.forwards;

  const hasExactPositions = POSITION_CATEGORIES.every(
    (category) =>
      posCounts[category] ===
      positionCountsRequired[CATEGORY_TO_FIELD[category]],
  );
  const allOverallSatisfied = overallRuleCompliance.every(
    (item) => item.satisfied,
  );

  return {
    club,
    orderIndex,
    divisionLabel,
    players: sortedEntries,
    preAllocatedCount,
    drawnCount,
    averageOvr: computeAverage(overalls),
    startingElevenAvgOvr: computeAverage(topEleven),
    minOvr: overalls.length > 0 ? Math.min(...overalls) : 0,
    maxOvr: overalls.length > 0 ? Math.max(...overalls) : 0,
    positionCounts: posCounts,
    positionShortages,
    overallRuleCompliance,
    allRulesSatisfied:
      sortedEntries.length === expectedTotal &&
      hasExactPositions &&
      allOverallSatisfied,
  };
}

function getClubRunningAverage(entries: readonly DraftedPlayerEntry[]): number {
  if (entries.length === 0) return 0;
  let sum = 0;
  for (const item of entries) {
    sum += item.player.overall;
  }
  return sum / entries.length;
}

function countRemainingPosDemand(
  remPosByClub: Map<string, Record<PositionCategory, number>>,
): Record<PositionCategory, number> {
  const demand = createEmptyPosCounts();
  for (const rem of remPosByClub.values()) {
    for (const cat of POSITION_CATEGORIES) {
      demand[cat] += rem[cat];
    }
  }
  return demand;
}

function countAvailableByCategory(
  available: readonly DraftPlayer[],
): Record<PositionCategory, number> {
  const counts = createEmptyPosCounts();
  for (const player of available) {
    const category = resolveDraftPositionCategory(player.position);
    if (category) {
      counts[category] += 1;
    }
  }
  return counts;
}

function computeRuleTotalNeed(
  ruleId: string,
  orderedClubs: readonly DraftClub[],
  remRuleByClub: Map<string, Map<string, number>>,
): number {
  let total = 0;
  for (const club of orderedClubs) {
    total += remRuleByClub.get(club.id)?.get(ruleId) ?? 0;
  }
  return total;
}

/**
 * Executa o sorteio balanceado 100% puro e determinístico (dryRun / pré-sorteio)
 * respeitando pré-alocações, cotas por posição, faixas de Overall (inclusive sobrepostas)
 * e equilíbrio de OVR.
 */
export function simulateBalancedDraft(
  setup: DraftSetupContext,
  config: DraftConfig,
): DraftSimulationResult {
  const normalizedSeed = config.seed.trim() || DEFAULT_DRAFT_SEED;
  const rng = createSeededRng(`${normalizedSeed}:draw-engine`);
  const snapshotFingerprint = computeDraftSnapshotFingerprint(setup, config);

  const { orderedClubs, divisionByClubId } = resolveClubOrder(
    setup.selectedClubs,
    config,
    setup.divisions,
  );

  const orderedClubIds = orderedClubs.map((club) => club.id);
  const selectedClubIdSet = new Set(orderedClubIds);

  // Deduplicação e ordenação canônica por ID para garantir invariância à ordem de entrada
  const uniquePlayers = deduplicateById(setup.selectedPlayers)
    .filter((player) => resolveDraftPositionCategory(player.position) !== null)
    .sort((a, b) => compareCodepoint(a.id, b.id));
  const playerById = new Map(uniquePlayers.map((player) => [player.id, player]));

  const canonicalRules = [...setup.overallRules].sort((a, b) => {
    if (b.range.min !== a.range.min) return b.range.min - a.range.min;
    if (b.range.max !== a.range.max) return b.range.max - a.range.max;
    return compareCodepoint(a.id, b.id);
  });
  const rulesStructure = validateOverallRulesStructure(canonicalRules);

  const clubEntries = new Map<string, DraftedPlayerEntry[]>();
  const remPosByClub = new Map<string, Record<PositionCategory, number>>();
  const remRuleByClub = new Map<string, Map<string, number>>();

  for (const club of orderedClubs) {
    clubEntries.set(club.id, []);
    remPosByClub.set(club.id, {
      GK: setup.positionCounts.goalkeepers,
      DEF: setup.positionCounts.defenders,
      MID: setup.positionCounts.midfielders,
      FWD: setup.positionCounts.forwards,
    });
    const ruleMap = new Map<string, number>();
    for (const rule of canonicalRules) {
      ruleMap.set(rule.id, rule.quantity);
    }
    remRuleByClub.set(club.id, ruleMap);
  }

  // Fase 1: Alocar pré-alocações travadas do Passo 01 (somente atletas reais da pool e sem exceder cota)
  const usedPlayerIds = new Set<string>();
  const canonicalPreAllocations = [...setup.preAllocatedPlayers].sort((a, b) => {
    const clubCmp = compareCodepoint(a.allocatedClubId, b.allocatedClubId);
    if (clubCmp !== 0) return clubCmp;
    const playerCmp = compareCodepoint(a.playerId, b.playerId);
    if (playerCmp !== 0) return playerCmp;
    return compareCodepoint(a.id, b.id);
  });

  let preAllocInvalidCount = 0;

  for (const allocation of canonicalPreAllocations) {
    if (!selectedClubIdSet.has(allocation.allocatedClubId)) {
      preAllocInvalidCount += 1;
      continue;
    }
    if (usedPlayerIds.has(allocation.playerId)) {
      preAllocInvalidCount += 1;
      continue;
    }
    const poolPlayer = playerById.get(allocation.playerId);
    if (!poolPlayer) {
      preAllocInvalidCount += 1;
      continue;
    }

    const category = resolveDraftPositionCategory(poolPlayer.position);
    const remPos = remPosByClub.get(allocation.allocatedClubId);
    if (!category || !remPos || remPos[category] <= 0) {
      preAllocInvalidCount += 1;
      continue;
    }

    const matchingRule = canonicalRules.find((rule) =>
      doesPlayerMatchRule(poolPlayer.overall, rule),
    );

    clubEntries.get(allocation.allocatedClubId)!.push({
      player: poolPlayer,
      category,
      source: "pre_allocated",
      matchedRuleId: matchingRule?.id ?? null,
    });
    usedPlayerIds.add(poolPlayer.id);
    remPos[category] -= 1;

    const remRules = remRuleByClub.get(allocation.allocatedClubId);
    if (remRules) {
      for (const rule of canonicalRules) {
        if (doesPlayerMatchRule(poolPlayer.overall, rule)) {
          const left = remRules.get(rule.id) ?? 0;
          if (left > 0) {
            remRules.set(rule.id, left - 1);
          }
        }
      }
    }
  }

  // Pool disponível embaralhada de forma determinística a partir da lista canônica
  const availablePool = shuffleWithRng(
    uniquePlayers.filter((player) => !usedPlayerIds.has(player.id)),
    rng,
  );

  const poolAverageOvr = computeAverage(
    uniquePlayers.map((player) => player.overall),
  );

  // Fase 2: Solver 2D exato (Posição × Faixas de OVR — T01-01, DRF-VIA-02)
  // Sempre que o setup for factível (e overallRules forem válidas/disjuntas), utiliza
  // o witness do solver 2D para garantir matematicamente alocação 100% válida para qualquer seed.
  let solvedByWitness2D = false;
  if (rulesStructure.valid && orderedClubs.length > 0) {
    const feasibilityPool: FeasibilityPlayerInput[] = [];
    for (const player of availablePool) {
      const cat = resolveDraftPositionCategory(player.position);
      if (!cat) continue;
      feasibilityPool.push({
        id: player.id,
        category: cat,
        overall: player.overall,
      });
    }

    const clubDemands: FeasibilityClubDemand[] = orderedClubs.map((club) => {
      const remPos = remPosByClub.get(club.id)!;
      const remRules = remRuleByClub.get(club.id)!;
      const remRuleRecord: Record<string, number> = {};
      for (const rule of canonicalRules) {
        remRuleRecord[rule.id] = remRules.get(rule.id) ?? 0;
      }
      return {
        clubId: club.id,
        remainingPositions: { ...remPos },
        remainingOverallRules: remRuleRecord,
        remainingSlots: remPos.GK + remPos.DEF + remPos.MID + remPos.FWD,
      };
    });

    const evaluator = createDraftFeasibilityEvaluator({
      availablePool: feasibilityPool,
      clubs: clubDemands,
      overallRules: canonicalRules,
    });
    const witness = evaluator.getInitialWitness();

    if (witness) {
      solvedByWitness2D = true;
      const bucketCount = canonicalRules.length + 1;
      // Agrupa jogadores disponíveis por (catIdx, bucketIdx) preservando a ordem embaralhada pela seed
      const cellPools: DraftPlayer[][][] = Array.from({ length: 4 }, () =>
        Array.from({ length: bucketCount }, () => []),
      );
      for (const player of availablePool) {
        const cat = resolveDraftPositionCategory(player.position);
        if (!cat) continue;
        const ci = FEASIBILITY_POSITION_ORDER.indexOf(cat);
        const bi = evaluator.resolveBucketIndex(player.overall);
        if (ci >= 0 && bi >= 0 && bi < bucketCount) {
          cellPools[ci]![bi]!.push(player);
        }
      }

      const remWitness = witness.allocationsByClubIndex.map((mat) =>
        mat.map((row) => [...row]),
      );

      let snakeDir = 1;
      // Processa primeiro os buckets das faixas de OVR (0..R-1) e por fim o bucket livre (R)
      for (let bi = 0; bi < bucketCount; bi += 1) {
        const matchedRule = bi < canonicalRules.length ? canonicalRules[bi]! : null;
        for (let ci = 0; ci < 4; ci += 1) {
          const category = FEASIBILITY_POSITION_ORDER[ci]!;
          const maxRoundsInCell = Math.max(
            0,
            ...orderedClubs.map((_, idx) => remWitness[idx]![ci]![bi]!),
          );

          for (let round = 0; round < maxRoundsInCell; round += 1) {
            const clubsNeedingCell = orderedClubs
              .map((club, idx) => ({ club, idx }))
              .filter(({ idx }) => remWitness[idx]![ci]![bi]! > 0);
            if (clubsNeedingCell.length === 0) break;

            const turnOrder = config.balanceOvrEnabled
              ? [...clubsNeedingCell].sort((a, b) => {
                  const avgDiff =
                    getClubRunningAverage(clubEntries.get(a.club.id) ?? []) -
                    getClubRunningAverage(clubEntries.get(b.club.id) ?? []);
                  if (Math.abs(avgDiff) > 0.05) return avgDiff;
                  return snakeDir > 0 ? a.idx - b.idx : b.idx - a.idx;
                })
              : snakeDir > 0
                ? clubsNeedingCell
                : [...clubsNeedingCell].reverse();

            snakeDir *= -1;

            for (const { club, idx } of turnOrder) {
              const cellList = cellPools[ci]![bi]!;
              if (cellList.length === 0 || remWitness[idx]![ci]![bi]! <= 0) {
                continue;
              }

              let chosenCellIdx = 0;
              if (config.balanceOvrEnabled && cellList.length > 1) {
                const entries = clubEntries.get(club.id) ?? [];
                const clubAvg = getClubRunningAverage(entries);
                const allClubAvgs = orderedClubs
                  .map((c) => getClubRunningAverage(clubEntries.get(c.id) ?? []))
                  .filter((avg) => avg > 0);
                const targetAvg =
                  allClubAvgs.length > 0
                    ? computeAverage(allClubAvgs)
                    : poolAverageOvr;
                const desiredOvr =
                  clubAvg > 0
                    ? targetAvg + (targetAvg - clubAvg) * 1.5
                    : targetAvg;

                let bestScore = Number.POSITIVE_INFINITY;
                for (let k = 0; k < cellList.length; k += 1) {
                  const cand = cellList[k]!;
                  const score =
                    Math.abs(cand.overall - desiredOvr) + rng() * 1.5;
                  if (score < bestScore) {
                    bestScore = score;
                    chosenCellIdx = k;
                  }
                }
              }

              const chosenPlayer = cellList.splice(chosenCellIdx, 1)[0]!;
              usedPlayerIds.add(chosenPlayer.id);
              remWitness[idx]![ci]![bi]! -= 1;

              clubEntries.get(club.id)!.push({
                player: chosenPlayer,
                category,
                source: "drawn",
                matchedRuleId: matchedRule?.id ?? null,
              });

              const remPos = remPosByClub.get(club.id)!;
              remPos[category] = Math.max(0, remPos[category] - 1);

              const remRules = remRuleByClub.get(club.id)!;
              if (matchedRule) {
                const left = remRules.get(matchedRule.id) ?? 0;
                if (left > 0) {
                  remRules.set(matchedRule.id, left - 1);
                }
              }
            }
          }
        }
      }

      // Remove da availablePool os jogadores alocados pelo witness 2D
      const remainingAfterWitness = availablePool.filter(
        (player) => !usedPlayerIds.has(player.id),
      );
      availablePool.length = 0;
      availablePool.push(...remainingAfterWitness);
    }
  }

  // Fallback guloso apenas quando o setup é genuinamente inviável ou tem overallRules inválidas
  // Fase 2A: Preencher todas as faixas de Overall (selecionando dinamicamente a regra mais restrita)
  const pendingRules = solvedByWitness2D ? [] : [...canonicalRules];
  let snakeDirection = 1;

  while (pendingRules.length > 0) {
    // Reavalia folga real da pool em relação às regras ainda abertas
    pendingRules.sort((a, b) => {
      const aNeed = computeRuleTotalNeed(a.id, orderedClubs, remRuleByClub);
      const bNeed = computeRuleTotalNeed(b.id, orderedClubs, remRuleByClub);
      const aAvail = availablePool.filter((p) =>
        doesPlayerMatchRule(p.overall, a),
      ).length;
      const bAvail = availablePool.filter((p) =>
        doesPlayerMatchRule(p.overall, b),
      ).length;
      const aSlack = aAvail - aNeed;
      const bSlack = bAvail - bNeed;
      if (aSlack !== bSlack) return aSlack - bSlack;
      const aSpan = a.range.max - a.range.min;
      const bSpan = b.range.max - b.range.min;
      if (aSpan !== bSpan) return aSpan - bSpan;
      if (b.range.min !== a.range.min) return b.range.min - a.range.min;
      return compareCodepoint(a.id, b.id);
    });

    const rule = pendingRules.shift()!;
    const maxRoundsForRule = Math.max(
      0,
      ...orderedClubs.map(
        (club) => remRuleByClub.get(club.id)?.get(rule.id) ?? 0,
      ),
    );

    for (let round = 0; round < maxRoundsForRule; round++) {
      const clubsNeedingRule = orderedClubs.filter(
        (club) => (remRuleByClub.get(club.id)?.get(rule.id) ?? 0) > 0,
      );
      if (clubsNeedingRule.length === 0) break;

      const turnOrder = config.balanceOvrEnabled
        ? [...clubsNeedingRule].sort((a, b) => {
            const avgDiff =
              getClubRunningAverage(clubEntries.get(a.id) ?? []) -
              getClubRunningAverage(clubEntries.get(b.id) ?? []);
            if (Math.abs(avgDiff) > 0.05) return avgDiff;
            const idxA = orderedClubIds.indexOf(a.id);
            const idxB = orderedClubIds.indexOf(b.id);
            return snakeDirection > 0 ? idxA - idxB : idxB - idxA;
          })
        : snakeDirection > 0
          ? clubsNeedingRule
          : [...clubsNeedingRule].reverse();

      snakeDirection *= -1;

      for (const club of turnOrder) {
        const remPos = remPosByClub.get(club.id)!;
        const remRules = remRuleByClub.get(club.id)!;
        if ((remRules.get(rule.id) ?? 0) <= 0) continue;

        const demandByCat = countRemainingPosDemand(remPosByClub);
        const availByCat = countAvailableByCategory(availablePool);

        // Calcula folga de outras regras ainda pendentes para evitar canibalizar zonas sobrepostas
        const otherRuleSlacks = new Map<string, number>();
        for (const otherRule of pendingRules) {
          const otherNeed = computeRuleTotalNeed(
            otherRule.id,
            orderedClubs,
            remRuleByClub,
          );
          if (otherNeed <= 0) continue;
          const otherAvail = availablePool.filter((p) =>
            doesPlayerMatchRule(p.overall, otherRule),
          ).length;
          otherRuleSlacks.set(otherRule.id, otherAvail - otherNeed);
        }

        const candidates: Array<{
          player: DraftPlayer;
          index: number;
          score: number;
        }> = [];

        for (let idx = 0; idx < availablePool.length; idx++) {
          const player = availablePool[idx]!;
          if (usedPlayerIds.has(player.id)) continue;
          if (!doesPlayerMatchRule(player.overall, rule)) continue;
          const cat = resolveDraftPositionCategory(player.position);
          if (!cat || remPos[cat] <= 0) continue;

          // Evita consumir atletas em zonas sobrepostas exigidas por outras regras pendentes
          let overlapAdjustment = 0;
          for (const otherRule of pendingRules) {
            if (!doesPlayerMatchRule(player.overall, otherRule)) continue;
            const clubAlsoNeedsOther = (remRules.get(otherRule.id) ?? 0) > 0;
            const otherSlack = otherRuleSlacks.get(otherRule.id) ?? 99;
            if (!clubAlsoNeedsOther) {
              // Clube NÃO precisa da outra regra: penaliza fortemente retirar atleta dela
              overlapAdjustment -= otherSlack <= 2 ? 120 : 60;
            } else {
              // Clube precisa de ambas: pequeno bônus se houver folga, mas penaliza se outra regra estiver apertada
              overlapAdjustment += otherSlack <= 1 ? -25 : 8;
            }
          }

          const catSlack = availByCat[cat] - demandByCat[cat];
          const scarcityBonus = catSlack <= 0 ? 50 : Math.min(20, remPos[cat] * 3);

          const currentAvg = getClubRunningAverage(clubEntries.get(club.id) ?? []);
          const ovrTarget =
            config.balanceOvrEnabled && currentAvg > 0
              ? currentAvg < poolAverageOvr
                ? rule.range.max
                : rule.range.min
              : (rule.range.min + rule.range.max) / 2;

          const ovrDistance = Math.abs(player.overall - ovrTarget);
          const jitter = rng() * 2.5;
          const score =
            overlapAdjustment + scarcityBonus - ovrDistance * 0.6 + jitter;

          candidates.push({ player, index: idx, score });
        }

        if (candidates.length === 0) continue;

        candidates.sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return compareCodepoint(a.player.id, b.player.id);
        });
        const chosen = candidates[0]!;
        const chosenCat = resolveDraftPositionCategory(chosen.player.position)!;

        availablePool.splice(chosen.index, 1);
        usedPlayerIds.add(chosen.player.id);
        clubEntries.get(club.id)!.push({
          player: chosen.player,
          category: chosenCat,
          source: "drawn",
          matchedRuleId: rule.id,
        });
        remPos[chosenCat] -= 1;

        for (const r of canonicalRules) {
          if (doesPlayerMatchRule(chosen.player.overall, r)) {
            const left = remRules.get(r.id) ?? 0;
            if (left > 0) {
              remRules.set(r.id, left - 1);
            }
          }
        }
      }
    }
  }

  // Fase 2B: Preencher vagas posicionais restantes (da categoria mais escassa para a mais abundante)
  const initialDemand = countRemainingPosDemand(remPosByClub);
  const initialAvail = countAvailableByCategory(availablePool);
  const categoriesByScarcity = solvedByWitness2D
    ? []
    : [...POSITION_CATEGORIES].sort(
        (a, b) =>
          initialAvail[a] -
          initialDemand[a] -
          (initialAvail[b] - initialDemand[b]),
      );

  for (const category of categoriesByScarcity) {
    const maxSlotsLeft = Math.max(
      0,
      ...orderedClubs.map((club) => remPosByClub.get(club.id)?.[category] ?? 0),
    );

    for (let round = 0; round < maxSlotsLeft; round++) {
      const clubsNeedingCat = orderedClubs.filter(
        (club) => (remPosByClub.get(club.id)?.[category] ?? 0) > 0,
      );
      if (clubsNeedingCat.length === 0) break;

      const turnOrder = config.balanceOvrEnabled
        ? [...clubsNeedingCat].sort((a, b) => {
            const avgDiff =
              getClubRunningAverage(clubEntries.get(a.id) ?? []) -
              getClubRunningAverage(clubEntries.get(b.id) ?? []);
            if (Math.abs(avgDiff) > 0.05) return avgDiff;
            const idxA = orderedClubIds.indexOf(a.id);
            const idxB = orderedClubIds.indexOf(b.id);
            return snakeDirection > 0 ? idxA - idxB : idxB - idxA;
          })
        : snakeDirection > 0
          ? clubsNeedingCat
          : [...clubsNeedingCat].reverse();

      snakeDirection *= -1;

      for (const club of turnOrder) {
        const remPos = remPosByClub.get(club.id)!;
        if (remPos[category] <= 0) continue;

        const matchingIndices: number[] = [];
        for (let idx = 0; idx < availablePool.length; idx++) {
          const candidate = availablePool[idx]!;
          if (usedPlayerIds.has(candidate.id)) continue;
          if (resolveDraftPositionCategory(candidate.position) === category) {
            matchingIndices.push(idx);
          }
        }
        if (matchingIndices.length === 0) break;

        let chosenPoolIndex = matchingIndices[0]!;

        if (config.balanceOvrEnabled) {
          const entries = clubEntries.get(club.id)!;
          const clubAvg = getClubRunningAverage(entries);
          const allClubAvgs = orderedClubs
            .map((c) => getClubRunningAverage(clubEntries.get(c.id) ?? []))
            .filter((avg) => avg > 0);
          const targetAvg =
            allClubAvgs.length > 0 ? computeAverage(allClubAvgs) : poolAverageOvr;

          const desiredOvr =
            clubAvg > 0 ? targetAvg + (targetAvg - clubAvg) * 1.5 : targetAvg;

          const ranked = matchingIndices
            .map((poolIdx) => ({
              poolIdx,
              playerId: availablePool[poolIdx]!.id,
              dist:
                Math.abs(availablePool[poolIdx]!.overall - desiredOvr) +
                rng() * 1.8,
            }))
            .sort((a, b) => {
              if (a.dist !== b.dist) return a.dist - b.dist;
              return compareCodepoint(a.playerId, b.playerId);
            });

          chosenPoolIndex = ranked[0]!.poolIdx;
        }

        const chosenPlayer = availablePool.splice(chosenPoolIndex, 1)[0]!;
        usedPlayerIds.add(chosenPlayer.id);
        clubEntries.get(club.id)!.push({
          player: chosenPlayer,
          category,
          source: "drawn",
          matchedRuleId: null,
        });
        remPos[category] -= 1;
      }
    }
  }

  // Fase 3: Polimento determinístico multi-par respeitando targetSpread e preservando 100% das cotas e pré-alocações
  let swapsPerformed = 0;
  const targetSpread = config.maxOvrSpreadTenths / 10;

  if (config.balanceOvrEnabled && orderedClubs.length >= 2) {
    for (let iter = 0; iter < MAX_BALANCE_SWAPS; iter++) {
      const rankedClubs = orderedClubIds
        .map((clubId) => ({
          clubId,
          avg: getClubRunningAverage(clubEntries.get(clubId) ?? []),
        }))
        .sort((a, b) => {
          if (b.avg !== a.avg) return b.avg - a.avg;
          return compareCodepoint(a.clubId, b.clubId);
        });

      const currentSpread =
        rankedClubs[0]!.avg - rankedClubs[rankedClubs.length - 1]!.avg;
      if (currentSpread <= targetSpread) {
        break;
      }

      let executedSwap = false;

      // Avalia pares (mais forte -> mais fraco) caso o par extremo não tenha troca compatível
      for (
        let hiIdx = 0;
        hiIdx < rankedClubs.length - 1 && !executedSwap;
        hiIdx++
      ) {
        const high = rankedClubs[hiIdx]!;
        const strongList = clubEntries.get(high.clubId)!;
        if (strongList.length === 0) continue;

        for (
          let loIdx = rankedClubs.length - 1;
          loIdx > hiIdx && !executedSwap;
          loIdx--
        ) {
          const low = rankedClubs[loIdx]!;
          const pairSpread = high.avg - low.avg;
          if (pairSpread <= targetSpread * 0.5) continue;

          const weakList = clubEntries.get(low.clubId)!;
          if (weakList.length === 0) continue;

          const idealDelta = (pairSpread * strongList.length) / 2;
          let bestSwap: { i: number; j: number; score: number } | null = null;

          // Pré-computa contagem atual de cada faixa por clube (regras disjuntas) para permitir
          // trocas entre faixas distintas sempre que ambos os clubes mantiverem >= cota mínima.
          const highRuleCounts = new Map<string, number>();
          const lowRuleCounts = new Map<string, number>();
          for (const rule of canonicalRules) {
            highRuleCounts.set(
              rule.id,
              strongList.filter((e) => doesPlayerMatchRule(e.player.overall, rule))
                .length,
            );
            lowRuleCounts.set(
              rule.id,
              weakList.filter((e) => doesPlayerMatchRule(e.player.overall, rule))
                .length,
            );
          }

          for (let i = 0; i < strongList.length; i++) {
            const entryA = strongList[i]!;
            if (entryA.source === "pre_allocated") continue;
            const ruleA = rulesStructure.valid
              ? (canonicalRules.find((r) =>
                  doesPlayerMatchRule(entryA.player.overall, r),
                ) ?? null)
              : null;
            const sigA = getMatchingRuleIdsSignature(
              entryA.player.overall,
              canonicalRules,
            );

            for (let j = 0; j < weakList.length; j++) {
              const entryB = weakList[j]!;
              if (entryB.source === "pre_allocated") continue;
              if (entryA.category !== entryB.category) continue;

              const diff = entryA.player.overall - entryB.player.overall;
              if (diff <= 0) continue;

              const sigB = getMatchingRuleIdsSignature(
                entryB.player.overall,
                canonicalRules,
              );

              if (sigA !== sigB) {
                if (!rulesStructure.valid) continue;
                const ruleB =
                  canonicalRules.find((r) =>
                    doesPlayerMatchRule(entryB.player.overall, r),
                  ) ?? null;
                if (
                  ruleA &&
                  (highRuleCounts.get(ruleA.id) ?? 0) - 1 < ruleA.quantity
                ) {
                  continue;
                }
                if (
                  ruleB &&
                  (lowRuleCounts.get(ruleB.id) ?? 0) - 1 < ruleB.quantity
                ) {
                  continue;
                }
              }

              const nextHighAvg =
                (high.avg * strongList.length - diff) / strongList.length;
              const nextLowAvg =
                (low.avg * weakList.length + diff) / weakList.length;
              const nextPairSpread = Math.abs(nextHighAvg - nextLowAvg);
              if (nextPairSpread >= pairSpread - 0.001) continue;

              const score = Math.abs(diff - idealDelta);
              if (!bestSwap || score < bestSwap.score) {
                bestSwap = { i, j, score };
              }
            }
          }

          if (bestSwap) {
            const tmp = strongList[bestSwap.i]!;
            strongList[bestSwap.i] = weakList[bestSwap.j]!;
            weakList[bestSwap.j] = tmp;
            swapsPerformed += 1;
            executedSwap = true;
          }
        }
      }

      if (!executedSwap) break;
    }
  }

  // Montagem final dos resultados por clube + pool de excedentes ordenada determinísticamente
  const clubResults: ClubDraftResult[] = orderedClubs.map((club, index) =>
    buildClubResult(
      club,
      index,
      divisionByClubId.get(club.id) ?? null,
      clubEntries.get(club.id) ?? [],
      setup.positionCounts,
      canonicalRules,
    ),
  );

  const surplusPlayers = [...availablePool].sort((a, b) => {
    if (b.overall !== a.overall) return b.overall - a.overall;
    const nameCmp = compareCodepoint(
      a.name.toLowerCase(),
      b.name.toLowerCase(),
    );
    if (nameCmp !== 0) return nameCmp;
    return compareCodepoint(a.id, b.id);
  });

  // Fase 4: Auditoria independente completa sobre o resultado final
  const seenInClubs = new Set<string>();
  const seenInSurplus = new Set<string>();
  let duplicatePlayersCount = 0;
  let totalAssignedPlayers = 0;
  let totalPreAllocatedUsed = 0;
  let totalDrawnPlayers = 0;

  for (const clubRes of clubResults) {
    totalPreAllocatedUsed += clubRes.preAllocatedCount;
    totalDrawnPlayers += clubRes.drawnCount;
    for (const entry of clubRes.players) {
      totalAssignedPlayers += 1;
      if (seenInClubs.has(entry.player.id)) {
        duplicatePlayersCount += 1;
      } else {
        seenInClubs.add(entry.player.id);
      }
    }
  }

  for (const surplus of surplusPlayers) {
    if (seenInClubs.has(surplus.id) || seenInSurplus.has(surplus.id)) {
      duplicatePlayersCount += 1;
    } else {
      seenInSurplus.add(surplus.id);
    }
  }

  const clubAvgs = clubResults.map((res) => res.averageOvr);
  const highestClubAvgOvr = clubAvgs.length > 0 ? Math.max(...clubAvgs) : 0;
  const lowestClubAvgOvr = clubAvgs.length > 0 ? Math.min(...clubAvgs) : 0;
  const ovrSpread =
    Math.round((highestClubAvgOvr - lowestClubAvgOvr) * 100) / 100;
  const overallAverageOvr = computeAverage(clubAvgs);
  const clubsMeetingAllRules = clubResults.filter(
    (res) => res.allRulesSatisfied,
  ).length;

  const expectedTotalPerClub =
    setup.positionCounts.goalkeepers +
    setup.positionCounts.defenders +
    setup.positionCounts.midfielders +
    setup.positionCounts.forwards;

  const totalPreAllocsCount = canonicalPreAllocations.length;
  const preAllocOkCount = totalPreAllocsCount - preAllocInvalidCount;

  const clubsWithExactSize = clubResults.filter(
    (res) => res.players.length === expectedTotalPerClub,
  ).length;

  const clubsWithExactPositions = clubResults.filter((res) =>
    POSITION_CATEGORIES.every(
      (cat) =>
        res.positionCounts[cat] ===
        setup.positionCounts[CATEGORY_TO_FIELD[cat]],
    ),
  ).length;

  const clubsWithAllOvrRules = clubResults.filter((res) =>
    res.overallRuleCompliance.every((item) => item.satisfied),
  ).length;

  const poolAccountedFor =
    duplicatePlayersCount === 0 &&
    totalAssignedPlayers + surplusPlayers.length === uniquePlayers.length;

  const ruleAudits: DraftRuleAuditItem[] = [
    {
      code: "PRE_ALLOCATIONS",
      status:
        totalPreAllocsCount === 0 || preAllocInvalidCount === 0
          ? "pass"
          : "fail",
      messageKey: "draft.audit.pre_allocations",
      params: { satisfied: preAllocOkCount, total: totalPreAllocsCount },
      label: "Pré-alocações travadas",
      detail:
        totalPreAllocsCount === 0
          ? "Nenhuma pré-alocação definida"
          : `${preAllocOkCount}/${totalPreAllocsCount} nos clubes alvo`,
    },
    {
      code: "SQUAD_SIZE",
      status:
        clubResults.length > 0 && clubsWithExactSize === clubResults.length
          ? "pass"
          : "fail",
      messageKey: "draft.audit.squad_size",
      params: {
        satisfied: clubsWithExactSize,
        totalClubs: clubResults.length,
        expectedSize: expectedTotalPerClub,
      },
      label: "Tamanho de elenco",
      detail: `${clubsWithExactSize}/${clubResults.length} clubes com ${expectedTotalPerClub} atletas`,
    },
    {
      code: "POSITION_QUOTAS",
      status:
        clubResults.length > 0 && clubsWithExactPositions === clubResults.length
          ? "pass"
          : "fail",
      messageKey: "draft.audit.position_quotas",
      params: {
        satisfied: clubsWithExactPositions,
        totalClubs: clubResults.length,
      },
      label: "Cotas por posição",
      detail: `${clubsWithExactPositions}/${clubResults.length} clubes (GK/DEF/MID/FWD)`,
    },
    {
      code: "OVERALL_RULES",
      status:
        rulesStructure.valid &&
        clubResults.length > 0 &&
        (canonicalRules.length === 0 ||
          clubsWithAllOvrRules === clubResults.length)
          ? "pass"
          : "fail",
      messageKey: "draft.audit.overall_rules",
      params: {
        satisfied: clubsWithAllOvrRules,
        totalClubs: clubResults.length,
        rulesCount: canonicalRules.length,
      },
      label: "Faixas de Overall",
      detail: !rulesStructure.valid
        ? rulesStructure.hasDuplicateIds
          ? "IDs duplicados detectados nas faixas de Overall"
          : !rulesStructure.isDisjoint
            ? "Faixas de Overall sobrepostas (devem ser disjuntas)"
            : "Faixas de Overall fora dos limites válidos (1–99)"
        : canonicalRules.length === 0
          ? clubResults.length > 0
            ? "Sem restrições de faixa"
            : "Nenhum clube selecionado"
          : `${clubsWithAllOvrRules}/${clubResults.length} clubes em ${canonicalRules.length} faixas`,
    },
    {
      code: "OVR_BALANCE",
      status: !config.balanceOvrEnabled
        ? "pass"
        : ovrSpread <= targetSpread
          ? "pass"
          : "warning",
      messageKey: "draft.audit.ovr_balance",
      params: { spread: ovrSpread, targetSpread },
      label: "Equilíbrio de OVR",
      detail: config.balanceOvrEnabled
        ? `Δ ${formatOvrAverage(ovrSpread)} (meta ≤ ${formatOvrAverage(targetSpread)})`
        : `Livre (Δ ${formatOvrAverage(ovrSpread)})`,
    },
    {
      code: "POOL_INTEGRITY",
      status: poolAccountedFor ? "pass" : "fail",
      messageKey: "draft.audit.pool_integrity",
      params: {
        duplicates: duplicatePlayersCount,
        surplus: surplusPlayers.length,
      },
      label: "Integridade da pool",
      detail: poolAccountedFor
        ? `0 duplicatas • ${surplusPlayers.length} excedentes`
        : `${duplicatePlayersCount} duplicata(s) ou divergência de pool`,
    },
  ];

  const hasHardRuleFailures = ruleAudits.some((item) => item.status === "fail");
  const isFullyCompliant = ruleAudits.every((item) => item.status === "pass");

  return {
    engineVersion: DRAFT_ENGINE_VERSION,
    configVersion: config.configVersion ?? DRAFT_CONFIG_VERSION,
    isDryRun: true,
    snapshotFingerprint,
    seed: normalizedSeed,
    orderedClubIds,
    clubResults,
    surplusPlayers,
    metrics: {
      overallAverageOvr,
      highestClubAvgOvr,
      lowestClubAvgOvr,
      ovrSpread,
      totalAssignedPlayers,
      totalPreAllocatedUsed,
      totalDrawnPlayers,
      surplusCount: surplusPlayers.length,
      duplicatePlayersCount,
      swapsPerformed,
      clubsMeetingAllRules,
      totalClubs: clubResults.length,
    },
    ruleAudits,
    isFullyCompliant,
    hasHardRuleFailures,
  };
}
