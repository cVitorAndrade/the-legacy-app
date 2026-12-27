import {
  MAX_OVR,
  MIN_OVR,
  applyPercentHalfUpNumber,
  type OvrReferenceValueTier,
} from "@repo/contracts";
import {
  DEFAULT_OPENING_BID_OVR_PERCENT,
  MAX_OPENING_BID_OVR_PERCENT,
  MIN_OPENING_BID_OVR_PERCENT,
  type OpeningAuctionPricingPolicy,
  type PositionCategory,
} from "./draft-types";

export const FEASIBILITY_POSITION_ORDER: readonly PositionCategory[] = [
  "GK",
  "DEF",
  "MID",
  "FWD",
];

const CATEGORY_INDEX: Record<PositionCategory, number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  FWD: 3,
};

export interface FeasibilityOverallRule {
  id: string;
  range: {
    min: number;
    max: number;
  };
  quantity: number;
}

export interface FeasibilityPlayerInput {
  id: string;
  category: PositionCategory;
  overall: number;
  openingBid?: number;
}

export interface FeasibilityClubDemand {
  clubId: string;
  remainingPositions: Record<PositionCategory, number>;
  remainingOverallRules: Record<string, number>;
  remainingSlots: number;
}

export interface DraftFeasibilityWitness {
  /** Mapa de índice do clube -> [catIdx][bucketIdx] = quantidade alocada */
  allocationsByClubIndex: number[][][];
  clubIndexById: ReadonlyMap<string, number>;
}

export interface DraftFeasibilityCheckResult {
  clubFeasible: boolean;
  roomFeasible: boolean;
  clubBlockingCategory: PositionCategory | null;
  clubBlockingRule: FeasibilityOverallRule | null;
  roomBlockingCategory: PositionCategory | null;
  roomBlockingRule: FeasibilityOverallRule | null;
  witness: DraftFeasibilityWitness | null;
}

export type OverallRuleStructureErrorCode =
  | "DUPLICATE_OVERALL_RULE_ID"
  | "OVERLAPPING_OVERALL_RULES"
  | "INVALID_OVERALL_RULE_RANGE"
  | "INVALID_OVERALL_RULE_QUANTITY";

export interface OverallRuleStructureViolation {
  code: OverallRuleStructureErrorCode;
  ruleId: string;
  conflictingRuleId?: string;
  min?: number;
  max?: number;
}

export interface OverallRuleStructureValidationResult {
  valid: boolean;
  isDisjoint: boolean;
  hasDuplicateIds: boolean;
  errors: OverallRuleStructureViolation[];
}

export interface InitialSetupFeasibilityResult {
  feasible: boolean;
  blockingCategory: PositionCategory | null;
  blockingRule: FeasibilityOverallRule | null;
  structureError?: OverallRuleStructureViolation | null;
}

export interface AuctionBudgetCheckResult {
  clubAffordable: boolean;
  roomAffordable: boolean;
  minRequiredReserve: number;
  maxAllowedBid: number;
}

export interface DraftFeasibilityEvaluator {
  readonly isDisjointRules: boolean;
  readonly hasValidRulesStructure: boolean;
  readonly ruleStructureErrors: readonly OverallRuleStructureViolation[];
  isCurrentStateFeasible(): boolean;
  getInitialWitness(): DraftFeasibilityWitness | null;
  resolveBucketIndex(overall: number): number;
  checkHypotheticalPick(
    clubId: string,
    player: FeasibilityPlayerInput,
  ): DraftFeasibilityCheckResult;
  computeClubMinReserveForRemaining(
    clubId: string,
    minReservePerSlot: number,
  ): number | null;
  computeClubMinReserveAfterPick(
    clubId: string,
    player: FeasibilityPlayerInput,
    minReservePerSlot: number,
  ): number | null;
  computeClubMinReserveAfterOneBestSlot(
    clubId: string,
    minReservePerSlot: number,
  ): number | null;
  checkMultiClubOpeningBudgets(params: {
    budgetsByClubId: ReadonlyMap<string, number>;
    minReservePerSlot: number;
    useOvrReferenceOpeningBid: boolean;
  }): boolean;
  checkAuctionBudgetAfterWin(params: {
    clubId: string;
    player: FeasibilityPlayerInput;
    bidAmount: number;
    budgetsByClubId: ReadonlyMap<string, number>;
    minReservePerSlot: number;
    useOvrReferenceOpeningBid: boolean;
  }): AuctionBudgetCheckResult;
}

interface InternalClubDemand {
  clubId: string;
  catDem: number[]; // length 4
  ruleDem: number[]; // length R
  totalRem: number;
}

interface McfEdge {
  to: number;
  rev: number;
  cap: number;
  cost: number;
}

/**
 * Min-Cost Max-Flow determinístico (Successive Shortest Path com SPFA) otimizado
 * para grafos compactos (~12 nós, ~30 arestas) da matriz Posição × Faixas de OVR.
 */
class CompactMinCostMaxFlow {
  readonly adj: McfEdge[][];
  private readonly n: number;

  constructor(n: number) {
    this.n = n;
    this.adj = Array.from({ length: n }, () => []);
  }

  addEdge(u: number, v: number, cap: number, cost: number): number {
    if (cap <= 0) return -1;
    const idx = this.adj[u]!.length;
    this.adj[u]!.push({ to: v, rev: this.adj[v]!.length, cap, cost });
    this.adj[v]!.push({ to: u, rev: idx, cap: 0, cost: -cost });
    return idx;
  }

  solve(s: number, t: number, maxFlowLimit: number): { flow: number; cost: number } {
    let flow = 0;
    let totalCost = 0;
    const dist = Array<number>(this.n).fill(Number.MAX_SAFE_INTEGER);
    const parentV = new Int32Array(this.n);
    const parentE = new Int32Array(this.n);
    const inQueue = new Uint8Array(this.n);

    while (flow < maxFlowLimit) {
      dist.fill(Number.MAX_SAFE_INTEGER);
      parentV.fill(-1);
      inQueue.fill(0);
      dist[s] = 0;
      const queue: number[] = [s];
      inQueue[s] = 1;

      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head]!;
        inQueue[u] = 0;
        const edges = this.adj[u]!;
        for (let i = 0; i < edges.length; i += 1) {
          const edge = edges[i]!;
          if (
            edge.cap > 0 &&
            dist[u]! !== Number.MAX_SAFE_INTEGER &&
            dist[u]! + edge.cost < dist[edge.to]!
          ) {
            dist[edge.to] = dist[u]! + edge.cost;
            parentV[edge.to] = u;
            parentE[edge.to] = i;
            if (inQueue[edge.to] === 0) {
              inQueue[edge.to] = 1;
              queue.push(edge.to);
            }
          }
        }
      }

      if (parentV[t] === -1) break;

      let push = maxFlowLimit - flow;
      for (let v = t; v !== s; v = parentV[v]!) {
        const u = parentV[v]!;
        const edge = this.adj[u]![parentE[v]!]!;
        if (edge.cap < push) {
          push = edge.cap;
        }
      }

      flow += push;
      totalCost += push * dist[t]!;

      for (let v = t; v !== s; v = parentV[v]!) {
        const u = parentV[v]!;
        const ei = parentE[v]!;
        const edge = this.adj[u]![ei]!;
        edge.cap -= push;
        this.adj[v]![edge.rev]!.cap += push;
      }
    }

    return { flow, cost: totalCost };
  }
}

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function areOverallRulesDisjoint(
  rules: readonly FeasibilityOverallRule[],
): boolean {
  if (rules.length <= 1) return true;
  const sorted = [...rules].sort((a, b) => {
    if (a.range.min !== b.range.min) return a.range.min - b.range.min;
    return a.range.max - b.range.max;
  });
  for (let i = 0; i < sorted.length - 1; i += 1) {
    if (sorted[i]!.range.max >= sorted[i + 1]!.range.min) {
      return false;
    }
  }
  return true;
}

/**
 * Verifica se existe duplicação de `rule.id` nas regras de OVR (T01-08).
 */
export function hasDuplicateOverallRuleIds(
  rules: readonly FeasibilityOverallRule[],
): boolean {
  const seen = new Set<string>();
  for (const rule of rules) {
    const normalizedId = rule.id.trim();
    if (!normalizedId || seen.has(normalizedId)) {
      return true;
    }
    seen.add(normalizedId);
  }
  return false;
}

/**
 * Regra: DRF-OVR-01, DRF-VAL-01 (A04-07, T01-08) — valida que todas as faixas de Overall
 * estão dentro de 1..99, têm `quantity >= 1`, `id` único e são estritamente disjuntas entre si.
 */
export function validateOverallRulesStructure(
  rules: readonly FeasibilityOverallRule[],
): OverallRuleStructureValidationResult {
  const errors: OverallRuleStructureViolation[] = [];
  const seenIds = new Set<string>();
  let hasDuplicateIds = false;

  for (const rule of rules) {
    const normalizedId = rule.id.trim();
    if (!normalizedId || seenIds.has(normalizedId)) {
      hasDuplicateIds = true;
      errors.push({
        code: "DUPLICATE_OVERALL_RULE_ID",
        ruleId: rule.id,
        min: rule.range.min,
        max: rule.range.max,
      });
    } else {
      seenIds.add(normalizedId);
    }

    if (
      !Number.isInteger(rule.range.min) ||
      !Number.isInteger(rule.range.max) ||
      rule.range.min < MIN_OVR ||
      rule.range.max > MAX_OVR ||
      rule.range.min > rule.range.max
    ) {
      errors.push({
        code: "INVALID_OVERALL_RULE_RANGE",
        ruleId: rule.id,
        min: rule.range.min,
        max: rule.range.max,
      });
    }

    if (!Number.isInteger(rule.quantity) || rule.quantity < 1) {
      errors.push({
        code: "INVALID_OVERALL_RULE_QUANTITY",
        ruleId: rule.id,
        min: rule.range.min,
        max: rule.range.max,
      });
    }
  }

  const sorted = [...rules].sort((a, b) => {
    if (a.range.min !== b.range.min) return a.range.min - b.range.min;
    if (a.range.max !== b.range.max) return a.range.max - b.range.max;
    return compareCodepoint(a.id, b.id);
  });

  let isDisjoint = true;
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = sorted[i]!;
    const next = sorted[i + 1]!;
    if (current.range.max >= next.range.min) {
      isDisjoint = false;
      errors.push({
        code: "OVERLAPPING_OVERALL_RULES",
        ruleId: current.id,
        conflictingRuleId: next.id,
        min: Math.max(current.range.min, next.range.min),
        max: Math.min(current.range.max, next.range.max),
      });
    }
  }

  return {
    valid: errors.length === 0,
    isDisjoint,
    hasDuplicateIds,
    errors,
  };
}

function matchesRule(overall: number, rule: FeasibilityOverallRule): boolean {
  return overall >= rule.range.min && overall <= rule.range.max;
}

function cloneMatrix(matrix: readonly (readonly number[])[]): number[][] {
  return matrix.map((row) => [...row]);
}

function cloneWitnessAllocations(allocs: readonly number[][][]): number[][][] {
  return allocs.map((mat) => mat.map((row) => [...row]));
}

/**
 * Resolve viabilidade (e custo mínimo) de uma entidade única (um clube ou o agregado
 * global) quando as faixas de Overall são disjuntas.
 *
 * Grafo exato (~12 nós):
 *   S -> categoria c (cap = catDem[c])
 *   categoria c -> bucket b (cap = supply[c][b], cost = cellCost[c][b])
 *   bucket r (0..R-1) -> T (cap = ruleDem[r])
 *   bucket b (0..R) -> W -> T (cap = wild = totalDem - sum(ruleDem))
 */
function solveSingleDisjointFlow(
  supply: readonly (readonly number[])[],
  catDem: readonly number[],
  ruleDem: readonly number[],
  cellCost?: readonly (readonly number[])[],
  wildBucketCap?: readonly number[],
  wildBucketCost?: readonly number[],
): { allocation: number[][]; cost: number } | null {
  const C = 4;
  const R = ruleDem.length;
  const B = R + 1;

  let totalDem = 0;
  let totalRuleDem = 0;
  for (let c = 0; c < C; c += 1) {
    const d = catDem[c]!;
    if (d < 0) return null;
    totalDem += d;
  }
  for (let r = 0; r < R; r += 1) {
    const q = ruleDem[r]!;
    if (q < 0) return null;
    totalRuleDem += q;
  }
  if (totalRuleDem > totalDem) return null;
  if (totalDem === 0) {
    return {
      allocation: Array.from({ length: C }, () => Array<number>(B).fill(0)),
      cost: 0,
    };
  }

  const wild = totalDem - totalRuleDem;
  const S = 0;
  const catBase = 1;
  const bucketBase = 1 + C;
  const W = bucketBase + B;
  const T = W + 1;
  const mcmf = new CompactMinCostMaxFlow(T + 1);

  const edgeRefs: Array<{ c: number; b: number; edgeIdx: number }> = [];
  for (let c = 0; c < C; c += 1) {
    const dem = catDem[c]!;
    if (dem > 0) {
      mcmf.addEdge(S, catBase + c, dem, 0);
    }
    for (let b = 0; b < B; b += 1) {
      const cap = supply[c]![b]!;
      if (cap > 0) {
        const cost = cellCost ? cellCost[c]![b]! : 0;
        const edgeIdx = mcmf.addEdge(catBase + c, bucketBase + b, cap, cost);
        edgeRefs.push({ c, b, edgeIdx });
      }
    }
  }

  for (let r = 0; r < R; r += 1) {
    const req = ruleDem[r]!;
    if (req > 0) {
      mcmf.addEdge(bucketBase + r, T, req, 0);
    }
  }

  if (wild > 0) {
    for (let b = 0; b < B; b += 1) {
      const cap = wildBucketCap ? wildBucketCap[b]! : totalDem;
      if (cap > 0) {
        const wildEdgeCost = wildBucketCost
          ? wildBucketCost[b]!
          : cellCost
            ? b === R
              ? 0
              : 10
            : 0;
        mcmf.addEdge(bucketBase + b, W, Math.min(totalDem, cap), wildEdgeCost);
      }
    }
    mcmf.addEdge(W, T, wild, 0);
  }

  const result = mcmf.solve(S, T, totalDem);
  if (result.flow !== totalDem) {
    return null;
  }

  const allocation = Array.from({ length: C }, () => Array<number>(B).fill(0));
  for (const ref of edgeRefs) {
    const capLeft = mcmf.adj[catBase + ref.c]![ref.edgeIdx]!.cap;
    allocation[ref.c]![ref.b] = supply[ref.c]![ref.b]! - capLeft;
  }

  return { allocation, cost: result.cost };
}

