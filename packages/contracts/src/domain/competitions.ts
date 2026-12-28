/**
 * Funções puras compartilhadas de competições e motor da pirâmide de divisões (fila contínua).
 * Regras: CMP-DIV-01, CMP-FMT-01, FIN-PRZ-01, T02-05, T02-06, ADR 0008.
 */
import {
  MAX_CLUBS,
  MAX_CLUBS_PER_LEAGUE,
  MAX_DIVISIONS,
  MAX_OVR,
  MAX_POINTS_VALUE,
  MAX_TIMEZONE_LENGTH,
  MIN_CLUBS,
  MIN_CLUBS_PER_LEAGUE,
  MIN_OVR,
  MIN_POINTS_VALUE,
} from "../constants";
import {
  TIEBREAKER_IDS,
  type CupFormat,
  type LeagueMatchFormat,
  type TiebreakerId,
} from "../enums";

/**
 * Regra: CMP-FMT-01 — Calcula o total de rodadas do calendário de uma liga.
 * Com número ímpar de clubes, adiciona-se 1 folga (bye) por rodada, gerando `N` rodadas por turno.
 */
export function calculateLeagueTotalRounds(
  clubsCount: number,
  format: LeagueMatchFormat,
): number {
  if (!Number.isInteger(clubsCount) || clubsCount < MIN_CLUBS_PER_LEAGUE) {
    return 0;
  }
  const effectiveTeams = clubsCount % 2 === 0 ? clubsCount : clubsCount + 1;
  const singleTurnRounds = effectiveTeams - 1;
  return format === "round_trip" ? singleTurnRounds * 2 : singleTurnRounds;
}

/**
 * Regra: CMP-FMT-01, T02-05 — Calcula quantas partidas efetivas cada clube disputa na liga
 * (sem contar folgas `bye` em ligas ímpares).
 */
export function calculateLeagueMatchesPerClub(
  clubsCount: number,
  format: LeagueMatchFormat,
): number {
  if (!Number.isInteger(clubsCount) || clubsCount < MIN_CLUBS_PER_LEAGUE) {
    return 0;
  }
  const singleTurnMatches = clubsCount - 1;
  return format === "round_trip" ? singleTurnMatches * 2 : singleTurnMatches;
}

export interface CupSemifinalsInput {
  readonly cupFormat: CupFormat;
  readonly totalSlots: number;
  readonly groupsCount?: number;
  readonly advancePerGroup?: number;
  readonly leagueStageQualifiers?: number;
  readonly byeSlots?: number;
  readonly qualificationRules?: ReadonlyArray<{
    readonly entryStage?: "initial" | "knockout_bye";
    readonly slotsCount: number;
  }>;
}

function resolveByeSlotsCount(cup: CupSemifinalsInput): number {
  if (typeof cup.byeSlots === "number" && Number.isFinite(cup.byeSlots)) {
    return Math.max(0, Math.trunc(cup.byeSlots));
  }
  if (!cup.qualificationRules) {
    return 0;
  }
  let total = 0;
  for (const rule of cup.qualificationRules) {
    if (rule.entryStage === "knockout_bye" && Number.isFinite(rule.slotsCount)) {
      total += Math.max(0, Math.trunc(rule.slotsCount));
    }
  }
  return total;
}

function toSafeNonNegativeInt(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.trunc(value));
}

/**
 * Regra: CMP-FMT-01, FIN-PRZ-01, T02-06 — Retorna o número efetivo de clubes na Stage `KNOCKOUT`
 * de uma copa (incluindo entradas com `knockout_bye` em copas de 2 fases).
 */
export function getEffectiveCupKnockoutSlots(cup: CupSemifinalsInput): number {
  if (cup.cupFormat === "knockout") {
    return toSafeNonNegativeInt(cup.totalSlots);
  }

  const byeSlots = resolveByeSlotsCount(cup);

  if (cup.cupFormat === "groups_knockout") {
    const groupsCount = toSafeNonNegativeInt(cup.groupsCount);
    const advancePerGroup = toSafeNonNegativeInt(cup.advancePerGroup);
    return groupsCount * advancePerGroup + byeSlots;
  }

  const leagueQualifiers = toSafeNonNegativeInt(cup.leagueStageQualifiers);
  return leagueQualifiers + byeSlots;
}