/**
 * Calcula o custo mínimo exato em moeda para um clube completar suas vagas restantes
 * usando os lances iniciais reais dos atletas disponíveis (modo Leilão de Abertura).
 */
function solveSingleClubMinBudgetDisjoint(
  sortedBidsByCell: readonly (readonly (readonly number[])[])[],
  catDem: readonly number[],
  ruleDem: readonly number[],
): { cost: number; allocation: number[][] } | null {
  const C = 4;
  const R = ruleDem.length;
  const B = R + 1;

  let totalDem = 0;
  let totalRuleDem = 0;
  for (let c = 0; c < C; c += 1) {
    const d = catDem[c]!;
    if (d < 0) return null;
    totalDem += d;
  }
  for (let r = 0; r < R; r += 1) {
    const q = ruleDem[r]!;
    if (q < 0) return null;
    totalRuleDem += q;
  }
  if (totalRuleDem > totalDem) return null;
  if (totalDem === 0) {
    return {
      cost: 0,
      allocation: Array.from({ length: C }, () => Array<number>(B).fill(0)),
    };
  }

  const wild = totalDem - totalRuleDem;
  const S = 0;
  const catBase = 1;
  const bucketBase = 1 + C;
  const W = bucketBase + B;
  const T = W + 1;
  const mcmf = new CompactMinCostMaxFlow(T + 1);

  const edgeRefs: Array<{ c: number; b: number; edgeIdx: number; origCap: number }> =
    [];

  for (let c = 0; c < C; c += 1) {
    const dem = catDem[c]!;
    if (dem <= 0) continue;
    mcmf.addEdge(S, catBase + c, dem, 0);

    for (let b = 0; b < B; b += 1) {
      const bids = sortedBidsByCell[c]![b]!;
      const limit = Math.min(dem, bids.length);
      // Agrupa preços iguais em uma única aresta com capacidade = multiplicidade
      let idx = 0;
      while (idx < limit) {
        const price = bids[idx]!;
        let count = 1;
        while (idx + count < limit && bids[idx + count] === price) {
          count += 1;
        }
        const edgeIdx = mcmf.addEdge(catBase + c, bucketBase + b, count, price);
        edgeRefs.push({ c, b, edgeIdx, origCap: count });
        idx += count;
      }
    }
  }

  for (let r = 0; r < R; r += 1) {
    if (ruleDem[r]! > 0) {
      mcmf.addEdge(bucketBase + r, T, ruleDem[r]!, 0);
    }
  }
  if (wild > 0) {
    for (let b = 0; b < B; b += 1) {
      mcmf.addEdge(bucketBase + b, W, totalDem, 0);
    }
    mcmf.addEdge(W, T, wild, 0);
  }

  const res = mcmf.solve(S, T, totalDem);
  if (res.flow !== totalDem) return null;

  const allocation = Array.from({ length: C }, () => Array<number>(B).fill(0));
  for (const ref of edgeRefs) {
    const usedCap =
      ref.origCap - mcmf.adj[catBase + ref.c]![ref.edgeIdx]!.cap;
    allocation[ref.c]![ref.b]! += usedCap;
  }

  return { cost: Math.round(res.cost), allocation };
}

/**
 * Verifica rigorosamente se uma solução testemunha satisfaz todas as restrições
 * de oferta da pool, cotas posicionais de cada clube e faixas mínimas de OVR.
 */
function verifyWitness(
  supply: readonly (readonly number[])[],
  clubs: readonly InternalClubDemand[],
  allocations: readonly number[][][],
  bucketMatchesRule: readonly (readonly boolean[])[],
): boolean {
  const C = 4;
  const B = supply[0]?.length ?? 0;
  const R = clubs[0]?.ruleDem.length ?? 0;

  if (allocations.length !== clubs.length) return false;

  const used = Array.from({ length: C }, () => Array<number>(B).fill(0));

  for (let j = 0; j < clubs.length; j += 1) {
    const cl = clubs[j]!;
    const alloc = allocations[j]!;
    const ruleSatisfied = Array<number>(R).fill(0);

    for (let c = 0; c < C; c += 1) {
      let catSum = 0;
      for (let b = 0; b < B; b += 1) {
        const v = alloc[c]![b]!;
        if (v < 0 || !Number.isInteger(v)) return false;
        catSum += v;
        used[c]![b]! += v;
        if (v > 0) {
          for (let r = 0; r < R; r += 1) {
            if (bucketMatchesRule[b]![r]) {
              ruleSatisfied[r]! += v;
            }
          }
        }
      }
      if (catSum !== cl.catDem[c]!) return false;
    }

    for (let r = 0; r < R; r += 1) {
      if (ruleSatisfied[r]! < cl.ruleDem[r]!) return false;
    }
  }

  for (let c = 0; c < C; c += 1) {
    for (let b = 0; b < B; b += 1) {
      if (used[c]![b]! > supply[c]![b]!) return false;
    }
  }

  return true;
}

/**
 * Diagnóstico preciso de qual regra/categoria causou inviabilidade para UM clube.
 */
function diagnoseClubBlocking(
  supply: readonly (readonly number[])[],
  club: InternalClubDemand,
  rules: readonly FeasibilityOverallRule[],
  bucketMatchesRule: readonly (readonly boolean[])[],
): {
  category: PositionCategory | null;
  rule: FeasibilityOverallRule | null;
} {
  const C = 4;
  const B = supply[0]?.length ?? 0;

  // 1. Verifica oferta insuficiente em alguma categoria isolada
  for (let c = 0; c < C; c += 1) {
    if (club.catDem[c]! <= 0) continue;
    let totalInCat = 0;
    for (let b = 0; b < B; b += 1) totalInCat += supply[c]![b]!;
    if (totalInCat < club.catDem[c]!) {
      return { category: FEASIBILITY_POSITION_ORDER[c]!, rule: null };
    }
  }

  // 2. Verifica cada regra obrigatória dentro das categorias ainda abertas para o clube
  const openCats: number[] = [];
  for (let c = 0; c < C; c += 1) {
    if (club.catDem[c]! > 0) openCats.push(c);
  }

  for (let r = 0; r < rules.length; r += 1) {
    if (club.ruleDem[r]! <= 0) continue;
    let availInOpenCats = 0;
    for (const c of openCats) {
      let availInCatForR = 0;
      for (let b = 0; b < B; b += 1) {
        if (bucketMatchesRule[b]![r]) availInCatForR += supply[c]![b]!;
      }
      availInOpenCats += Math.min(club.catDem[c]!, availInCatForR);
    }
    if (availInOpenCats < club.ruleDem[r]!) {
      // Categoria com maior déficit sem cobertura nessa faixa (ex.: GK sem atletas 70–79)
      let culpritCat: PositionCategory | null =
        openCats.length === 1 ? FEASIBILITY_POSITION_ORDER[openCats[0]!]! : null;
      if (!culpritCat && openCats.length > 0) {
        for (const c of openCats) {
          let availInC = 0;
          for (let b = 0; b < B; b += 1) {
            if (bucketMatchesRule[b]![r]) availInC += supply[c]![b]!;
          }
          if (availInC === 0) {
            culpritCat = FEASIBILITY_POSITION_ORDER[c]!;
            break;
          }
        }
        culpritCat ??= FEASIBILITY_POSITION_ORDER[openCats[0]!]!;
      }
      return { category: culpritCat, rule: rules[r]! };
    }
  }

  // 3. Fallback: primeira regra não satisfeita + primeira categoria aberta
  for (let r = 0; r < rules.length; r += 1) {
    if (club.ruleDem[r]! > 0) {
      return {
        category:
          openCats.length > 0 ? FEASIBILITY_POSITION_ORDER[openCats[0]!]! : null,
        rule: rules[r]!,
      };
    }
  }

  return {
    category:
      openCats.length > 0 ? FEASIBILITY_POSITION_ORDER[openCats[0]!]! : null,
    rule: null,
  };
}

/**
 * Condições necessárias globais (fluxo agregado + Hall nos 15 subconjuntos de categorias).
 * Devolve diagnóstico se encontrar gargalo imediato.
 */
function checkGlobalNecessaryDisjoint(
  supply: readonly (readonly number[])[],
  clubs: readonly InternalClubDemand[],
  rules: readonly FeasibilityOverallRule[],
): {
  ok: boolean;
  blockingCategory: PositionCategory | null;
  blockingRule: FeasibilityOverallRule | null;
} {
  const C = 4;
  const R = rules.length;

  const aggCat = [0, 0, 0, 0];
  const aggRule = Array<number>(R).fill(0);

  for (const cl of clubs) {
    let sumC = 0;
    let sumR = 0;
    for (let c = 0; c < C; c += 1) {
      if (cl.catDem[c]! < 0) {
        return {
          ok: false,
          blockingCategory: FEASIBILITY_POSITION_ORDER[c]!,
          blockingRule: null,
        };
      }
      sumC += cl.catDem[c]!;
      aggCat[c]! += cl.catDem[c]!;
    }
    for (let r = 0; r < R; r += 1) {
      if (cl.ruleDem[r]! < 0) {
        return { ok: false, blockingCategory: null, blockingRule: rules[r]! };
      }
      sumR += cl.ruleDem[r]!;
      aggRule[r]! += cl.ruleDem[r]!;
    }
    if (sumR > sumC) {
      const unmetIdx = cl.ruleDem.findIndex((v) => v > 0);
      return {
        ok: false,
        blockingCategory: null,
        blockingRule: unmetIdx >= 0 ? rules[unmetIdx]! : null,
      };
    }
  }

  // Condição de Hall nos 15 subconjuntos não-vazios de categorias
  for (let catMask = 1; catMask < 16; catMask += 1) {
    for (let r = 0; r < R; r += 1) {
      let availInU = 0;
      let firstCatInMask = -1;
      for (let c = 0; c < C; c += 1) {
        if ((catMask & (1 << c)) !== 0) {
          if (firstCatInMask === -1) firstCatInMask = c;
          availInU += supply[c]![r]!;
        }
      }

      let forcedInU = 0;
      for (const cl of clubs) {
        if (cl.ruleDem[r]! <= 0) continue;
        let outsideSlots = 0;
        for (let c = 0; c < C; c += 1) {
          if ((catMask & (1 << c)) === 0) {
            outsideSlots += cl.catDem[c]!;
          }
        }
        const forced = cl.ruleDem[r]! - outsideSlots;
        if (forced > 0) forcedInU += forced;
      }

      if (forcedInU > availInU) {
        return {
          ok: false,
          blockingCategory:
            firstCatInMask >= 0
              ? FEASIBILITY_POSITION_ORDER[firstCatInMask]!
              : null,
          blockingRule: rules[r]!,
        };
      }
    }

    // União de todas as regras obrigatórias no subconjunto catMask
    if (R >= 2) {
      let availAllRulesInU = 0;
      let firstCatInMask = -1;
      for (let c = 0; c < C; c += 1) {
        if ((catMask & (1 << c)) !== 0) {
          if (firstCatInMask === -1) firstCatInMask = c;
          for (let r = 0; r < R; r += 1) availAllRulesInU += supply[c]![r]!;
        }
      }
      let forcedAllRulesInU = 0;
      for (const cl of clubs) {
        let sumR = 0;
        for (let r = 0; r < R; r += 1) sumR += cl.ruleDem[r]!;
        if (sumR <= 0) continue;
        let outsideSlots = 0;
        for (let c = 0; c < C; c += 1) {
          if ((catMask & (1 << c)) === 0) outsideSlots += cl.catDem[c]!;
        }
        const forced = sumR - outsideSlots;
        if (forced > 0) forcedAllRulesInU += forced;
      }
      if (forcedAllRulesInU > availAllRulesInU) {
        return {
          ok: false,
          blockingCategory:
            firstCatInMask >= 0
              ? FEASIBILITY_POSITION_ORDER[firstCatInMask]!
              : null,
          blockingRule: rules.find((_, idx) => aggRule[idx]! > 0) ?? null,
        };
      }
    }
  }

  // Fluxo agregado global
  if (!solveSingleDisjointFlow(supply, aggCat, aggRule)) {
    // Identifica a regra/categoria mais apertada para diagnóstico
    let tightestRule: FeasibilityOverallRule | null = null;
    let minSlack = Number.POSITIVE_INFINITY;
    for (let r = 0; r < R; r += 1) {
      if (aggRule[r]! <= 0) continue;
      let availR = 0;
      for (let c = 0; c < C; c += 1) {
        if (aggCat[c]! > 0) {
          availR += Math.min(aggCat[c]!, supply[c]![r]!);
        }
      }
      const slack = availR - aggRule[r]!;
      if (slack < minSlack) {
        minSlack = slack;
        tightestRule = rules[r]!;
      }
    }
    return {
      ok: false,
      blockingCategory: null,
      blockingRule: tightestRule,
    };
  }

  return { ok: true, blockingCategory: null, blockingRule: null };
}

/**
 * Executa atribuição sequencial guiada por escassez usando Min-Cost Max-Flow
 * para uma ordenação específica dos clubes (faixas disjuntas).
 */
function buildDisjointWitnessForOrder(
  supply: readonly (readonly number[])[],
  clubs: readonly InternalClubDemand[],
  clubOrder: readonly number[],
  bucketMatchesRule: readonly (readonly boolean[])[],
): number[][][] | null {
  const N = clubs.length;
  const C = 4;
  const R = clubs[0]?.ruleDem.length ?? 0;
  const B = R + 1;

  const remSupply = cloneMatrix(supply);
  const allocations: number[][][] = Array.from({ length: N }, () =>
    Array.from({ length: C }, () => Array<number>(B).fill(0)),
  );

  for (let step = 0; step < clubOrder.length; step += 1) {
    const ci = clubOrder[step]!;
    const cl = clubs[ci]!;
    if (cl.totalRem === 0) continue;

    // Calcula demanda futura agregada (por categoria e por regra) e reservas forçadas
    const futureCatDem = [0, 0, 0, 0];
    const futureRuleDem = Array<number>(R).fill(0);
    const futureForcedInCatRule = Array.from({ length: C }, () =>
      Array<number>(R).fill(0),
    );

    for (let k = step + 1; k < clubOrder.length; k += 1) {
      const futureClub = clubs[clubOrder[k]!]!;
      for (let c = 0; c < C; c += 1) {
        futureCatDem[c]! += futureClub.catDem[c]!;
      }
      for (let r = 0; r < R; r += 1) {
        const q = futureClub.ruleDem[r]!;
        if (q <= 0) continue;
        futureRuleDem[r]! += q;
        for (let c = 0; c < C; c += 1) {
          const outside = futureClub.totalRem - futureClub.catDem[c]!;
          const forced = q - outside;
          if (forced > 0) {
            futureForcedInCatRule[c]![r]! += forced;
          }
        }
      }
    }

    const cellCost = Array.from({ length: C }, () => Array<number>(B).fill(0));
    const restrictedSupply = cloneMatrix(remSupply);
    const wildBucketCap = Array<number>(B).fill(cl.totalRem);
    const wildBucketCost = Array<number>(B).fill(0);

    for (let r = 0; r < R; r += 1) {
      let availRuleTotal = 0;
      for (let cc = 0; cc < C; cc += 1) availRuleTotal += remSupply[cc]![r]!;
      const ruleSurplus = Math.max(
        0,
        availRuleTotal - futureRuleDem[r]! - cl.ruleDem[r]!,
      );
      // Nunca permite que vagas livres (wildcards) consumam atletas reservados para
      // cotas obrigatórias de clubes futuros; prioriza regras com maior sobra
      wildBucketCap[r] = ruleSurplus;
      wildBucketCost[r] =
        ruleSurplus <= 0
          ? 100_000
          : Math.round(5_000 / Math.max(1, ruleSurplus));
    }
    wildBucketCap[R] = cl.totalRem;
    wildBucketCost[R] = 0;

    for (let c = 0; c < C; c += 1) {
      for (let r = 0; r < R; r += 1) {
        const cap = Math.max(0, remSupply[c]![r]! - futureForcedInCatRule[c]![r]!);
        restrictedSupply[c]![r] = cap;

        const cellSupply = remSupply[c]![r]!;
        // Pressão real de demanda futura sobre a categoria `c`:
        // categorias com muita demanda futura (ex.: MID/FWD no position_snake) e pouca
        // oferta na faixa `r` ficam mais caras, induzindo o clube atual a aproveitar
        // categorias prestes a fechar (ex.: DEF) antes que sua oferta de `r` seja desperdiçada.
        const futurePressure = Math.round(
          (futureCatDem[c]! * 100) / Math.max(1, cellSupply),
        );
        const scarcityPenalty = cellSupply <= 1 ? 400 : 0;
        cellCost[c]![r] = futurePressure + scarcityPenalty;
      }
      cellCost[c]![R] = 1;
    }

    const flowRes =
      solveSingleDisjointFlow(
        restrictedSupply,
        cl.catDem,
        cl.ruleDem,
        cellCost,
        wildBucketCap,
        wildBucketCost,
      ) ??
      solveSingleDisjointFlow(
        remSupply,
        cl.catDem,
        cl.ruleDem,
        cellCost,
        wildBucketCap,
        wildBucketCost,
      ) ??
      solveSingleDisjointFlow(remSupply, cl.catDem, cl.ruleDem, cellCost);

    if (!flowRes) return null;

    allocations[ci] = flowRes.allocation;
    for (let c = 0; c < C; c += 1) {
      for (let b = 0; b < B; b += 1) {
        remSupply[c]![b]! -= flowRes.allocation[c]![b]!;
      }
    }
  }

  return verifyWitness(supply, clubs, allocations, bucketMatchesRule)
    ? allocations
    : null;
}

/**
 * Tenta reparar em 1 unidade uma testemunha válida anterior quando o clube `targetClubIdx`
 * escolhe `(pickC, pickB)` que tinha alocação 0 na testemunha atual.
 *
 * Troca direta (profundidade 1–2): libera `(pickC, pickB)` de outro clube `donor` ou da
 * sobra da pool e compensa a regra perdida em `targetClubIdx` (e em `donor` se necessário).
 */
function tryRepairDisjointWitness(
  prevAllocations: readonly number[][][],
  nextSupply: readonly (readonly number[])[],
  nextClubs: readonly InternalClubDemand[],
  targetClubIdx: number,
  pickC: number,
  pickB: number,
  bucketMatchesRule: readonly (readonly boolean[])[],
): number[][][] | null {
  const N = nextClubs.length;
  const C = 4;
  const R = nextClubs[0]?.ruleDem.length ?? 0;
  const B = R + 1;

  // Função auxiliar: tenta re-otimizar um pequeno subconjunto de 1 ou 2 clubes mantendo
  // todos os demais clubes congelados com suas alocações válidas de `prevAllocations`.
  const tryReallocateSubset = (subsetIndices: readonly number[]): number[][][] | null => {
    const subsetSet = new Set(subsetIndices);
    const availForSubset = cloneMatrix(nextSupply);
    for (let j = 0; j < N; j += 1) {
      if (subsetSet.has(j)) continue;
      for (let c = 0; c < C; c += 1) {
        for (let b = 0; b < B; b += 1) {
          availForSubset[c]![b]! -= prevAllocations[j]![c]![b]!;
          if (availForSubset[c]![b]! < 0) return null;
        }
      }
    }

    const candidate = cloneWitnessAllocations(prevAllocations);
    const localSupply = cloneMatrix(availForSubset);

    for (const j of subsetIndices) {
      const cl = nextClubs[j]!;
      const res = solveSingleDisjointFlow(localSupply, cl.catDem, cl.ruleDem);
      if (!res) return null;
      candidate[j] = res.allocation;
      for (let c = 0; c < C; c += 1) {
        for (let b = 0; b < B; b += 1) {
          localSupply[c]![b]! -= res.allocation[c]![b]!;
        }
      }
    }

    return verifyWitness(nextSupply, nextClubs, candidate, bucketMatchesRule)
      ? candidate
      : null;
  };

  // Tentativa 1: re-alocar apenas o clube da vez (quando há folga na pool livre)
  const singleRepair = tryReallocateSubset([targetClubIdx]);
  if (singleRepair) return singleRepair;

  // Tentativa 2: parear com qualquer outro clube que detenha alocação em (pickC, pickB)
  // ou em categorias compartilhadas
  for (let donor = 0; donor < N; donor += 1) {
    if (donor === targetClubIdx) continue;
    if (prevAllocations[donor]![pickC]![pickB]! > 0) {
      const pair1 = tryReallocateSubset([targetClubIdx, donor]);
      if (pair1) return pair1;
      const pair2 = tryReallocateSubset([donor, targetClubIdx]);
      if (pair2) return pair2;
    }
  }

  // Tentativa 3: parear com qualquer clube ativo remanescente
  for (let other = 0; other < N; other += 1) {
    if (other === targetClubIdx) continue;
    if (nextClubs[other]!.totalRem === 0) continue;
    const pair = tryReallocateSubset([targetClubIdx, other]);
    if (pair) return pair;
  }

  return null;
}

/**
 * Resolve uma instância multi-clube com faixas disjuntas por relaxação Lagrangiana /
 * descida por coordenadas (Gauss-Seidel) com precificação de congestionamento nas
 * células (categoria × faixa).
 *
 * Em cada iteração, cada clube resolve seu fluxo exato de custo mínimo (~12 nós)
 * podendo usar capacidade livre (custo = `price[c][b]`) ou transbordamento penalizado
 * (`1_000_000 + price[c][b]`). Células congestionadas sobem de preço, induzindo clubes
 * com alternativas a cederem espaço para clubes mais restritos (resolvendo trocas
 * encadeadas de 2, 3 ou mais clubes automaticamente em < 1 ms).
 */
function findDisjointWitnessByCongestionPricing(
  supply: readonly (readonly number[])[],
  clubs: readonly InternalClubDemand[],
  bucketMatchesRule: readonly (readonly boolean[])[],
  maxIterations = 45,
): number[][][] | null {
  const N = clubs.length;
  const C = 4;
  const R = clubs[0]?.ruleDem.length ?? 0;
  const B = R + 1;

  const activeIndices = clubs
    .map((cl, idx) => ({ cl, idx }))
    .filter((item) => item.cl.totalRem > 0)
    .sort((a, b) => {
      const aCats = a.cl.catDem.filter((v) => v > 0).length;
      const bCats = b.cl.catDem.filter((v) => v > 0).length;
      if (aCats !== bCats) return aCats - bCats;
      const aSlack =
        a.cl.totalRem - a.cl.ruleDem.reduce((sum, v) => sum + v, 0);
      const bSlack =
        b.cl.totalRem - b.cl.ruleDem.reduce((sum, v) => sum + v, 0);
      if (aSlack !== bSlack) return aSlack - bSlack;
      return compareCodepoint(a.cl.clubId, b.cl.clubId);
    })
    .map((item) => item.idx);

  const allocations: number[][][] = Array.from({ length: N }, () =>
    Array.from({ length: C }, () => Array<number>(B).fill(0)),
  );
  const used: number[][] = Array.from({ length: C }, () =>
    Array<number>(B).fill(0),
  );
  const price: number[][] = Array.from({ length: C }, () =>
    Array<number>(B).fill(0),
  );

  const OVERFLOW_PENALTY = 1_000_000;

  const solveClubWithCongestion = (cl: InternalClubDemand): number[][] | null => {
    const totalDem = cl.totalRem;
    let totalRuleDem = 0;
    for (let r = 0; r < R; r += 1) totalRuleDem += cl.ruleDem[r]!;
    if (totalRuleDem > totalDem) return null;
    const wild = totalDem - totalRuleDem;

    const S = 0;
    const catBase = 1;
    const bucketBase = 1 + C;
    const W = bucketBase + B;
    const T = W + 1;
    const mcmf = new CompactMinCostMaxFlow(T + 1);

    const refs: Array<{ c: number; b: number; edgeIdx: number; origCap: number }> =
      [];

    for (let c = 0; c < C; c += 1) {
      const dem = cl.catDem[c]!;
      if (dem <= 0) continue;
      mcmf.addEdge(S, catBase + c, dem, 0);

      for (let b = 0; b < B; b += 1) {
        const totalAvail = supply[c]![b]!;
        if (totalAvail <= 0) continue;
        const freeCap = Math.max(0, totalAvail - used[c]![b]!);
        const usableFree = Math.min(dem, freeCap);
        const cellPrice = price[c]![b]!;

        if (usableFree > 0) {
          const idx = mcmf.addEdge(catBase + c, bucketBase + b, usableFree, cellPrice);
          refs.push({ c, b, edgeIdx: idx, origCap: usableFree });
        }

        const overflowCap = Math.min(dem, totalAvail) - usableFree;
        if (overflowCap > 0) {
          const idx = mcmf.addEdge(
            catBase + c,
            bucketBase + b,
            overflowCap,
            OVERFLOW_PENALTY + cellPrice,
          );
          refs.push({ c, b, edgeIdx: idx, origCap: overflowCap });
        }
      }
    }

    for (let r = 0; r < R; r += 1) {
      if (cl.ruleDem[r]! > 0) {
        mcmf.addEdge(bucketBase + r, T, cl.ruleDem[r]!, 0);
      }
    }
    if (wild > 0) {
      for (let b = 0; b < B; b += 1) {
        mcmf.addEdge(bucketBase + b, W, totalDem, b === R ? 0 : 5);
      }
      mcmf.addEdge(W, T, wild, 0);
    }

    const res = mcmf.solve(S, T, totalDem);
    if (res.flow !== totalDem) return null;

    const alloc = Array.from({ length: C }, () => Array<number>(B).fill(0));
    for (const ref of refs) {
      const taken = ref.origCap - mcmf.adj[catBase + ref.c]![ref.edgeIdx]!.cap;
      alloc[ref.c]![ref.b]! += taken;
    }
    return alloc;
  };

  for (let iter = 0; iter < maxIterations; iter += 1) {
    // Alterna a ordem dos clubes entre iterações para quebrar simetrias determinísticamente
    const iterOrder = iter % 2 === 0 ? activeIndices : [...activeIndices].reverse();

    for (const ci of iterOrder) {
      const prev = allocations[ci]!;
      for (let c = 0; c < C; c += 1) {
        for (let b = 0; b < B; b += 1) {
          used[c]![b]! -= prev[c]![b]!;
        }
      }

      const nextAlloc = solveClubWithCongestion(clubs[ci]!);
      if (!nextAlloc) return null;

      allocations[ci] = nextAlloc;
      for (let c = 0; c < C; c += 1) {
        for (let b = 0; b < B; b += 1) {
          used[c]![b]! += nextAlloc[c]![b]!;
        }
      }
    }

    let totalOverflow = 0;
    for (let c = 0; c < C; c += 1) {
      for (let b = 0; b < B; b += 1) {
        const excess = used[c]![b]! - supply[c]![b]!;
        if (excess > 0) {
          totalOverflow += excess;
          price[c]![b]! += 500 * excess;
        } else if (used[c]![b]! === supply[c]![b]! && supply[c]![b]! > 0) {
          price[c]![b]! += 40;
        }
      }
    }

    if (totalOverflow === 0) {
      return verifyWitness(supply, clubs, allocations, bucketMatchesRule)
        ? allocations
        : null;
    }
  }

  return null;
}