/**
 * Regra: FIN-PRZ-01, T02-06 — Premiação de semifinalistas em copas só existe quando
 * a chave eliminatória efetiva possuir `>= 4` clubes.
 */
export function hasCupSemifinals(cup: CupSemifinalsInput): boolean {
  return getEffectiveCupKnockoutSlots(cup) >= 4;
}

// ============================================================================
// Motor Puro da Pirâmide de Divisões & Fila Contínua (Regra: CMP-DIV-01)
// ============================================================================

export interface DivisionBounds {
  readonly minDivisions: number;
  readonly maxDivisions: number;
  readonly defaultDivisions: number;
}

/**
 * Regra: CMP-DIV-01 — Calcula limites de quantidade de divisões `D` para `N` clubes (`2..140`).
 * Retorna zeros quando `totalClubs` está fora da faixa válida `2..140`.
 */
export function computeDivisionBounds(totalClubs: number): DivisionBounds {
  if (
    !Number.isInteger(totalClubs) ||
    totalClubs < MIN_CLUBS ||
    totalClubs > MAX_CLUBS
  ) {
    return { minDivisions: 0, maxDivisions: 0, defaultDivisions: 0 };
  }
  const minDivisions = Math.ceil(totalClubs / MAX_CLUBS_PER_LEAGUE);
  const maxDivisions = Math.min(
    MAX_DIVISIONS,
    Math.floor(totalClubs / MIN_CLUBS_PER_LEAGUE),
  );
  const defaultDivisions = Math.min(
    maxDivisions,
    Math.max(
      minDivisions,
      Math.min(MAX_DIVISIONS, Math.ceil(totalClubs / 20)),
    ),
  );
  return { minDivisions, maxDivisions, defaultDivisions };
}

export interface EditableDivisionClubBounds {
  readonly min: number;
  readonly max: number;
  readonly editable: boolean;
}

/**
 * Regra: CMP-DIV-01 — Limites editáveis de `clubsCount` para cada divisão quando existem `D` divisões.
 */
export function computeEditableDivisionClubBounds(
  totalClubs: number,
  divisionsCount: number,
): EditableDivisionClubBounds {
  if (
    !Number.isInteger(totalClubs) ||
    !Number.isInteger(divisionsCount) ||
    totalClubs < MIN_CLUBS ||
    totalClubs > MAX_CLUBS ||
    divisionsCount < 1
  ) {
    return { min: 0, max: 0, editable: false };
  }

  const { minDivisions, maxDivisions } = computeDivisionBounds(totalClubs);
  if (divisionsCount < minDivisions || divisionsCount > maxDivisions) {
    return { min: 0, max: 0, editable: false };
  }

  if (divisionsCount === 1) {
    return { min: totalClubs, max: totalClubs, editable: false };
  }

  const min = Math.max(
    MIN_CLUBS_PER_LEAGUE,
    totalClubs - (divisionsCount - 1) * MAX_CLUBS_PER_LEAGUE,
  );
  const max = Math.min(
    MAX_CLUBS_PER_LEAGUE,
    totalClubs - (divisionsCount - 1) * MIN_CLUBS_PER_LEAGUE,
  );
  return { min, max, editable: min <= max };
}

export function sliceFlatClubsByCounts(
  flatClubIds: readonly string[],
  counts: readonly number[],
): string[][] {
  const result: string[][] = [];
  let cursor = 0;
  for (const count of counts) {
    result.push(flatClubIds.slice(cursor, cursor + count));
    cursor += count;
  }
  return result;
}

/**
 * Regra: CMP-DIV-01 — Inicialização automática da pirâmide:
 * `D = min(5, ceil(N / 20))`, distribuição equilibrada com resto `+1` alocado de cima para baixo.
 */