/**
 * Busca testemunha multi-clube válida para regras disjuntas com múltiplas heurísticas
 * de ordenação + relaxação Lagrangiana por congestionamento para eliminar falsos negativos.
 */
function findDisjointMultiClubWitness(
  supply: readonly (readonly number[])[],
  clubs: readonly InternalClubDemand[],
  bucketMatchesRule: readonly (readonly boolean[])[],
): number[][][] | null {
  const activeIndices = clubs
    .map((cl, idx) => ({ cl, idx }))
    .filter((item) => item.cl.totalRem > 0);

  if (activeIndices.length === 0) {
    const empty = clubs.map(() =>
      Array.from({ length: 4 }, () =>
        Array<number>(supply[0]?.length ?? 1).fill(0),
      ),
    );
    return verifyWitness(supply, clubs, empty, bucketMatchesRule) ? empty : null;
  }

  const order1 = [...activeIndices]
    .sort((a, b) => {
      const aCats = a.cl.catDem.filter((v) => v > 0).length;
      const bCats = b.cl.catDem.filter((v) => v > 0).length;
      if (aCats !== bCats) return aCats - bCats;
      const aRuleSum = a.cl.ruleDem.reduce((s, v) => s + v, 0);
      const bRuleSum = b.cl.ruleDem.reduce((s, v) => s + v, 0);
      const aSlack = a.cl.totalRem - aRuleSum;
      const bSlack = b.cl.totalRem - bRuleSum;
      if (aSlack !== bSlack) return aSlack - bSlack;
      if (bRuleSum !== aRuleSum) return bRuleSum - aRuleSum;
      return compareCodepoint(a.cl.clubId, b.cl.clubId);
    })
    .map((item) => item.idx);

  const w1 = buildDisjointWitnessForOrder(
    supply,
    clubs,
    order1,
    bucketMatchesRule,
  );
  if (w1) return w1;

  // Ordenação alternativa 2: menor totalRem primeiro (clubes mais perto de fechar)
  const order2 = [...activeIndices]
    .sort((a, b) => {
      if (a.cl.totalRem !== b.cl.totalRem) return a.cl.totalRem - b.cl.totalRem;
      const aRuleSum = a.cl.ruleDem.reduce((s, v) => s + v, 0);
      const bRuleSum = b.cl.ruleDem.reduce((s, v) => s + v, 0);
      if (bRuleSum !== aRuleSum) return bRuleSum - aRuleSum;
      return compareCodepoint(a.cl.clubId, b.cl.clubId);
    })
    .map((item) => item.idx);

  const w2 = buildDisjointWitnessForOrder(
    supply,
    clubs,
    order2,
    bucketMatchesRule,
  );
  if (w2) return w2;

  // Fallback Lagrangiano com precificação de congestionamento (resolve trocas multi-clube)
  return findDisjointWitnessByCongestionPricing(
    supply,
    clubs,
    bucketMatchesRule,
  );
}

/**
 * Cria um avaliador puro e cacheado para o estado atual do draft.
 * Pré-computa a matriz de oferta (4 categorias × buckets de faixas) e a testemunha
 * atual uma única vez, deduplicando consultas por `(clubId, category, bucketIdx)`.
 */
export function createDraftFeasibilityEvaluator(params: {
  availablePool: readonly FeasibilityPlayerInput[];
  clubs: readonly FeasibilityClubDemand[];
  overallRules: readonly FeasibilityOverallRule[];
  seededWitness?: DraftFeasibilityWitness | null;
}): DraftFeasibilityEvaluator {
  const { availablePool, clubs, overallRules, seededWitness = null } = params;
  const rules = [...overallRules];
  const R = rules.length;
  const ruleStructure = validateOverallRulesStructure(rules);
  const isDisjoint = ruleStructure.isDisjoint;
  const hasValidRulesStructure = ruleStructure.valid;

  // Mapeia jogadores para buckets de regras
  let B: number;
  let bucketMatchesRule: boolean[][];
  const signatureToBucket = new Map<string, number>();

  const resolveBucketIndex = (overall: number): number => {
    if (isDisjoint) {
      for (let r = 0; r < R; r += 1) {
        if (matchesRule(overall, rules[r]!)) return r;
      }
      return R;
    }

    const matched: number[] = [];
    for (let r = 0; r < R; r += 1) {
      if (matchesRule(overall, rules[r]!)) matched.push(r);
    }
    const sig = matched.join(",");
    const existing = signatureToBucket.get(sig);
    if (existing !== undefined) return existing;
    const nextIdx = signatureToBucket.size;
    signatureToBucket.set(sig, nextIdx);
    const row = Array<boolean>(R).fill(false);
    for (const r of matched) row[r] = true;
    bucketMatchesRule.push(row);
    return nextIdx;
  };

  if (isDisjoint) {
    B = R + 1;
    bucketMatchesRule = Array.from({ length: B }, (_, b) =>
      Array.from({ length: R }, (_, r) => b === r),
    );
  } else {
    bucketMatchesRule = [];
    // Pré-registra assinaturas de toda a pool disponível
    for (const player of availablePool) {
      resolveBucketIndex(player.overall);
    }
    // Garante pelo menos 1 bucket vazio
    if (bucketMatchesRule.length === 0) {
      signatureToBucket.set("", 0);
      bucketMatchesRule.push(Array<boolean>(R).fill(false));
    }
    B = bucketMatchesRule.length;
  }

  // Matriz de oferta 4 × B e listas de lances iniciais ordenados por célula
  const supply: number[][] = Array.from({ length: 4 }, () =>
    Array<number>(B).fill(0),
  );
  const rawBidsByCell: number[][][] = Array.from({ length: 4 }, () =>
    Array.from({ length: B }, () => []),
  );

  for (const player of availablePool) {
    const ci = CATEGORY_INDEX[player.category];
    const bi = resolveBucketIndex(player.overall);
    supply[ci]![bi]! += 1;
    rawBidsByCell[ci]![bi]!.push(player.openingBid ?? 0);
  }

  for (let c = 0; c < 4; c += 1) {
    for (let b = 0; b < B; b += 1) {
      rawBidsByCell[c]![b]!.sort((a, bVal) => a - bVal);
    }
  }

  const clubIndexById = new Map<string, number>();
  const internalClubs: InternalClubDemand[] = clubs.map((cl, idx) => {
    clubIndexById.set(cl.clubId, idx);
    const catDem = FEASIBILITY_POSITION_ORDER.map((cat) =>
      Math.max(0, Math.trunc(cl.remainingPositions[cat] ?? 0)),
    );
    const derivedTotalRem = catDem[0]! + catDem[1]! + catDem[2]! + catDem[3]!;
    return {
      clubId: cl.clubId,
      catDem,
      ruleDem: rules.map((rule) =>
        Math.max(0, Math.trunc(cl.remainingOverallRules[rule.id] ?? 0)),
      ),
      totalRem: derivedTotalRem,
    };
  });

  // Reaproveita testemunha propagada (se ainda válida para o estado atual) ou constrói do zero.
  // Regra: DRF-OVR-01 (A04-07, T01-08) — faixas sobrepostas ou IDs duplicados são estritamente rejeitados.
  let initialAllocations: number[][][] | null = null;
  if (hasValidRulesStructure) {
    if (
      seededWitness &&
      seededWitness.allocationsByClubIndex.length === internalClubs.length &&
      seededWitness.allocationsByClubIndex[0]?.[0]?.length === B
    ) {
      const idsMatch = internalClubs.every(
        (cl, idx) => seededWitness.clubIndexById.get(cl.clubId) === idx,
      );
      if (
        idsMatch &&
        verifyWitness(
          supply,
          internalClubs,
          seededWitness.allocationsByClubIndex,
          bucketMatchesRule,
        )
      ) {
        initialAllocations = cloneWitnessAllocations(
          seededWitness.allocationsByClubIndex,
        );
      }
    }

    if (!initialAllocations) {
      initialAllocations = isDisjoint
        ? checkGlobalNecessaryDisjoint(supply, internalClubs, rules).ok
          ? findDisjointMultiClubWitness(
              supply,
              internalClubs,
              bucketMatchesRule,
            )
          : null
        : null;
    }
  }

  const initialWitness: DraftFeasibilityWitness | null = initialAllocations
    ? {
        allocationsByClubIndex: initialAllocations,
        clubIndexById,
      }
    : null;

  const pickCheckCache = new Map<string, DraftFeasibilityCheckResult>();
  const baseBidsCache = new Map<number, number[][][]>();
  const wasRoomAffordableCache = new Map<string, boolean>();
  const auctionBudgetCache = new Map<string, AuctionBudgetCheckResult>();

  const checkSingleClubFeasible = (
    nextSupply: readonly (readonly number[])[],
    nextClub: InternalClubDemand,
  ): boolean => {
    if (!hasValidRulesStructure || !isDisjoint) {
      return false;
    }
    return (
      solveSingleDisjointFlow(nextSupply, nextClub.catDem, nextClub.ruleDem) !==
      null
    );
  };

  const checkHypotheticalPick = (
    clubId: string,
    player: FeasibilityPlayerInput,
  ): DraftFeasibilityCheckResult => {
    if (!hasValidRulesStructure) {
      return {
        clubFeasible: false,
        roomFeasible: false,
        clubBlockingCategory: null,
        clubBlockingRule: rules[0] ?? null,
        roomBlockingCategory: null,
        roomBlockingRule: rules[0] ?? null,
        witness: null,
      };
    }

    const clubIdx = clubIndexById.get(clubId);
    if (clubIdx === undefined) {
      return {
        clubFeasible: false,
        roomFeasible: false,
        clubBlockingCategory: null,
        clubBlockingRule: null,
        roomBlockingCategory: null,
        roomBlockingRule: null,
        witness: null,
      };
    }

    const ci = CATEGORY_INDEX[player.category];
    const bi = isDisjoint
      ? resolveBucketIndex(player.overall)
      : (() => {
          const matched: number[] = [];
          for (let r = 0; r < R; r += 1) {
            if (matchesRule(player.overall, rules[r]!)) matched.push(r);
          }
          return signatureToBucket.get(matched.join(",")) ?? -1;
        })();

    const cacheKey = `${clubId}:${ci}:${bi}`;
    const cached = pickCheckCache.get(cacheKey);
    if (cached) return cached;

    const club = internalClubs[clubIdx]!;
    if (bi < 0 || bi >= B || supply[ci]![bi]! <= 0 || club.catDem[ci]! <= 0) {
      const failRes: DraftFeasibilityCheckResult = {
        clubFeasible: false,
        roomFeasible: false,
        clubBlockingCategory: player.category,
        clubBlockingRule: null,
        roomBlockingCategory: player.category,
        roomBlockingRule: null,
        witness: null,
      };
      pickCheckCache.set(cacheKey, failRes);
      return failRes;
    }

    // Fast path O(1): a testemunha atual já reserva (ci, bi) para este clube!
    if (
      initialWitness &&
      initialWitness.allocationsByClubIndex[clubIdx]![ci]![bi]! > 0
    ) {
      const nextAllocs = cloneWitnessAllocations(
        initialWitness.allocationsByClubIndex,
      );
      nextAllocs[clubIdx]![ci]![bi]! -= 1;
      const okRes: DraftFeasibilityCheckResult = {
        clubFeasible: true,
        roomFeasible: true,
        clubBlockingCategory: null,
        clubBlockingRule: null,
        roomBlockingCategory: null,
        roomBlockingRule: null,
        witness: {
          allocationsByClubIndex: nextAllocs,
          clubIndexById,
        },
      };
      pickCheckCache.set(cacheKey, okRes);
      return okRes;
    }

    // Constrói estado hipotético após escolher `player`
    const nextSupply = cloneMatrix(supply);
    nextSupply[ci]![bi]! -= 1;

    const nextCatDem = [...club.catDem];
    nextCatDem[ci]! -= 1;
    const nextRuleDem = [...club.ruleDem];
    for (let r = 0; r < R; r += 1) {
      if (bucketMatchesRule[bi]![r] && nextRuleDem[r]! > 0) {
        nextRuleDem[r]! -= 1;
      }
    }
    const nextClub: InternalClubDemand = {
      clubId: club.clubId,
      catDem: nextCatDem,
      ruleDem: nextRuleDem,
      totalRem: Math.max(0, club.totalRem - 1),
    };

    // 1. Verifica viabilidade LOCAL do próprio clube
    const clubOk = checkSingleClubFeasible(nextSupply, nextClub);
    if (!clubOk) {
      const diag = diagnoseClubBlocking(
        nextSupply,
        nextClub,
        rules,
        bucketMatchesRule,
      );
      const res: DraftFeasibilityCheckResult = {
        clubFeasible: false,
        roomFeasible: false,
        clubBlockingCategory: diag.category,
        clubBlockingRule: diag.rule,
        roomBlockingCategory: diag.category,
        roomBlockingRule: diag.rule,
        witness: null,
      };
      pickCheckCache.set(cacheKey, res);
      return res;
    }

    // 2. Verifica viabilidade GLOBAL da sala inteira
    const nextClubs = internalClubs.map((item, idx) =>
      idx === clubIdx ? nextClub : item,
    );

    if (isDisjoint) {
      const necessary = checkGlobalNecessaryDisjoint(
        nextSupply,
        nextClubs,
        rules,
      );
      if (!necessary.ok) {
        const res: DraftFeasibilityCheckResult = {
          clubFeasible: true,
          roomFeasible: false,
          clubBlockingCategory: null,
          clubBlockingRule: null,
          roomBlockingCategory: necessary.blockingCategory,
          roomBlockingRule: necessary.blockingRule,
          witness: null,
        };
        pickCheckCache.set(cacheKey, res);
        return res;
      }

      const nextAllocs =
        findDisjointMultiClubWitness(
          nextSupply,
          nextClubs,
          bucketMatchesRule,
        ) ??
        (initialWitness
          ? tryRepairDisjointWitness(
              initialWitness.allocationsByClubIndex,
              nextSupply,
              nextClubs,
              clubIdx,
              ci,
              bi,
              bucketMatchesRule,
            )
          : null);

      const res: DraftFeasibilityCheckResult = nextAllocs
        ? {
            clubFeasible: true,
            roomFeasible: true,
            clubBlockingCategory: null,
            clubBlockingRule: null,
            roomBlockingCategory: null,
            roomBlockingRule: null,
            witness: {
              allocationsByClubIndex: nextAllocs,
              clubIndexById,
            },
          }
        : {
            clubFeasible: true,
            roomFeasible: false,
            clubBlockingCategory: null,
            clubBlockingRule: null,
            roomBlockingCategory: player.category,
            roomBlockingRule:
              rules.find((r, idx) =>
                nextClubs.some((cl) => cl.ruleDem[idx]! > 0),
              ) ?? null,
            witness: null,
          };

      pickCheckCache.set(cacheKey, res);
      return res;
    }

    const invalidRes: DraftFeasibilityCheckResult = {
      clubFeasible: false,
      roomFeasible: false,
      clubBlockingCategory: null,
      clubBlockingRule: rules[0] ?? null,
      roomBlockingCategory: null,
      roomBlockingRule: rules[0] ?? null,
      witness: null,
    };
    pickCheckCache.set(cacheKey, invalidRes);
    return invalidRes;
  };

  const buildEffectiveBidsMatrix = (
    minReservePerSlot: number,
    excludedPlayer?: { ci: number; bi: number; openingBid: number },
  ): number[][][] => {
    return rawBidsByCell.map((catRow, c) =>
      catRow.map((bids, b) => {
        let skippedOne = false;
        const effective: number[] = [];
        for (const rawBid of bids) {
          if (
            excludedPlayer &&
            !skippedOne &&
            c === excludedPlayer.ci &&
            b === excludedPlayer.bi &&
            rawBid === excludedPlayer.openingBid
          ) {
            skippedOne = true;
            continue;
          }
          effective.push(Math.max(minReservePerSlot, rawBid));
        }
        return effective;
      }),
    );
  };

  const computeMinCostFromBids = (
    bidsMatrix: readonly (readonly (readonly number[])[])[],
    catDem: readonly number[],
    ruleDem: readonly number[],
  ): number | null => {
    const totalRem = catDem.reduce((sum, v) => sum + v, 0);
    if (totalRem === 0) return 0;

    if (!isDisjoint || !hasValidRulesStructure) {
      return null;
    }

    const res = solveSingleClubMinBudgetDisjoint(bidsMatrix, catDem, ruleDem);
    return res ? res.cost : null;
  };

  const checkMultiClubBudgetFeasible = (
    bidsMatrix: readonly (readonly (readonly number[])[])[],
    clubList: readonly InternalClubDemand[],
    budgetsByClubId: ReadonlyMap<string, number>,
    minReservePerSlot: number,
  ): boolean => {
    const active = clubList.filter((cl) => cl.totalRem > 0);
    if (active.length === 0) return true;

    const minCostByClubId = new Map<string, number>();
    let totalMinCost = 0;
    let totalBudget = 0;
    for (const cl of active) {
      const minCost = computeMinCostFromBids(
        bidsMatrix,
        cl.catDem,
        cl.ruleDem,
      );
      const budget = budgetsByClubId.get(cl.clubId) ?? 0;
      if (minCost === null || minCost > budget) {
        return false;
      }
      minCostByClubId.set(cl.clubId, minCost);
      totalMinCost += minCost;
      totalBudget += budget;
    }

    if (totalMinCost > totalBudget) return false;
    // Regra: DRF-OVR-01, DRF-FIN-01 (A04-07) — nunca desativar proteção financeira com regras sobrepostas/inválidas
    if (!isDisjoint || !hasValidRulesStructure) return false;

    // 1. Checagem rápida de fluxo global de custo mínimo:
    // o custo agregado mínimo da sala inteira não pode exceder a soma dos orçamentos
    const aggCat = [0, 0, 0, 0];
    const aggRule = Array<number>(R).fill(0);
    for (const cl of active) {
      for (let c = 0; c < 4; c += 1) aggCat[c]! += cl.catDem[c]!;
      for (let r = 0; r < R; r += 1) aggRule[r]! += cl.ruleDem[r]!;
    }
    const globalMin = solveSingleClubMinBudgetDisjoint(
      bidsMatrix,
      aggCat,
      aggRule,
    );
    if (!globalMin || globalMin.cost > totalBudget) {
      return false;
    }

    // 2. Passada rápida sequencial (do clube com menor folga financeira para o maior)
    const ordered = [...active].sort((a, b) => {
      const headroomA =
        (budgetsByClubId.get(a.clubId) ?? 0) -
        (minCostByClubId.get(a.clubId) ?? 0);
      const headroomB =
        (budgetsByClubId.get(b.clubId) ?? 0) -
        (minCostByClubId.get(b.clubId) ?? 0);
      if (headroomA !== headroomB) return headroomA - headroomB;
      const aCats = a.catDem.filter((v) => v > 0).length;
      const bCats = b.catDem.filter((v) => v > 0).length;
      if (aCats !== bCats) return aCats - bCats;
      return compareCodepoint(a.clubId, b.clubId);
    });

    const trySequentialBudget = (seqClubs: readonly InternalClubDemand[]): boolean => {
      const remBids = bidsMatrix.map((row) => row.map((list) => [...list]));
      for (const cl of seqClubs) {
        const res = solveSingleClubMinBudgetDisjoint(
          remBids,
          cl.catDem,
          cl.ruleDem,
        );
        const budget = budgetsByClubId.get(cl.clubId) ?? 0;
        if (!res || res.cost > budget) {
          return false;
        }
        for (let c = 0; c < 4; c += 1) {
          for (let b = 0; b < B; b += 1) {
            const take = res.allocation[c]![b]!;
            if (take > 0) {
              remBids[c]![b]!.splice(0, take);
            }
          }
        }
      }
      return true;
    };

    if (trySequentialBudget(ordered)) {
      return true;
    }

    // 3. Fallback Lagrangiano com precificação por faixa de preço (c, b, price):
    // resolve disputas simultâneas por atletas baratos (ex.: 1M vs 2M em 70–79) dando
    // prioridade aos clubes com menor folga de caixa enquanto clubes ricos migram p/ 2M.
    interface PriceTier {
      price: number;
      cap: number;
    }
    const tiersByCell: PriceTier[][][] = Array.from({ length: 4 }, (_, c) =>
      Array.from({ length: B }, (_, b) => {
        const bids = bidsMatrix[c]![b]!;
        const tiers: PriceTier[] = [];
        for (const p of bids) {
          const last = tiers[tiers.length - 1];
          if (last && last.price === p) {
            last.cap += 1;
          } else {
            tiers.push({ price: p, cap: 1 });
          }
        }
        return tiers;
      }),
    );

    const usedTier: number[][][] = tiersByCell.map((row) =>
      row.map((tiers) => Array<number>(tiers.length).fill(0)),
    );
    const congestionTier: number[][][] = tiersByCell.map((row) =>
      row.map((tiers) => Array<number>(tiers.length).fill(0)),
    );
    const allocByClub: number[][][][] = ordered.map(() =>
      tiersByCell.map((row) =>
        row.map((tiers) => Array<number>(tiers.length).fill(0)),
      ),
    );
    const clubPriceWeight: number[] = ordered.map((cl) => {
      const headroom =
        (budgetsByClubId.get(cl.clubId) ?? 0) -
        (minCostByClubId.get(cl.clubId) ?? 0);
      return headroom <= 2_000_000 ? 4 : headroom <= 8_000_000 ? 2 : 1;
    });

    let maxTierPrice = Math.max(1, minReservePerSlot);
    for (let c = 0; c < 4; c += 1) {
      for (let b = 0; b < B; b += 1) {
        for (const tier of tiersByCell[c]![b]!) {
          if (tier.price > maxTierPrice) maxTierPrice = tier.price;
        }
      }
    }
    const OVERFLOW_COST = Math.max(
      1_000_000_000,
      maxTierPrice * 128 + 1_000_000,
    );
    const CONGESTION_STEP = Math.max(
      1_000_000,
      Math.trunc(maxTierPrice / 2),
    );

    const solveClubTiered = (
      cl: InternalClubDemand,
      euroWeight: number,
    ): { alloc: number[][][]; euroCost: number } | null => {
      const totalDem = cl.totalRem;
      let totalRuleDem = 0;
      for (let r = 0; r < R; r += 1) totalRuleDem += cl.ruleDem[r]!;
      if (totalRuleDem > totalDem) return null;
      const wild = totalDem - totalRuleDem;

      const S = 0;
      const catBase = 1;
      const bucketBase = 1 + 4;
      const W = bucketBase + B;
      const T = W + 1;
      const mcmf = new CompactMinCostMaxFlow(T + 1);

      const refs: Array<{
        c: number;
        b: number;
        t: number;
        edgeIdx: number;
        origCap: number;
        price: number;
      }> = [];

      for (let c = 0; c < 4; c += 1) {
        const dem = cl.catDem[c]!;
        if (dem <= 0) continue;
        mcmf.addEdge(S, catBase + c, dem, 0);

        for (let b = 0; b < B; b += 1) {
          const tiers = tiersByCell[c]![b]!;
          for (let t = 0; t < tiers.length; t += 1) {
            const tier = tiers[t]!;
            const freeCap = Math.max(0, tier.cap - usedTier[c]![b]![t]!);
            const usableFree = Math.min(dem, freeCap);
            const baseCost = tier.price * euroWeight + congestionTier[c]![b]![t]!;

            if (usableFree > 0) {
              const edgeIdx = mcmf.addEdge(
                catBase + c,
                bucketBase + b,
                usableFree,
                baseCost,
              );
              refs.push({
                c,
                b,
                t,
                edgeIdx,
                origCap: usableFree,
                price: tier.price,
              });
            }

            const overflowCap = Math.min(dem, tier.cap) - usableFree;
            if (overflowCap > 0) {
              const edgeIdx = mcmf.addEdge(
                catBase + c,
                bucketBase + b,
                overflowCap,
                OVERFLOW_COST + baseCost,
              );
              refs.push({
                c,
                b,
                t,
                edgeIdx,
                origCap: overflowCap,
                price: tier.price,
              });
            }
          }
        }
      }

      for (let r = 0; r < R; r += 1) {
        if (cl.ruleDem[r]! > 0) {
          mcmf.addEdge(bucketBase + r, T, cl.ruleDem[r]!, 0);
        }
      }
      if (wild > 0) {
        for (let b = 0; b < B; b += 1) {
          mcmf.addEdge(bucketBase + b, W, totalDem, 0);
        }
        mcmf.addEdge(W, T, wild, 0);
      }

      const res = mcmf.solve(S, T, totalDem);
      if (res.flow !== totalDem) return null;

      const alloc = tiersByCell.map((row) =>
        row.map((tiers) => Array<number>(tiers.length).fill(0)),
      );
      let euroCost = 0;
      for (const ref of refs) {
        const taken = ref.origCap - mcmf.adj[catBase + ref.c]![ref.edgeIdx]!.cap;
        if (taken > 0) {
          alloc[ref.c]![ref.b]![ref.t]! += taken;
          euroCost += taken * ref.price;
        }
      }
      return { alloc, euroCost };
    };

    const clubEuroCosts = Array<number>(ordered.length).fill(0);
    for (let iter = 0; iter < 30; iter += 1) {
      for (let idx = 0; idx < ordered.length; idx += 1) {
        const prev = allocByClub[idx]!;
        for (let c = 0; c < 4; c += 1) {
          for (let b = 0; b < B; b += 1) {
            for (let t = 0; t < prev[c]![b]!.length; t += 1) {
              usedTier[c]![b]![t]! -= prev[c]![b]![t]!;
            }
          }
        }

        const solved = solveClubTiered(ordered[idx]!, clubPriceWeight[idx]!);
        if (!solved) return false;

        allocByClub[idx] = solved.alloc;
        clubEuroCosts[idx] = solved.euroCost;
        for (let c = 0; c < 4; c += 1) {
          for (let b = 0; b < B; b += 1) {
            for (let t = 0; t < solved.alloc[c]![b]!.length; t += 1) {
              usedTier[c]![b]![t]! += solved.alloc[c]![b]![t]!;
            }
          }
        }
      }

      let totalOverflow = 0;
      for (let c = 0; c < 4; c += 1) {
        for (let b = 0; b < B; b += 1) {
          const tiers = tiersByCell[c]![b]!;
          for (let t = 0; t < tiers.length; t += 1) {
            const excess = usedTier[c]![b]![t]! - tiers[t]!.cap;
            if (excess > 0) {
              totalOverflow += excess;
              congestionTier[c]![b]![t]! += CONGESTION_STEP * excess;
            }
          }
        }
      }

      let allAffordable = true;
      for (let idx = 0; idx < ordered.length; idx += 1) {
        const budget = budgetsByClubId.get(ordered[idx]!.clubId) ?? 0;
        if (clubEuroCosts[idx]! > budget) {
          allAffordable = false;
          clubPriceWeight[idx] = Math.min(64, clubPriceWeight[idx]! * 2);
        }
      }

      if (totalOverflow === 0 && allAffordable) {
        return true;
      }
    }

    return false;
  };

  const computeClubMinReserveForRemaining = (
    clubId: string,
    minReservePerSlot: number,
  ): number | null => {
    const clubIdx = clubIndexById.get(clubId);
    if (clubIdx === undefined) return null;
    const club = internalClubs[clubIdx]!;
    if (club.totalRem === 0) return 0;
    const bidsMatrix = buildEffectiveBidsMatrix(minReservePerSlot);
    return computeMinCostFromBids(bidsMatrix, club.catDem, club.ruleDem);
  };

  const computeClubMinReserveAfterPick = (
    clubId: string,
    player: FeasibilityPlayerInput,
    minReservePerSlot: number,
  ): number | null => {
    const clubIdx = clubIndexById.get(clubId);
    if (clubIdx === undefined) return null;
    const club = internalClubs[clubIdx]!;
    const ci = CATEGORY_INDEX[player.category];
    if (club.catDem[ci]! <= 0) return null;

    const bi = isDisjoint
      ? resolveBucketIndex(player.overall)
      : (() => {
          const matched: number[] = [];
          for (let r = 0; r < R; r += 1) {
            if (matchesRule(player.overall, rules[r]!)) matched.push(r);
          }
          return signatureToBucket.get(matched.join(",")) ?? -1;
        })();

    if (bi < 0 || bi >= B) return null;

    const nextCatDem = [...club.catDem];
    nextCatDem[ci]! -= 1;
    const nextRuleDem = [...club.ruleDem];
    for (let r = 0; r < R; r += 1) {
      if (bucketMatchesRule[bi]![r] && nextRuleDem[r]! > 0) {
        nextRuleDem[r]! -= 1;
      }
    }

    const bidsMatrix = buildEffectiveBidsMatrix(minReservePerSlot, {
      ci,
      bi,
      openingBid: player.openingBid ?? 0,
    });
    return computeMinCostFromBids(bidsMatrix, nextCatDem, nextRuleDem);
  };

  const computeClubMinReserveAfterOneBestSlot = (
    clubId: string,
    minReservePerSlot: number,
  ): number | null => {
    const clubIdx = clubIndexById.get(clubId);
    if (clubIdx === undefined) return null;
    const club = internalClubs[clubIdx]!;
    if (club.totalRem <= 1) return 0;

    let minReserve: number | null = null;
    const seenBuckets = new Set<string>();
    for (const player of availablePool) {
      const ci = CATEGORY_INDEX[player.category];
      if (club.catDem[ci]! <= 0) continue;
      const bi = isDisjoint
        ? resolveBucketIndex(player.overall)
        : (() => {
            const matched: number[] = [];
            for (let r = 0; r < R; r += 1) {
              if (matchesRule(player.overall, rules[r]!)) matched.push(r);
            }
            return signatureToBucket.get(matched.join(",")) ?? -1;
          })();
      const key = `${ci}:${bi}:${player.openingBid ?? 0}`;
      if (seenBuckets.has(key)) continue;
      seenBuckets.add(key);

      const reserve = computeClubMinReserveAfterPick(
        clubId,
        player,
        minReservePerSlot,
      );
      if (reserve !== null && (minReserve === null || reserve < minReserve)) {
        minReserve = reserve;
      }
    }
    return minReserve;
  };

  const getCachedBaseBids = (minReservePerSlot: number): number[][][] => {
    const cached = baseBidsCache.get(minReservePerSlot);
    if (cached) return cached;
    const built = buildEffectiveBidsMatrix(minReservePerSlot);
    baseBidsCache.set(minReservePerSlot, built);
    return built;
  };

  const checkAuctionBudgetAfterWin = (params: {
    clubId: string;
    player: FeasibilityPlayerInput;
    bidAmount: number;
    budgetsByClubId: ReadonlyMap<string, number>;
    minReservePerSlot: number;
    useOvrReferenceOpeningBid: boolean;
  }): AuctionBudgetCheckResult => {
    const {
      clubId,
      player,
      bidAmount,
      budgetsByClubId,
      minReservePerSlot,
      useOvrReferenceOpeningBid,
    } = params;

    const clubIdx = clubIndexById.get(clubId);
    const currentBudget = budgetsByClubId.get(clubId) ?? 0;

    if (!hasValidRulesStructure || clubIdx === undefined) {
      return {
        clubAffordable: false,
        roomAffordable: false,
        minRequiredReserve: 0,
        maxAllowedBid: 0,
      };
    }

    const club = internalClubs[clubIdx]!;
    const safeMinReserve = Math.max(1, Math.trunc(minReservePerSlot));
    const fallbackReserve = Math.max(0, club.totalRem - 1) * safeMinReserve;

    if (!useOvrReferenceOpeningBid) {
      // Regra: DRF-FIN-01 — no modo fixo, vagas futuras reservam estritamente o piso por vaga (nunca o lance do atleta atual)
      const maxAllowed = Math.max(0, currentBudget - fallbackReserve);
      const affordable = bidAmount <= maxAllowed;
      return {
        clubAffordable: affordable,
        roomAffordable: affordable,
        minRequiredReserve: fallbackReserve,
        maxAllowedBid: maxAllowed,
      };
    }

    const ci = CATEGORY_INDEX[player.category];
    const bi = isDisjoint
      ? resolveBucketIndex(player.overall)
      : (() => {
          const matched: number[] = [];
          for (let r = 0; r < R; r += 1) {
            if (matchesRule(player.overall, rules[r]!)) matched.push(r);
          }
          return signatureToBucket.get(matched.join(",")) ?? -1;
        })();

    const budgetsSig = internalClubs
      .map((cl) => budgetsByClubId.get(cl.clubId) ?? 0)
      .join(",");
    const openingBidVal = player.openingBid ?? 0;
    const budgetCacheKey = `${clubId}:${ci}:${bi}:${openingBidVal}:${bidAmount}:${minReservePerSlot}:${budgetsSig}`;
    const cachedBudgetRes = auctionBudgetCache.get(budgetCacheKey);
    if (cachedBudgetRes) return cachedBudgetRes;

    const localReserve =
      computeClubMinReserveAfterPick(clubId, player, minReservePerSlot) ??
      fallbackReserve;
    const maxAllowed = Math.max(0, currentBudget - localReserve);

    if (bidAmount > maxAllowed) {
      const failRes: AuctionBudgetCheckResult = {
        clubAffordable: false,
        roomAffordable: false,
        minRequiredReserve: localReserve,
        maxAllowedBid: maxAllowed,
      };
      auctionBudgetCache.set(budgetCacheKey, failRes);
      return failRes;
    }

    // Verifica (com cache por estado + assinatura canônica de todos os saldos) se o
    // estado anterior era financeiramente viável para todos os clubes
    const baseKey = `${minReservePerSlot}:${budgetsSig}`;
    let wasRoomAffordable = wasRoomAffordableCache.get(baseKey);
    if (wasRoomAffordable === undefined) {
      const baseBids = getCachedBaseBids(minReservePerSlot);
      wasRoomAffordable = checkMultiClubBudgetFeasible(
        baseBids,
        internalClubs,
        budgetsByClubId,
        minReservePerSlot,
      );
      wasRoomAffordableCache.set(baseKey, wasRoomAffordable);
    }

    if (!wasRoomAffordable || bi < 0 || bi >= B || club.catDem[ci]! <= 0) {
      const passRes: AuctionBudgetCheckResult = {
        clubAffordable: true,
        roomAffordable: true,
        minRequiredReserve: localReserve,
        maxAllowedBid: maxAllowed,
      };
      auctionBudgetCache.set(budgetCacheKey, passRes);
      return passRes;
    }

    const nextCatDem = [...club.catDem];
    nextCatDem[ci]! -= 1;
    const nextRuleDem = [...club.ruleDem];
    for (let r = 0; r < R; r += 1) {
      if (bucketMatchesRule[bi]![r] && nextRuleDem[r]! > 0) {
        nextRuleDem[r]! -= 1;
      }
    }
    const nextClub: InternalClubDemand = {
      clubId: club.clubId,
      catDem: nextCatDem,
      ruleDem: nextRuleDem,
      totalRem: Math.max(0, club.totalRem - 1),
    };
    const nextClubs = internalClubs.map((item, idx) =>
      idx === clubIdx ? nextClub : item,
    );
    const nextBudgets = new Map(budgetsByClubId);
    nextBudgets.set(clubId, Math.max(0, currentBudget - bidAmount));

    const nextBids = buildEffectiveBidsMatrix(minReservePerSlot, {
      ci,
      bi,
      openingBid: openingBidVal,
    });

    const roomAffordable = checkMultiClubBudgetFeasible(
      nextBids,
      nextClubs,
      nextBudgets,
      minReservePerSlot,
    );

    const result: AuctionBudgetCheckResult = {
      clubAffordable: true,
      roomAffordable,
      minRequiredReserve: localReserve,
      maxAllowedBid: maxAllowed,
    };
    auctionBudgetCache.set(budgetCacheKey, result);
    return result;
  };

  const checkMultiClubOpeningBudgets = (budgetParams: {
    budgetsByClubId: ReadonlyMap<string, number>;
    minReservePerSlot: number;
    useOvrReferenceOpeningBid: boolean;
  }): boolean => {
    if (!hasValidRulesStructure || initialWitness === null) {
      return false;
    }
    const { budgetsByClubId, minReservePerSlot, useOvrReferenceOpeningBid } =
      budgetParams;
    const safeMinReserve = Math.max(1, Math.trunc(minReservePerSlot));
    if (!useOvrReferenceOpeningBid) {
      for (const cl of internalClubs) {
        const budget = budgetsByClubId.get(cl.clubId) ?? 0;
        if (budget < cl.totalRem * safeMinReserve) {
          return false;
        }
      }
      return true;
    }
    const baseBids = getCachedBaseBids(safeMinReserve);
    return checkMultiClubBudgetFeasible(
      baseBids,
      internalClubs,
      budgetsByClubId,
      safeMinReserve,
    );
  };

  return {
    isDisjointRules: isDisjoint,
    hasValidRulesStructure,
    ruleStructureErrors: ruleStructure.errors,
    isCurrentStateFeasible: () =>
      hasValidRulesStructure && initialWitness !== null,
    getInitialWitness: () => initialWitness,
    resolveBucketIndex,
    checkHypotheticalPick,
    computeClubMinReserveForRemaining,
    computeClubMinReserveAfterPick,
    computeClubMinReserveAfterOneBestSlot,
    checkMultiClubOpeningBudgets,
    checkAuctionBudgetAfterWin,
  };
}