export function distributeClubsInitialPyramid(
  orderedClubIds: readonly string[],
): string[][] {
  const uniqueIds = Array.from(new Set(orderedClubIds));
  const total = uniqueIds.length;
  if (total < MIN_CLUBS || total > MAX_CLUBS) {
    return [];
  }

  const { defaultDivisions } = computeDivisionBounds(total);
  const base = Math.floor(total / defaultDivisions);
  const remainder = total % defaultDivisions;
  const counts = Array.from(
    { length: defaultDivisions },
    (_, idx) => base + (idx < remainder ? 1 : 0),
  );

  return sliceFlatClubsByCounts(uniqueIds, counts);
}

/**
 * Regra: CMP-DIV-01 — Rebalanceamento do vetor de tamanhos pelo Modelo de Fila Contínua.
 * Prioridade de absorção de `-delta`: `[D - 1, D - 2, ..., targetIndex + 1, targetIndex - 1, ..., 0]`.
 */
export function rebalanceDivisionCounts(
  currentCounts: readonly number[],
  targetIndex: number,
  requestedNewCount: number,
): number[] | null {
  const divisionsCount = currentCounts.length;
  if (
    divisionsCount < 1 ||
    !Number.isInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= divisionsCount ||
    !Number.isInteger(requestedNewCount)
  ) {
    return null;
  }

  const totalClubs = currentCounts.reduce((acc, value) => acc + value, 0);
  const bounds = computeEditableDivisionClubBounds(totalClubs, divisionsCount);
  if (requestedNewCount < bounds.min || requestedNewCount > bounds.max) {
    return null;
  }

  const nextCounts = [...currentCounts];
  const oldCount = nextCounts[targetIndex]!;
  const delta = requestedNewCount - oldCount;
  if (delta === 0) {
    return nextCounts;
  }

  nextCounts[targetIndex] = requestedNewCount;

  const donorOrder: number[] = [];
  for (let i = divisionsCount - 1; i > targetIndex; i -= 1) {
    donorOrder.push(i);
  }
  for (let i = targetIndex - 1; i >= 0; i -= 1) {
    donorOrder.push(i);
  }

  if (delta > 0) {
    let remainingToRemove = delta;
    for (const idx of donorOrder) {
      if (remainingToRemove === 0) break;
      const available = nextCounts[idx]! - MIN_CLUBS_PER_LEAGUE;
      const take = Math.min(remainingToRemove, Math.max(0, available));
      nextCounts[idx] = nextCounts[idx]! - take;
      remainingToRemove -= take;
    }
    if (remainingToRemove !== 0) {
      return null;
    }
  } else {
    let remainingToAdd = -delta;
    for (const idx of donorOrder) {
      if (remainingToAdd === 0) break;
      const capacity = MAX_CLUBS_PER_LEAGUE - nextCounts[idx]!;
      const give = Math.min(remainingToAdd, Math.max(0, capacity));
      nextCounts[idx] = nextCounts[idx]! + give;
      remainingToAdd -= give;
    }
    if (remainingToAdd !== 0) {
      return null;
    }
  }

  return nextCounts;
}

/**
 * Regra: CMP-DIV-01 — Aplica `rebalanceDivisionCounts` e re-fatia a fila contínua `flat`.
 */
export function rebalancePyramidOnCountChange(
  divisionsClubIds: readonly (readonly string[])[],
  targetIndex: number,
  requestedNewCount: number,
): string[][] | null {
  const currentCounts = divisionsClubIds.map((div) => div.length);
  const nextCounts = rebalanceDivisionCounts(
    currentCounts,
    targetIndex,
    requestedNewCount,
  );
  if (!nextCounts) {
    return null;
  }
  const flat = divisionsClubIds.flat();
  return sliceFlatClubsByCounts(flat, nextCounts);
}

/**
 * Regra: CMP-DIV-01 — Movimento manual pontual (`src -> dst`) sem cascata.
 * Bloqueado se origem ficar `< 2` ou destino exceder `32`.
 */