/**
 * Valida se uma configuração inicial de liga (clubes + cotas posicionais + faixas de OVR
 * + pré-alocações já descontadas) possui pelo menos uma distribuição válida conjunta
 * `Posição × Faixas de OVR` na pool selecionada.
 */
export function checkInitialDraftSetupFeasibility(params: {
  availablePool: readonly FeasibilityPlayerInput[];
  clubs: readonly FeasibilityClubDemand[];
  overallRules: readonly FeasibilityOverallRule[];
}): InitialSetupFeasibilityResult {
  const { availablePool, clubs, overallRules } = params;
  const structure = validateOverallRulesStructure(overallRules);
  if (!structure.valid) {
    const firstErr = structure.errors[0]!;
    const offendingRule =
      overallRules.find((r) => r.id === firstErr.ruleId) ??
      overallRules[0] ??
      null;
    return {
      feasible: false,
      blockingCategory: null,
      blockingRule: offendingRule,
      structureError: firstErr,
    };
  }

  if (clubs.length === 0) {
    return {
      feasible: true,
      blockingCategory: null,
      blockingRule: null,
      structureError: null,
    };
  }

  const evaluator = createDraftFeasibilityEvaluator({
    availablePool,
    clubs,
    overallRules,
  });

  if (evaluator.isCurrentStateFeasible()) {
    return {
      feasible: true,
      blockingCategory: null,
      blockingRule: null,
      structureError: null,
    };
  }

  // Diagnostica o motivo principal da inviabilidade inicial para orientar o organizador
  const rules = [...overallRules];
  const R = rules.length;
  const B = R + 1;

  const supply: number[][] = Array.from({ length: 4 }, () =>
    Array<number>(B).fill(0),
  );
  for (const player of availablePool) {
    const ci = CATEGORY_INDEX[player.category];
    let bi = R;
    for (let r = 0; r < R; r += 1) {
      if (matchesRule(player.overall, rules[r]!)) {
        bi = r;
        break;
      }
    }
    supply[ci]![bi]! += 1;
  }

  const internalClubs: InternalClubDemand[] = clubs.map((cl) => ({
    clubId: cl.clubId,
    catDem: FEASIBILITY_POSITION_ORDER.map((cat) =>
      Math.max(0, cl.remainingPositions[cat] ?? 0),
    ),
    ruleDem: rules.map((rule) =>
      Math.max(0, cl.remainingOverallRules[rule.id] ?? 0),
    ),
    totalRem: Math.max(0, cl.remainingSlots),
  }));

  const necessary = checkGlobalNecessaryDisjoint(supply, internalClubs, rules);
  if (!necessary.ok) {
    return {
      feasible: false,
      blockingCategory: necessary.blockingCategory,
      blockingRule: necessary.blockingRule,
      structureError: null,
    };
  }

  return {
    feasible: false,
    blockingCategory: null,
    blockingRule: rules[0] ?? null,
    structureError: null,
  };
}