export function moveClubBetweenDivisions(
  divisionsClubIds: readonly (readonly string[])[],
  clubId: string,
  sourceIndex: number,
  targetIndex: number,
): string[][] | null {
  if (
    sourceIndex === targetIndex ||
    sourceIndex < 0 ||
    sourceIndex >= divisionsClubIds.length ||
    targetIndex < 0 ||
    targetIndex >= divisionsClubIds.length
  ) {
    return null;
  }

  const source = divisionsClubIds[sourceIndex]!;
  const target = divisionsClubIds[targetIndex]!;
  if (
    source.length <= MIN_CLUBS_PER_LEAGUE ||
    target.length >= MAX_CLUBS_PER_LEAGUE
  ) {
    return null;
  }
  if (!source.includes(clubId) || target.includes(clubId)) {
    return null;
  }

  return divisionsClubIds.map((div, idx) => {
    if (idx === sourceIndex) {
      return div.filter((id) => id !== clubId);
    }
    if (idx === targetIndex) {
      return [...div, clubId];
    }
    return [...div];
  });
}

/**
 * Regra: CMP-DIV-01 — Adiciona nova divisão na base da pirâmide enquanto `D < D_max`,
 * com alvo inicial `min(20, max(2, floor(lastDiv.clubsCount / 2)))`, absorvendo de baixo para cima.
 */
export function addDivisionToPyramid(
  divisionsClubIds: readonly (readonly string[])[],
): string[][] | null {
  const flat = divisionsClubIds.flat();
  const totalClubs = flat.length;
  const divisionsCount = divisionsClubIds.length;
  const { maxDivisions } = computeDivisionBounds(totalClubs);

  if (divisionsCount < 1 || divisionsCount >= maxDivisions) {
    return null;
  }

  const counts = divisionsClubIds.map((div) => div.length);
  const lastCount = counts[divisionsCount - 1]!;
  const targetNewCount = Math.min(
    20,
    Math.max(MIN_CLUBS_PER_LEAGUE, Math.floor(lastCount / 2)),
  );

  let remaining = targetNewCount;
  for (let i = divisionsCount - 1; i >= 0 && remaining > 0; i -= 1) {
    const spare = counts[i]! - MIN_CLUBS_PER_LEAGUE;
    const take = Math.min(remaining, Math.max(0, spare));
    counts[i] = counts[i]! - take;
    remaining -= take;
  }

  const actualNewCount = targetNewCount - remaining;
  if (actualNewCount < MIN_CLUBS_PER_LEAGUE) {
    return null;
  }

  counts.push(actualNewCount);
  return sliceFlatClubsByCounts(flat, counts);
}

/**
 * Regra: CMP-DIV-01 — Remove divisão `removeIndex` enquanto `D - 1 >= D_min`,
 * absorvendo seus clubes em `r - 1` (ou `r + 1` se `r === 0`) com cascata até o teto `32`
 * preservando a ordem da fila `flat`.
 */
export function removeDivisionFromPyramid(
  divisionsClubIds: readonly (readonly string[])[],
  removeIndex: number,
): string[][] | null {
  const flat = divisionsClubIds.flat();
  const totalClubs = flat.length;
  const divisionsCount = divisionsClubIds.length;
  const { minDivisions } = computeDivisionBounds(totalClubs);

  if (
    divisionsCount - 1 < minDivisions ||
    removeIndex < 0 ||
    removeIndex >= divisionsCount
  ) {
    return null;
  }

  const removedCount = divisionsClubIds[removeIndex]!.length;
  const remainingCounts = divisionsClubIds
    .filter((_, idx) => idx !== removeIndex)
    .map((div) => div.length);

  // Prioridade de absorção: r - 1 descendo até 0, depois a antiga r + 1 subindo até o fim
  // (se r === 0, começa pela antiga divisão 1 — agora índice 0 — subindo até o fim)
  const recipientOrder: number[] = [];
  if (removeIndex === 0) {
    for (let i = 0; i < remainingCounts.length; i += 1) {
      recipientOrder.push(i);
    }
  } else {
    for (let i = removeIndex - 1; i >= 0; i -= 1) {
      recipientOrder.push(i);
    }
    for (let i = removeIndex; i < remainingCounts.length; i += 1) {
      recipientOrder.push(i);
    }
  }

  let toDistribute = removedCount;
  for (const idx of recipientOrder) {
    if (toDistribute === 0) break;
    const capacity = MAX_CLUBS_PER_LEAGUE - remainingCounts[idx]!;
    const give = Math.min(toDistribute, Math.max(0, capacity));
    remainingCounts[idx] = remainingCounts[idx]! + give;
    toDistribute -= give;
  }

  if (toDistribute !== 0) {
    return null;
  }

  return sliceFlatClubsByCounts(flat, remainingCounts);
}

/**
 * Regra: CMP-DIV-01 — Ressincroniza a pirâmide quando o conjunto de clubes selecionados muda no Passo 01.
 */
export function syncPyramidWithSelectedClubs(
  divisionsClubIds: readonly (readonly string[])[],
  selectedClubIds: readonly string[],
): string[][] {
  const uniqueSelected = Array.from(new Set(selectedClubIds));
  if (uniqueSelected.length < MIN_CLUBS) {
    return [];
  }
  if (divisionsClubIds.length === 0) {
    return distributeClubsInitialPyramid(uniqueSelected);
  }

  const selectedSet = new Set(uniqueSelected);
  const seen = new Set<string>();
  const nextDivisions: string[][] = divisionsClubIds.map((div) => {
    const kept: string[] = [];
    for (const id of div) {
      if (selectedSet.has(id) && !seen.has(id)) {
        seen.add(id);
        kept.push(id);
      }
    }
    return kept;
  });

  // 1. Adicionar novos clubes ao final da última divisão (transbordando de baixo p/ cima ou criando divisão)
  for (const clubId of uniqueSelected) {
    if (seen.has(clubId)) continue;
    seen.add(clubId);

    let placed = false;
    for (let i = nextDivisions.length - 1; i >= 0; i -= 1) {
      if (nextDivisions[i]!.length < MAX_CLUBS_PER_LEAGUE) {
        nextDivisions[i]!.push(clubId);
        placed = true;
        break;
      }
    }

    if (!placed && nextDivisions.length < MAX_DIVISIONS) {
      // Transbordo: puxa 1 clube da última divisão (se >= 3) + novo clube para já nascer com 2
      const newDiv: string[] = [];
      const lastDiv = nextDivisions[nextDivisions.length - 1]!;
      if (lastDiv.length > MIN_CLUBS_PER_LEAGUE) {
        newDiv.push(lastDiv.pop()!);
      }
      newDiv.push(clubId);
      nextDivisions.push(newDiv);
    }
  }

  // 2. Se total atual não comporta todas as divisões (N' < D * 2), colapsar da última divisão para cima
  while (
    nextDivisions.length > 1 &&
    uniqueSelected.length < nextDivisions.length * MIN_CLUBS_PER_LEAGUE
  ) {
    const removed = nextDivisions.pop()!;
    for (const clubId of removed) {
      for (let i = nextDivisions.length - 1; i >= 0; i -= 1) {
        if (nextDivisions[i]!.length < MAX_CLUBS_PER_LEAGUE) {
          nextDivisions[i]!.push(clubId);
          break;
        }
      }
    }
  }

  // 3. Garantir que nenhuma divisão ficou com < 2 clubes puxando pela regra de fila (última ou adjacente > 2)
  for (let i = 0; i < nextDivisions.length; i += 1) {
    while (nextDivisions[i]!.length < MIN_CLUBS_PER_LEAGUE) {
      let donorIndex = -1;
      for (let j = nextDivisions.length - 1; j >= 0; j -= 1) {
        if (j !== i && nextDivisions[j]!.length > MIN_CLUBS_PER_LEAGUE) {
          donorIndex = j;
          break;
        }
      }
      if (donorIndex === -1) {
        break;
      }
      const counts = nextDivisions.map((div) => div.length);
      counts[i] = counts[i]! + 1;
      counts[donorIndex] = counts[donorIndex]! - 1;
      const resliced = sliceFlatClubsByCounts(nextDivisions.flat(), counts);
      nextDivisions.splice(0, nextDivisions.length, ...resliced);
    }
  }

  // 4. Garantir que nenhuma divisão ficou com > 32 clubes após eventual redução extrema
  const validation = validateDivisionPyramid(nextDivisions, uniqueSelected);
  if (!validation.valid) {
    return distributeClubsInitialPyramid(uniqueSelected);
  }

  return nextDivisions;
}