// =============================================================================
// Regra Unificada: Cota Mínima + Vagas Livres + Excedente Global + Guarda 2D
// Regras: DRF-OVR-01, DRF-VIA-01, DRF-VIA-02 (A04-08)
// =============================================================================

export interface OverallRulePoolQuotaSnapshot {
  ruleId: string;
  min: number;
  max: number;
  requiredPerClub: number;
  poolTotal: number;
  allocatedInClub: number;
  clubExcess: number;
  allocatedAcrossClubsTotal: number;
  globalCommittedSlots: number;
  globalSurplusRemaining: number;
  isQuotaMetInClub: boolean;
}

export interface ClubOverallFreeSlotsSnapshot {
  totalSquadTarget: number;
  totalRequiredOverallSlots: number;
  freeOverallSlotsTotal: number;
  clubExcessInRules: number;
  clubOutsideRulesCount: number;
  freeOverallSlotsUsed: number;
  freeOverallSlotsRemaining: number;
  rules: OverallRulePoolQuotaSnapshot[];
}

/**
 * Calcula, para um clube específico e uma pool, as métricas unificadas de
 * Cota Mínima + Vagas Livres de OVR + Excedente Global da pool (`DRF-OVR-01`, `A04-08`).
 */
export function computeClubOverallFreeSlotsSnapshot(params: {
  clubId: string;
  clubIds: readonly string[];
  totalSquadTarget: number;
  overallRules: readonly FeasibilityOverallRule[];
  pool: readonly FeasibilityPlayerInput[];
  allocationsByClub: ReadonlyMap<string, readonly FeasibilityPlayerInput[]>;
}): ClubOverallFreeSlotsSnapshot {
  const {
    clubId,
    clubIds,
    totalSquadTarget,
    overallRules,
    pool,
    allocationsByClub,
  } = params;

  const clubAllocated = allocationsByClub.get(clubId) ?? [];
  const totalRequiredOverallSlots = overallRules.reduce(
    (sum, r) => sum + Math.max(0, r.quantity),
    0,
  );
  const freeOverallSlotsTotal = Math.max(
    0,
    totalSquadTarget - totalRequiredOverallSlots,
  );

  let clubExcessInRules = 0;
  let clubMatchedCount = 0;

  const rulesSnapshot: OverallRulePoolQuotaSnapshot[] = overallRules.map(
    (rule) => {
      const poolTotal = pool.filter((p) =>
        matchesRule(p.overall, rule),
      ).length;
      const allocatedInClub = clubAllocated.filter((p) =>
        matchesRule(p.overall, rule),
      ).length;
      const clubExcess = Math.max(0, allocatedInClub - rule.quantity);
      clubExcessInRules += clubExcess;
      clubMatchedCount += allocatedInClub;

      let allocatedAcrossClubsTotal = 0;
      let globalCommittedSlots = 0;
      for (const cid of clubIds) {
        const count = (allocationsByClub.get(cid) ?? []).filter((p) =>
          matchesRule(p.overall, rule),
        ).length;
        allocatedAcrossClubsTotal += count;
        globalCommittedSlots += Math.max(rule.quantity, count);
      }

      const globalSurplusRemaining = poolTotal - globalCommittedSlots;

      return {
        ruleId: rule.id,
        min: rule.range.min,
        max: rule.range.max,
        requiredPerClub: rule.quantity,
        poolTotal,
        allocatedInClub,
        clubExcess,
        allocatedAcrossClubsTotal,
        globalCommittedSlots,
        globalSurplusRemaining,
        isQuotaMetInClub: allocatedInClub >= rule.quantity,
      };
    },
  );

  const clubOutsideRulesCount = Math.max(
    0,
    clubAllocated.length - clubMatchedCount,
  );
  const freeOverallSlotsUsed = clubExcessInRules + clubOutsideRulesCount;
  const freeOverallSlotsRemaining = freeOverallSlotsTotal - freeOverallSlotsUsed;

  return {
    totalSquadTarget,
    totalRequiredOverallSlots,
    freeOverallSlotsTotal,
    clubExcessInRules,
    clubOutsideRulesCount,
    freeOverallSlotsUsed,
    freeOverallSlotsRemaining,
    rules: rulesSnapshot,
  };
}

export type PreAllocationBlockReasonCode =
  | "INVALID_OVERALL_RULES_STRUCTURE"
  | "CLUB_NOT_FOUND"
  | "PLAYER_NOT_IN_POOL"
  | "PLAYER_ALREADY_ALLOCATED"
  | "CLUB_SQUAD_FULL"
  | "POSITION_QUOTA_FULL"
  | "NO_FREE_OVERALL_SLOTS"
  | "NO_GLOBAL_OVERALL_SURPLUS"
  | "CLUB_2D_INFEASIBLE"
  | "ROOM_2D_INFEASIBLE";

export interface PreAllocationCandidateEvaluation {
  allowed: boolean;
  reasonCode: PreAllocationBlockReasonCode | null;
  blockingCategory: PositionCategory | null;
  blockingRule: FeasibilityOverallRule | null;
  usesFreeSlot: boolean;
  quotaSnapshot: ClubOverallFreeSlotsSnapshot | null;
}

/**
 * Avalia um candidato para Pré-Alocação (Passo 01) ou vínculo antecipado com a
 * regra unificada `DRF-OVR-01` + `DRF-VIA-01/02`:
 * 1. Estrutura válida/disjunta de `overallRules`;
 * 2. Cota posicional e tamanho do elenco;
 * 3. Cota mínima + Vagas Livres (`freeOverallSlotsRemaining > 0`) + Excedente Global (`globalSurplusRemaining > 0`);
 * 4. Guarda conjunta 2D (`Posição × OVR`) para o clube e para a sala global.
 */
export function evaluatePreAllocationCandidate(params: {
  clubId: string;
  candidate: FeasibilityPlayerInput;
  positionTargets: Record<PositionCategory, number>;
  overallRules: readonly FeasibilityOverallRule[];
  pool: readonly FeasibilityPlayerInput[];
  allocationsByClub: ReadonlyMap<string, readonly FeasibilityPlayerInput[]>;
  clubIds: readonly string[];
}): PreAllocationCandidateEvaluation {
  const {
    clubId,
    candidate,
    positionTargets,
    overallRules,
    pool,
    allocationsByClub,
    clubIds,
  } = params;

  const structure = validateOverallRulesStructure(overallRules);
  if (!structure.valid) {
    const firstErr = structure.errors[0]!;
    return {
      allowed: false,
      reasonCode: "INVALID_OVERALL_RULES_STRUCTURE",
      blockingCategory: null,
      blockingRule:
        overallRules.find((r) => r.id === firstErr.ruleId) ??
        overallRules[0] ??
        null,
      usesFreeSlot: false,
      quotaSnapshot: null,
    };
  }

  if (!clubIds.includes(clubId)) {
    return {
      allowed: false,
      reasonCode: "CLUB_NOT_FOUND",
      blockingCategory: null,
      blockingRule: null,
      usesFreeSlot: false,
      quotaSnapshot: null,
    };
  }

  const totalSquadTarget =
    positionTargets.GK +
    positionTargets.DEF +
    positionTargets.MID +
    positionTargets.FWD;

  const quotaSnapshot = computeClubOverallFreeSlotsSnapshot({
    clubId,
    clubIds,
    totalSquadTarget,
    overallRules,
    pool,
    allocationsByClub,
  });

  // Regra: DRF-OVR-01, A04-04 — candidato precisa existir na pool oficial selecionada
  if (!pool.some((p) => p.id === candidate.id)) {
    return {
      allowed: false,
      reasonCode: "PLAYER_NOT_IN_POOL",
      blockingCategory: candidate.category,
      blockingRule: null,
      usesFreeSlot: false,
      quotaSnapshot,
    };
  }

  const allocatedPlayerIds = new Set<string>();
  for (const list of allocationsByClub.values()) {
    for (const p of list) {
      allocatedPlayerIds.add(p.id);
    }
  }

  if (allocatedPlayerIds.has(candidate.id)) {
    return {
      allowed: false,
      reasonCode: "PLAYER_ALREADY_ALLOCATED",
      blockingCategory: candidate.category,
      blockingRule: null,
      usesFreeSlot: false,
      quotaSnapshot,
    };
  }

  const clubAllocated = allocationsByClub.get(clubId) ?? [];
  if (clubAllocated.length >= totalSquadTarget) {
    return {
      allowed: false,
      reasonCode: "CLUB_SQUAD_FULL",
      blockingCategory: candidate.category,
      blockingRule: null,
      usesFreeSlot: false,
      quotaSnapshot,
    };
  }

  const posCountInClub = clubAllocated.filter(
    (p) => p.category === candidate.category,
  ).length;
  if (posCountInClub >= (positionTargets[candidate.category] ?? 0)) {
    return {
      allowed: false,
      reasonCode: "POSITION_QUOTA_FULL",
      blockingCategory: candidate.category,
      blockingRule: null,
      usesFreeSlot: false,
      quotaSnapshot,
    };
  }

  const matchingRule =
    overallRules.find((r) => matchesRule(candidate.overall, r)) ?? null;
  const matchingRuleSnap = matchingRule
    ? quotaSnapshot.rules.find((r) => r.ruleId === matchingRule.id) ?? null
    : null;

  const usesFreeSlot =
    matchingRuleSnap === null || matchingRuleSnap.isQuotaMetInClub;

  if (usesFreeSlot) {
    if (quotaSnapshot.freeOverallSlotsRemaining <= 0) {
      return {
        allowed: false,
        reasonCode: "NO_FREE_OVERALL_SLOTS",
        blockingCategory: null,
        blockingRule: matchingRule,
        usesFreeSlot: true,
        quotaSnapshot,
      };
    }

    if (matchingRuleSnap && matchingRuleSnap.globalSurplusRemaining <= 0) {
      return {
        allowed: false,
        reasonCode: "NO_GLOBAL_OVERALL_SURPLUS",
        blockingCategory: null,
        blockingRule: matchingRule,
        usesFreeSlot: true,
        quotaSnapshot,
      };
    }
  }

  // Guarda conjunta 2D (Posição × Faixas de OVR)
  const availablePool = pool.filter((p) => !allocatedPlayerIds.has(p.id));
  const clubDemands: FeasibilityClubDemand[] = clubIds.map((cid) => {
    const list = allocationsByClub.get(cid) ?? [];
    const posCounts: Record<PositionCategory, number> = {
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };
    for (const p of list) {
      posCounts[p.category] += 1;
    }

    const remainingPositions: Record<PositionCategory, number> = {
      GK: Math.max(0, positionTargets.GK - posCounts.GK),
      DEF: Math.max(0, positionTargets.DEF - posCounts.DEF),
      MID: Math.max(0, positionTargets.MID - posCounts.MID),
      FWD: Math.max(0, positionTargets.FWD - posCounts.FWD),
    };

    const remainingOverallRules: Record<string, number> = {};
    for (const rule of overallRules) {
      const actual = list.filter((p) => matchesRule(p.overall, rule)).length;
      remainingOverallRules[rule.id] = Math.max(0, rule.quantity - actual);
    }

    return {
      clubId: cid,
      remainingPositions,
      remainingOverallRules,
      remainingSlots: Math.max(0, totalSquadTarget - list.length),
    };
  });

  const evaluator = createDraftFeasibilityEvaluator({
    availablePool,
    clubs: clubDemands,
    overallRules,
  });

  const check2d = evaluator.checkHypotheticalPick(clubId, candidate);
  if (!check2d.clubFeasible) {
    return {
      allowed: false,
      reasonCode: "CLUB_2D_INFEASIBLE",
      blockingCategory: check2d.clubBlockingCategory,
      blockingRule: check2d.clubBlockingRule,
      usesFreeSlot,
      quotaSnapshot,
    };
  }

  if (!check2d.roomFeasible && evaluator.isCurrentStateFeasible()) {
    return {
      allowed: false,
      reasonCode: "ROOM_2D_INFEASIBLE",
      blockingCategory: check2d.roomBlockingCategory,
      blockingRule: check2d.roomBlockingRule,
      usesFreeSlot,
      quotaSnapshot,
    };
  }

  return {
    allowed: true,
    reasonCode: null,
    blockingCategory: null,
    blockingRule: null,
    usesFreeSlot,
    quotaSnapshot,
  };
}