export type DivisionPyramidViolationCode =
  | "TOTAL_CLUBS_OUT_OF_RANGE"
  | "DIVISIONS_COUNT_OUT_OF_RANGE"
  | "DIVISION_SIZE_OUT_OF_RANGE"
  | "DUPLICATE_CLUB_IN_PYRAMID"
  | "ORPHAN_OR_UNKNOWN_CLUB";

export interface DivisionPyramidValidationResult {
  readonly valid: boolean;
  readonly violations: readonly DivisionPyramidViolationCode[];
}

/**
 * Regra: CMP-DIV-01 — Valida a conservação exata de clubes e os limites da pirâmide.
 */
export function validateDivisionPyramid(
  divisionsClubIds: readonly (readonly string[])[],
  selectedClubIds: readonly string[],
): DivisionPyramidValidationResult {
  const violations = new Set<DivisionPyramidViolationCode>();
  const uniqueSelected = new Set(selectedClubIds);
  const totalSelected = uniqueSelected.size;

  if (totalSelected < MIN_CLUBS || totalSelected > MAX_CLUBS) {
    violations.add("TOTAL_CLUBS_OUT_OF_RANGE");
    return { valid: false, violations: Array.from(violations) };
  }

  const { minDivisions, maxDivisions } = computeDivisionBounds(totalSelected);
  if (
    divisionsClubIds.length < minDivisions ||
    divisionsClubIds.length > maxDivisions
  ) {
    violations.add("DIVISIONS_COUNT_OUT_OF_RANGE");
  }

  const assigned = new Set<string>();
  for (const div of divisionsClubIds) {
    if (
      div.length < MIN_CLUBS_PER_LEAGUE ||
      div.length > MAX_CLUBS_PER_LEAGUE
    ) {
      violations.add("DIVISION_SIZE_OUT_OF_RANGE");
    }
    for (const clubId of div) {
      if (assigned.has(clubId)) {
        violations.add("DUPLICATE_CLUB_IN_PYRAMID");
      }
      if (!uniqueSelected.has(clubId)) {
        violations.add("ORPHAN_OR_UNKNOWN_CLUB");
      }
      assigned.add(clubId);
    }
  }

  if (assigned.size !== totalSelected) {
    violations.add("ORPHAN_OR_UNKNOWN_CLUB");
  }

  return {
    valid: violations.size === 0,
    violations: Array.from(violations),
  };
}

// ============================================================================
// Validadores Puros Compartilhados (PLT-TIM-01, CMP-PTS-01, CMP-QLF-02, FIN-SAL-01)
// ============================================================================

const IANA_TIMEZONE_PATTERN = /^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/;
const STRICT_UTC_ISO_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?Z$/;
const VALID_TIEBREAKER_SET = new Set<string>(TIEBREAKER_IDS);

/**
 * Regra: PLT-TIM-01 — Valida fuso horário IANA real (ex.: "America/Sao_Paulo", "UTC").
 */
export function isValidIanaTimezone(timezone: string): boolean {
  if (typeof timezone !== "string") {
    return false;
  }
  const trimmed = timezone.trim();
  if (
    trimmed.length < 1 ||
    trimmed.length > MAX_TIMEZONE_LENGTH ||
    trimmed !== timezone ||
    !IANA_TIMEZONE_PATTERN.test(trimmed)
  ) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/**
 * Regra: PLT-TIM-01 — Valida data/hora ISO-8601 estritamente em UTC com sufixo `Z`
 * e verifica existência real no calendário (rejeita ex. `2026-02-30T10:00:00Z`).
 */
export function isStrictUtcIsoDateTime(value: string): boolean {
  if (typeof value !== "string") {
    return false;
  }
  const match = STRICT_UTC_ISO_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);
  const hour = Number.parseInt(match[4]!, 10);
  const minute = Number.parseInt(match[5]!, 10);
  const second = match[6] ? Number.parseInt(match[6], 10) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day &&
    parsed.getUTCHours() === hour &&
    parsed.getUTCMinutes() === minute &&
    parsed.getUTCSeconds() === second
  );
}

export interface CupStage1RoundsInput {
  readonly cupFormat: CupFormat;
  readonly initialStageSlots: number;
  readonly groupsCount?: number;
  readonly groupStageMatchFormat?: LeagueMatchFormat;
}

/**
 * Regra: CMP-FMT-01, CMP-CAL-02, T02-01 — Calcula o total de rodadas da 1ª fase de uma copa.
 * Copas `knockout` direto não possuem fase por rodadas (`null`).
 */
export function calculateCupStage1TotalRounds(
  input: CupStage1RoundsInput,
): number | null {
  if (input.cupFormat === "knockout") {
    return null;
  }

  const matchFormat = input.groupStageMatchFormat ?? "round_trip";

  if (input.cupFormat === "groups_knockout") {
    const groupsCount = input.groupsCount ?? 0;
    if (
      !Number.isInteger(groupsCount) ||
      groupsCount < 2 ||
      !Number.isInteger(input.initialStageSlots) ||
      input.initialStageSlots < groupsCount * 2
    ) {
      return null;
    }
    const maxClubsPerGroup = Math.ceil(input.initialStageSlots / groupsCount);
    return calculateLeagueTotalRounds(maxClubsPerGroup, matchFormat);
  }

  if (
    !Number.isInteger(input.initialStageSlots) ||
    input.initialStageSlots < 4
  ) {
    return null;
  }
  return calculateLeagueTotalRounds(input.initialStageSlots, matchFormat);
}

export type PointsScoringViolationReason =
  | "OUT_OF_RANGE"
  | "WIN_MUST_BE_POSITIVE"
  | "INVALID_ORDER";

export type PointsScoringValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: PointsScoringViolationReason };

/**
 * Regra: CMP-PTS-01 — Pontuação de ligas e fases de pontos corridos:
 * inteiros em `0..10`, `pointsWin >= 1` e `pointsWin > pointsDraw >= pointsLoss`.
 */
export function validatePointsScoring(
  pointsWin: number,
  pointsDraw: number,
  pointsLoss: number,
): PointsScoringValidationResult {
  const inRange = (value: number) =>
    Number.isInteger(value) &&
    value >= MIN_POINTS_VALUE &&
    value <= MAX_POINTS_VALUE;

  if (!inRange(pointsWin) || !inRange(pointsDraw) || !inRange(pointsLoss)) {
    return { valid: false, reason: "OUT_OF_RANGE" };
  }
  if (pointsWin < 1) {
    return { valid: false, reason: "WIN_MUST_BE_POSITIVE" };
  }
  if (!(pointsWin > pointsDraw && pointsDraw >= pointsLoss)) {
    return { valid: false, reason: "INVALID_ORDER" };
  }
  return { valid: true };
}

export type TiebreakersViolationReason =
  | "TOO_FEW"
  | "INVALID_ID"
  | "DUPLICATE_ID"
  | "DRAW_MUST_BE_LAST";

export type TiebreakersValidationResult =
  | { readonly valid: true; readonly tiebreakers: readonly TiebreakerId[] }
  | { readonly valid: false; readonly reason: TiebreakersViolationReason };

/**
 * Regra: CMP-PTS-01 — Critérios de desempate canônicos (`goals_for`, sem duplicatas),
 * exigindo ao menos 1 critério esportivo ativo + `"draw"` obrigatoriamente na última posição.
 */
export function validateTiebreakers(
  tiebreakers: readonly string[],
): TiebreakersValidationResult {
  if (!Array.isArray(tiebreakers) || tiebreakers.length < 2) {
    return { valid: false, reason: "TOO_FEW" };
  }

  const seen = new Set<string>();
  for (const id of tiebreakers) {
    if (!VALID_TIEBREAKER_SET.has(id)) {
      return { valid: false, reason: "INVALID_ID" };
    }
    if (seen.has(id)) {
      return { valid: false, reason: "DUPLICATE_ID" };
    }
    seen.add(id);
  }

  if (tiebreakers[tiebreakers.length - 1] !== "draw") {
    return { valid: false, reason: "DRAW_MUST_BE_LAST" };
  }

  return {
    valid: true,
    tiebreakers: tiebreakers as readonly TiebreakerId[],
  };
}