// =============================================================================
// Precificação FIN-VAL-01 e Validador Financeiro Clube a Clube (DRF-FIN-01)
// Regras: FIN-VAL-01, DRF-FIN-01, FIN-LED-03 (A08-03, A08-04, A11-02, A14-01)
// =============================================================================

/**
 * Busca o valor de referência inteiro (> 0) na tabela OVR configurada na temporada.
 * Nunca usa valores hardcoded ocultos.
 */
export function resolveOvrReferenceValueForOverall(
  overall: number,
  tiers: readonly OvrReferenceValueTier[],
): number | null {
  for (const tier of tiers) {
    if (overall >= tier.minOverall && overall <= tier.maxOverall) {
      if (Number.isSafeInteger(tier.referenceValue) && tier.referenceValue > 0) {
        return tier.referenceValue;
      }
      return null;
    }
  }
  return null;
}

/**
 * Regra: FIN-VAL-01, DRF-FIN-01, FIN-LED-03 (A08-03, A14-01) — calcula o lance inicial
 * do Leilão de Abertura sem nenhuma tabela hardcoded (1M..14M removida).
 * - Se `openingBidMode === "ovr_reference_pct"` e `ovrReferenceValueEnabled === true` com faixas válidas:
 *   aplica `openingBidOvrPercent` (10..100, default 50) em BigInt (`half_up`) com piso efetivo `>= 1`.
 * - Caso contrário (`fixed` ou tabela OVR desativada): retorna `Math.max(1, Math.trunc(fixedOpeningBid))`.
 */
export function computeOpeningAuctionBid(
  overall: number,
  policy: OpeningAuctionPricingPolicy,
): number {
  const safeFixedFloor = Number.isFinite(policy.fixedOpeningBid)
    ? Math.max(1, Math.trunc(policy.fixedOpeningBid))
    : 1;

  if (
    policy.openingBidMode !== "ovr_reference_pct" ||
    !policy.ovrReferenceValueEnabled ||
    !policy.ovrReferenceValueTiers ||
    policy.ovrReferenceValueTiers.length === 0
  ) {
    return safeFixedFloor;
  }

  const refValue = resolveOvrReferenceValueForOverall(
    overall,
    policy.ovrReferenceValueTiers,
  );
  if (refValue === null) {
    return safeFixedFloor;
  }

  const rawPercent = policy.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT;
  const clampedPercent = Number.isInteger(rawPercent)
    ? Math.min(
        MAX_OPENING_BID_OVR_PERCENT,
        Math.max(MIN_OPENING_BID_OVR_PERCENT, rawPercent),
      )
    : DEFAULT_OPENING_BID_OVR_PERCENT;

  const computed = applyPercentHalfUpNumber(refValue, clampedPercent);
  return Math.max(1, computed);
}

export interface OpeningAuctionClubDeficit {
  clubId: string;
  initialBudget: number;
  minRequiredBudget: number;
  deficit: number;
  remainingSlots: number;
}

export type OpeningAuctionFinancialBlockingReason =
  | "OVERLAPPING_OVERALL_RULES"
  | "DUPLICATE_OVERALL_RULE_ID"
  | "INVALID_OVERALL_RULES"
  | "INVALID_PRICING_POLICY"
  | "SETUP_INFEASIBLE"
  | "INSUFFICIENT_CLUB_BUDGET"
  | "ROOM_BUDGET_CONGESTION";

export interface OpeningAuctionFinancialFeasibilityResult {
  feasible: boolean;
  roomFeasible: boolean;
  effectiveFloorPerSlot: number;
  blockingReason: OpeningAuctionFinancialBlockingReason | null;
  clubDeficits: OpeningAuctionClubDeficit[];
  minRequiredBudgetByClubId: Record<string, number>;
}

/**
 * Regra: DRF-FIN-01, FIN-VAL-01, FIN-LED-03 (A08-04, A11-02, A14-01) — validador
 * financeiro único clube a clube para o Leilão de Abertura (`opening_auction`),
 * consumido por Passo 03, Passo 05, Passo 06, Deploy e Lobby da Sala de Draft.
 */
export function checkOpeningAuctionFinancialFeasibility(params: {
  availablePool: readonly FeasibilityPlayerInput[];
  clubs: readonly (FeasibilityClubDemand & { initialBudget: number })[];
  overallRules: readonly FeasibilityOverallRule[];
  pricingPolicy: OpeningAuctionPricingPolicy;
}): OpeningAuctionFinancialFeasibilityResult {
  const { availablePool, clubs, overallRules, pricingPolicy } = params;

  const structure = validateOverallRulesStructure(overallRules);
  if (!structure.valid) {
    const firstCode = structure.errors[0]?.code;
    const reason: OpeningAuctionFinancialBlockingReason =
      firstCode === "OVERLAPPING_OVERALL_RULES"
        ? "OVERLAPPING_OVERALL_RULES"
        : firstCode === "DUPLICATE_OVERALL_RULE_ID"
          ? "DUPLICATE_OVERALL_RULE_ID"
          : "INVALID_OVERALL_RULES";
    return {
      feasible: false,
      roomFeasible: false,
      effectiveFloorPerSlot: 1,
      blockingReason: reason,
      clubDeficits: [],
      minRequiredBudgetByClubId: {},
    };
  }

  const useOvrPct = pricingPolicy.openingBidMode === "ovr_reference_pct";
  if (useOvrPct) {
    const pct =
      pricingPolicy.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT;
    const tiers = pricingPolicy.ovrReferenceValueTiers;
    if (
      !pricingPolicy.ovrReferenceValueEnabled ||
      !tiers ||
      tiers.length === 0 ||
      !Number.isInteger(pct) ||
      pct < MIN_OPENING_BID_OVR_PERCENT ||
      pct > MAX_OPENING_BID_OVR_PERCENT
    ) {
      return {
        feasible: false,
        roomFeasible: false,
        effectiveFloorPerSlot: 1,
        blockingReason: "INVALID_PRICING_POLICY",
        clubDeficits: [],
        minRequiredBudgetByClubId: {},
      };
    }

    // Regra: FIN-VAL-01 — valida que as faixas da tabela OVR são disjuntas, em 1..99 e com referenceValue > 0
    const sortedTiers = [...tiers].sort((a, b) => {
      if (a.minOverall !== b.minOverall) return a.minOverall - b.minOverall;
      return a.maxOverall - b.maxOverall;
    });
    for (let i = 0; i < sortedTiers.length; i += 1) {
      const t = sortedTiers[i]!;
      const invalidBounds =
        !Number.isInteger(t.minOverall) ||
        !Number.isInteger(t.maxOverall) ||
        t.minOverall < MIN_OVR ||
        t.maxOverall > MAX_OVR ||
        t.minOverall > t.maxOverall ||
        !Number.isSafeInteger(t.referenceValue) ||
        t.referenceValue <= 0;
      const overlapsNext =
        i + 1 < sortedTiers.length &&
        t.maxOverall >= sortedTiers[i + 1]!.minOverall;
      if (invalidBounds || overlapsNext) {
        return {
          feasible: false,
          roomFeasible: false,
          effectiveFloorPerSlot: 1,
          blockingReason: "INVALID_PRICING_POLICY",
          clubDeficits: [],
          minRequiredBudgetByClubId: {},
        };
      }
    }

    for (const player of availablePool) {
      if (resolveOvrReferenceValueForOverall(player.overall, tiers) === null) {
        return {
          feasible: false,
          roomFeasible: false,
          effectiveFloorPerSlot: 1,
          blockingReason: "INVALID_PRICING_POLICY",
          clubDeficits: [],
          minRequiredBudgetByClubId: {},
        };
      }
    }
  } else {
    if (
      !Number.isSafeInteger(pricingPolicy.fixedOpeningBid) ||
      pricingPolicy.fixedOpeningBid < 1
    ) {
      return {
        feasible: false,
        roomFeasible: false,
        effectiveFloorPerSlot: 1,
        blockingReason: "INVALID_PRICING_POLICY",
        clubDeficits: [],
        minRequiredBudgetByClubId: {},
      };
    }
  }

  const effectiveFloorPerSlot = useOvrPct
    ? 1
    : Math.max(1, Math.trunc(pricingPolicy.fixedOpeningBid));

  if (clubs.length === 0) {
    return {
      feasible: true,
      roomFeasible: true,
      effectiveFloorPerSlot,
      blockingReason: null,
      clubDeficits: [],
      minRequiredBudgetByClubId: {},
    };
  }

  const pricedPool: FeasibilityPlayerInput[] = availablePool.map((player) => ({
    ...player,
    openingBid: computeOpeningAuctionBid(player.overall, pricingPolicy),
  }));

  const evaluator = createDraftFeasibilityEvaluator({
    availablePool: pricedPool,
    clubs,
    overallRules,
  });

  if (!evaluator.isCurrentStateFeasible()) {
    return {
      feasible: false,
      roomFeasible: false,
      effectiveFloorPerSlot,
      blockingReason: "SETUP_INFEASIBLE",
      clubDeficits: [],
      minRequiredBudgetByClubId: {},
    };
  }

  const clubDeficits: OpeningAuctionClubDeficit[] = [];
  const minRequiredBudgetByClubId: Record<string, number> = {};
  const budgetsByClubId = new Map<string, number>();

  for (const club of clubs) {
    const safeBudget = Number.isFinite(club.initialBudget)
      ? Math.trunc(club.initialBudget)
      : 0;
    budgetsByClubId.set(club.clubId, safeBudget);

    const remainingSlots = Math.max(
      0,
      (club.remainingPositions.GK ?? 0) +
        (club.remainingPositions.DEF ?? 0) +
        (club.remainingPositions.MID ?? 0) +
        (club.remainingPositions.FWD ?? 0),
    );

    const minRequiredBudget = useOvrPct
      ? (evaluator.computeClubMinReserveForRemaining(club.clubId, 1) ??
        remainingSlots)
      : remainingSlots * effectiveFloorPerSlot;

    minRequiredBudgetByClubId[club.clubId] = minRequiredBudget;

    if (safeBudget < minRequiredBudget) {
      clubDeficits.push({
        clubId: club.clubId,
        initialBudget: safeBudget,
        minRequiredBudget,
        deficit: minRequiredBudget - safeBudget,
        remainingSlots,
      });
    }
  }

  if (clubDeficits.length > 0) {
    return {
      feasible: false,
      roomFeasible: false,
      effectiveFloorPerSlot,
      blockingReason: "INSUFFICIENT_CLUB_BUDGET",
      clubDeficits,
      minRequiredBudgetByClubId,
    };
  }

  const roomFeasible = evaluator.checkMultiClubOpeningBudgets({
    budgetsByClubId,
    minReservePerSlot: effectiveFloorPerSlot,
    useOvrReferenceOpeningBid: useOvrPct,
  });

  return {
    feasible: roomFeasible,
    roomFeasible,
    effectiveFloorPerSlot,
    blockingReason: roomFeasible ? null : "ROOM_BUDGET_CONGESTION",
    clubDeficits: [],
    minRequiredBudgetByClubId,
  };
}