export interface CompetitionDependencyNode {
  readonly id: string;
  /** IDs das competições das quais `id` depende (via `qualificationRules` ou `startTrigger`). */
  readonly dependencies: readonly string[];
}

export interface CompetitionsDagValidationResult {
  readonly valid: boolean;
  readonly cycle: readonly string[] | null;
}

/**
 * Regra: CMP-QLF-02 (A06-02) — Valida que o grafo direcionado de dependências entre competições
 * (`qualificationRules` + `startTrigger` `after_round`/`after_competition`) é acíclico (DAG).
 */
export function validateCompetitionsDag(
  nodes: readonly CompetitionDependencyNode[],
): CompetitionsDagValidationResult {
  const depsById = new Map<string, readonly string[]>();
  for (const node of nodes) {
    depsById.set(node.id, node.dependencies);
  }

  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];

  const dfs = (currentId: string): readonly string[] | null => {
    state.set(currentId, "visiting");
    stack.push(currentId);

    const deps = depsById.get(currentId) ?? [];
    for (const depId of deps) {
      if (depId === currentId) {
        return [currentId, currentId];
      }
      if (!depsById.has(depId)) {
        continue;
      }
      const depState = state.get(depId);
      if (depState === "visiting") {
        const cycleStart = stack.indexOf(depId);
        return [...stack.slice(cycleStart), depId];
      }
      if (!depState) {
        const found = dfs(depId);
        if (found) {
          return found;
        }
      }
    }

    stack.pop();
    state.set(currentId, "visited");
    return null;
  };

  for (const node of nodes) {
    if (!state.has(node.id)) {
      const cycle = dfs(node.id);
      if (cycle) {
        return { valid: false, cycle };
      }
    }
  }

  return { valid: true, cycle: null };
}

export type OverallTiersViolationReason =
  | "EMPTY"
  | "INVALID_BOUNDS"
  | "OVERLAP"
  | "GAP";

export type OverallTiersValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: OverallTiersViolationReason };

/**
 * Regra: FIN-SAL-01, FIN-VAL-01, SQD-OVR-01 (A08-02) — Valida cobertura contínua e disjunta
 * de faixas de Overall sobre `1..99` (zero buracos, zero sobreposição).
 */
export function validateContinuousOverallTiers(
  tiers: ReadonlyArray<{
    readonly minOverall: number;
    readonly maxOverall: number;
  }>,
  minOvr = MIN_OVR,
  maxOvr = MAX_OVR,
): OverallTiersValidationResult {
  if (tiers.length === 0) {
    return { valid: false, reason: "EMPTY" };
  }

  for (const tier of tiers) {
    if (
      !Number.isInteger(tier.minOverall) ||
      !Number.isInteger(tier.maxOverall) ||
      tier.minOverall < minOvr ||
      tier.maxOverall > maxOvr ||
      tier.minOverall > tier.maxOverall
    ) {
      return { valid: false, reason: "INVALID_BOUNDS" };
    }
  }

  const sorted = [...tiers].sort((a, b) =>
    a.minOverall !== b.minOverall
      ? a.minOverall - b.minOverall
      : a.maxOverall - b.maxOverall,
  );

  if (sorted[0]!.minOverall !== minOvr) {
    return { valid: false, reason: "GAP" };
  }

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    if (curr.minOverall <= prev.maxOverall) {
      return { valid: false, reason: "OVERLAP" };
    }
    if (curr.minOverall > prev.maxOverall + 1) {
      return { valid: false, reason: "GAP" };
    }
  }

  if (sorted[sorted.length - 1]!.maxOverall !== maxOvr) {
    return { valid: false, reason: "GAP" };
  }

  return { valid: true };
}
