import {
  DEFAULT_FEDERATION_TIMEZONE,
  MAX_CLUBS,
  MIN_CLUBS,
  type CupSeedingMode,
  type KnockoutLegsFormat,
  type KnockoutRoundType,
  type KnockoutTieSlot,
  type LeagueMatchFormat,
  type RoundDateModel,
  type Weekday,
} from '@repo/contracts';
import { createHash } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { CompetitionRound } from '../entities/competition-round.entity';
import { KnockoutRound, KnockoutTie } from '../entities/knockout.entities';
import { StageGroup } from '../entities/stage-standing.entity';

const WEEKDAY_INDEX_BY_CODE: Readonly<Record<Weekday, number>> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const WEEKDAY_CODE_BY_SHORT_EN: Readonly<Record<string, Weekday>> = {
  Sun: 'sun',
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Regra: PLT-TIM-01, CMP-FMT-01 — Gera hash SHA-256 hex determinístico para sorteios
 * auditáveis e desempates reproduzíveis (sem Math.random).
 */
export function deterministicSha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Embaralhamento Fisher-Yates 100% determinístico guiado por SHA-256(seed + counter).
 */
export function deterministicShuffle<T>(
  items: readonly T[],
  seed: string,
): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const digest = createHash('sha256')
      .update(`${seed}:shuffle:${i}`, 'utf8')
      .digest();
    const randInt = digest.readUInt32BE(0);
    const j = randInt % (i + 1);
    const tmp = result[i];
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

export interface ScheduledMatchFixture {
  readonly roundNumber: number;
  readonly homeClubId: string;
  readonly awayClubId: string;
}

export interface RoundRobinScheduleInput {
  readonly clubIds: readonly string[];
  readonly matchFormat: LeagueMatchFormat;
  readonly alternateHomeAway?: boolean;
}

export interface RoundRobinScheduleResult {
  readonly totalRounds: number;
  readonly matches: ScheduledMatchFixture[];
}

/**
 * Regra: CMP-CAL-01, CMP-FMT-01, T02-03 — Gerador Berger oficial de pontos corridos:
 * - Suporta qualquer N em `2..140` (par ou ímpar);
 * - Quando N é ímpar, adiciona 1 folga (`null`), produzindo exatamente `N` rodadas por turno
 *   (ou `2N` em `round_trip`) com `floor(N/2)` partidas por rodada — alinhado a `calculateLeagueTotalRounds`;
 * - `alternateHomeAway = true` equilibra mandos por turno e inverte no returno.
 */
export function generateRoundRobinSchedule(
  input: RoundRobinScheduleInput,
): RoundRobinScheduleResult {
  const uniqueClubs = Array.from(
    new Set(input.clubIds.map((id) => id.trim()).filter((id) => id.length > 0)),
  );
  if (uniqueClubs.length < MIN_CLUBS || uniqueClubs.length > MAX_CLUBS) {
    throw new DomainError(
      `Geração de tabela exige entre ${MIN_CLUBS} e ${MAX_CLUBS} clubes distintos (recebido: ${uniqueClubs.length}).`,
      { code: 'INVALID_FIXTURE_GENERATION' },
    );
  }

  const alternateHomeAway = input.alternateHomeAway ?? true;
  const participants: Array<string | null> = [...uniqueClubs];
  if (participants.length % 2 === 1) {
    participants.push(null);
  }

  const totalSlots = participants.length;
  const singleTurnRounds = totalSlots - 1;
  const half = totalSlots / 2;
  const rotating = participants.slice(1);
  const fixedPivot = participants[0]!;

  const firstLegMatches: ScheduledMatchFixture[] = [];

  for (let roundIdx = 0; roundIdx < singleTurnRounds; roundIdx += 1) {
    const roundNumber = roundIdx + 1;
    const roundOrder: Array<string | null> = [fixedPivot, ...rotating];

    for (let slot = 0; slot < half; slot += 1) {
      const clubA = roundOrder[slot]!;
      const clubB = roundOrder[totalSlots - 1 - slot]!;
      if (clubA === null || clubB === null) {
        continue;
      }

      let homeClubId = clubA;
      let awayClubId = clubB;

      if (alternateHomeAway) {
        if (slot === 0) {
          // Pivô alterna mando a cada rodada (rodada ímpar em casa, par fora)
          if (roundIdx % 2 === 1) {
            homeClubId = clubB;
            awayClubId = clubA;
          }
        } else if (slot % 2 === 1) {
          // Metade dos confrontos internos alterna direção para equilibrar casa/fora
          homeClubId = clubB;
          awayClubId = clubA;
        }
      }

      firstLegMatches.push({
        roundNumber,
        homeClubId,
        awayClubId,
      });
    }

    // Rotação horária de Berger (último elemento passa para a primeira posição móvel)
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  if (input.matchFormat === 'single') {
    return {
      totalRounds: singleTurnRounds,
      matches: firstLegMatches,
    };
  }

  const secondLegMatches: ScheduledMatchFixture[] = firstLegMatches.map(
    (match) => ({
      roundNumber: match.roundNumber + singleTurnRounds,
      homeClubId: match.awayClubId,
      awayClubId: match.homeClubId,
    }),
  );

  return {
    totalRounds: singleTurnRounds * 2,
    matches: [...firstLegMatches, ...secondLegMatches],
  };
}

export function getGroupLetterLabel(orderOneBased: number): string {
  let n = orderOneBased;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

export interface GroupDistributionInput {
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly orderedClubIds: readonly string[];
  readonly groupsCount: number;
  readonly seedingMode: CupSeedingMode;
  readonly seed: string;
  readonly now: Date;
  readonly generateId: () => string;
}

export interface GroupDistributionEntry {
  readonly group: StageGroup;
  readonly clubIds: string[];
}

/**
 * Regra: CMP-FMT-01, CMP-STG-01 — Distribui clubes da fase inicial de `groups_knockout`
 * em `groupsCount` grupos (`Grupo A..Z`):
 * - `random`: embaralhamento determinístico via SHA-256;
 * - `seeded_ranking` / `fixed_bracket`: distribuição em serpentina por potes de seed.
 */
export function distributeClubsIntoGroups(
  input: GroupDistributionInput,
): GroupDistributionEntry[] {
  const uniqueClubs = Array.from(
    new Set(
      input.orderedClubIds.map((id) => id.trim()).filter((id) => id.length > 0),
    ),
  );
  if (
    !Number.isInteger(input.groupsCount) ||
    input.groupsCount < 2 ||
    uniqueClubs.length < input.groupsCount * 2
  ) {
    throw new DomainError(
      'Configuração inválida para distribuição em grupos: mínimo de 2 grupos e 2 clubes por grupo.',
      { code: 'INVALID_FIXTURE_GENERATION' },
    );
  }

  const orderedPool =
    input.seedingMode === 'random'
      ? deterministicShuffle(uniqueClubs, input.seed)
      : [...uniqueClubs];

  const buckets: string[][] = Array.from(
    { length: input.groupsCount },
    () => [],
  );

  if (input.seedingMode === 'random') {
    orderedPool.forEach((clubId, index) => {
      buckets[index % input.groupsCount].push(clubId);
    });
  } else {
    // Distribuição em serpentina (potes balanceados): 0..G-1, G-1..0, 0..G-1...
    orderedPool.forEach((clubId, index) => {
      const potIndex = Math.floor(index / input.groupsCount);
      const offset = index % input.groupsCount;
      const targetGroupIndex =
        potIndex % 2 === 0 ? offset : input.groupsCount - 1 - offset;
      buckets[targetGroupIndex].push(clubId);
    });
  }

  return buckets.map((clubIds, idx) => {
    const order = idx + 1;
    const shortName = getGroupLetterLabel(order);
    const group = new StageGroup(
      {
        federationId: input.federationId,
        seasonId: input.seasonId,
        competitionId: input.competitionId,
        stageId: input.stageId,
        name: `Grupo ${shortName}`,
        shortName,
        order,
        createdAt: input.now,
        updatedAt: input.now,
      },
      input.generateId(),
    );
    return { group, clubIds };
  });
}

export function nextPowerOfTwo(n: number): number {
  let value = 2;
  while (value < n) {
    value *= 2;
  }
  return value;
}

/**
 * Regra: CMP-FMT-01 — Gera o pareamento canônico de árvore binária para potência de 2:
 * - 2  -> [1, 2]
 * - 4  -> [1, 4, 2, 3]
 * - 8  -> [1, 8, 4, 5, 2, 7, 3, 6]
 * - 16 -> [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]
 * Garante que cabeças #1 e #2 só se encontrem na Final e que byes sempre premiem os melhores seeds.
 */
export function buildStandardSeedBracketOrder(bracketSize: number): number[] {
  let seeds = [1, 2];
  let currentSize = 2;
  while (currentSize < bracketSize) {
    currentSize *= 2;
    const next: number[] = [];
    for (const seed of seeds) {
      next.push(seed, currentSize + 1 - seed);
    }
    seeds = next;
  }
  return seeds;
}

export function getKnockoutRoundMeta(
  tiesInRound: number,
  isPreliminaryWithByes: boolean,
): {
  readonly roundType: KnockoutRoundType;
  readonly name: string;
  readonly shortName: string;
  readonly codePrefix: string;
} {
  if (tiesInRound === 1) {
    return {
      roundType: 'final',
      name: 'Final',
      shortName: 'FIN',
      codePrefix: 'FIN',
    };
  }
  if (isPreliminaryWithByes) {
    return {
      roundType: 'preliminary',
      name: 'Fase Preliminar',
      shortName: 'PREL',
      codePrefix: 'PREL',
    };
  }
  if (tiesInRound === 2) {
    return {
      roundType: 'regular',
      name: 'Semifinais',
      shortName: 'SF',
      codePrefix: 'SF',
    };
  }
  if (tiesInRound === 4) {
    return {
      roundType: 'regular',
      name: 'Quartas de Final',
      shortName: 'QF',
      codePrefix: 'QF',
    };
  }
  if (tiesInRound === 8) {
    return {
      roundType: 'regular',
      name: 'Oitavas de Final',
      shortName: 'OF',
      codePrefix: 'OF',
    };
  }
  if (tiesInRound === 16) {
    return {
      roundType: 'regular',
      name: '16-avos de Final',
      shortName: 'R32',
      codePrefix: 'R32',
    };
  }
  if (tiesInRound === 32) {
    return {
      roundType: 'regular',
      name: '32-avos de Final',
      shortName: 'R64',
      codePrefix: 'R64',
    };
  }
  if (tiesInRound === 64) {
    return {
      roundType: 'regular',
      name: '64-avos de Final',
      shortName: 'R128',
      codePrefix: 'R128',
    };
  }
  return {
    roundType: 'regular',
    name: `${tiesInRound}-avos de Final`,
    shortName: `R${tiesInRound * 2}`,
    codePrefix: `R${tiesInRound * 2}`,
  };
}

export interface SeededKnockoutClubInput {
  readonly clubId: string;
  readonly seedRank: number;
  readonly seedLabel?: string;
  /** Opcional (Stage 1 GROUP_STAGE): índice 1-based do grupo de origem para cruzamento em `fixed_bracket`. */
  readonly groupOrder?: number | null;
  /** Opcional (Stage 1 GROUP_STAGE): posição 1-based no grupo de origem. */
  readonly rankInGroup?: number | null;
}

export interface GeneratedKnockoutMatchBlueprint {
  readonly id: string;
  readonly knockoutTieId: string;
  readonly competitionRoundId: string;
  readonly roundNumber: number;
  readonly legNumber: 1 | 2;
  readonly homeClubId: string;
  readonly awayClubId: string;
}

export interface GenerateKnockoutBracketInput {
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly clubs: readonly SeededKnockoutClubInput[];
  readonly legsFormat: KnockoutLegsFormat;
  readonly finalLegsFormat: KnockoutLegsFormat;
  readonly thirdPlaceMatch: boolean;
  readonly seedingMode: CupSeedingMode;
  readonly seed: string;
  readonly scheduleConfig: JsonObject;
  readonly timezone: string;
  readonly postRoundGraceHours: number;
  readonly startedAt: Date | null;
  readonly now: Date;
  readonly generateId: () => string;
}

export interface GenerateKnockoutBracketResult {
  readonly rounds: KnockoutRound[];
  readonly ties: KnockoutTie[];
  readonly competitionRounds: CompetitionRound[];
  readonly matches: GeneratedKnockoutMatchBlueprint[];
  /** Ordem efetiva de seeds atribuída à chave (inclui shuffle quando `seedingMode === 'random'`). */
  readonly orderedClubs: readonly SeededKnockoutClubInput[];
}

interface MutableTieNode {
  readonly id: string;
  readonly roundId: string;
  readonly roundIndex: number;
  readonly legsFormat: KnockoutLegsFormat;
  readonly tieCode: string;
  readonly slotOrder: number;
  homeClubId: string | null;
  awayClubId: string | null;
  homeSeedLabel: string;
  awaySeedLabel: string;
  isBye: boolean;
  status: 'tbd' | 'scheduled' | 'finished';
  winnerClubId: string | null;
  decidedBy: 'bye' | null;
  nextTieId: string | null;
  nextTieSlot: KnockoutTieSlot | null;
  loserNextTieId: string | null;
  loserNextTieSlot: KnockoutTieSlot | null;
}

/**
 * Regra: CMP-FMT-01, CMP-STG-02, CMP-CAL-02, A17-03 — Gera árvore eliminatória completa
 * para qualquer `2..140` clubes:
 * - Suporta Supercopa de 2 clubes (apenas Final, sem 3º lugar);
 * - Suporta quantidades fora de potência de 2 (Fase Preliminar + `isBye = true` avançando automaticamente os melhores seeds);
 * - Suporta `thirdPlaceMatch` quando `N >= 4` (ligando `loserNextTieId` das Semifinais);
 * - Em confrontos de 2 jogos (`two_legs`), o melhor seed (`homeClubId` do tie) decide a Volta em casa (`leg 1: away x home`, `leg 2: home x away`).
 */
export function generateKnockoutBracket(
  input: GenerateKnockoutBracketInput,
): GenerateKnockoutBracketResult {
  const uniqueByClubId = new Map<string, SeededKnockoutClubInput>();
  for (const entry of input.clubs) {
    const clubId = entry.clubId.trim();
    if (clubId && !uniqueByClubId.has(clubId)) {
      uniqueByClubId.set(clubId, { ...entry, clubId });
    }
  }

  const clubsCount = uniqueByClubId.size;
  if (clubsCount < MIN_CLUBS || clubsCount > MAX_CLUBS) {
    throw new DomainError(
      `A chave eliminatória exige entre ${MIN_CLUBS} e ${MAX_CLUBS} clubes distintos (recebido: ${clubsCount}).`,
      { code: 'INVALID_FIXTURE_GENERATION' },
    );
  }

  const sortedBySeed = Array.from(uniqueBySeedOrOrder(uniqueByClubId.values()));
  const orderedClubs: SeededKnockoutClubInput[] =
    input.seedingMode === 'random'
      ? deterministicShuffle(sortedBySeed, input.seed).map((item, idx) => ({
          clubId: item.clubId,
          seedRank: idx + 1,
          seedLabel: item.seedLabel ?? `Seed #${idx + 1}`,
          groupOrder: item.groupOrder ?? null,
          rankInGroup: item.rankInGroup ?? null,
        }))
      : sortedBySeed.map((item, idx) => ({
          clubId: item.clubId,
          seedRank: idx + 1,
          seedLabel: item.seedLabel ?? `Seed #${idx + 1}`,
          groupOrder: item.groupOrder ?? null,
          rankInGroup: item.rankInGroup ?? null,
        }));

  const bracketSize = nextPowerOfTwo(clubsCount);
  const byesCount = bracketSize - clubsCount;
  const totalMainLevels = Math.round(Math.log2(bracketSize));
  const includeThirdPlace = clubsCount >= 4 && input.thirdPlaceMatch;

  // 1. Cria KnockoutRounds (levels 0..totalMainLevels-1 + third_place antes da Final se habilitado)
  const mainRounds: Array<{
    round: KnockoutRound;
    codePrefix: string;
    tiesCount: number;
    legsFormat: KnockoutLegsFormat;
  }> = [];

  for (let level = 0; level < totalMainLevels; level += 1) {
    const tiesInRound = bracketSize / Math.pow(2, level + 1);
    const isFinal = tiesInRound === 1;
    const isPreliminary = level === 0 && byesCount > 0;
    const meta = getKnockoutRoundMeta(tiesInRound, isPreliminary);
    const legsFormat = isFinal ? input.finalLegsFormat : input.legsFormat;
    const roundOrder =
      includeThirdPlace && isFinal ? totalMainLevels + 1 : level + 1;

    const round = new KnockoutRound(
      {
        federationId: input.federationId,
        seasonId: input.seasonId,
        competitionId: input.competitionId,
        stageId: input.stageId,
        name: meta.name,
        shortName: meta.shortName,
        roundOrder,
        roundType: meta.roundType,
        legsFormat,
        isThirdPlace: false,
        createdAt: input.now,
        updatedAt: input.now,
      },
      input.generateId(),
    );

    mainRounds.push({
      round,
      codePrefix: meta.codePrefix,
      tiesCount: tiesInRound,
      legsFormat,
    });
  }

  let thirdPlaceRound: KnockoutRound | null = null;
  if (includeThirdPlace) {
    thirdPlaceRound = new KnockoutRound(
      {
        federationId: input.federationId,
        seasonId: input.seasonId,
        competitionId: input.competitionId,
        stageId: input.stageId,
        name: 'Disputa de 3º Lugar',
        shortName: '3º',
        roundOrder: totalMainLevels,
        roundType: 'third_place',
        legsFormat: 'single_leg',
        isThirdPlace: true,
        createdAt: input.now,
        updatedAt: input.now,
      },
      input.generateId(),
    );
  }

  // 2. Cria nós de ties em cada rodada
  const tiesByLevel: MutableTieNode[][] = [];
  for (let level = 0; level < totalMainLevels; level += 1) {
    const info = mainRounds[level];
    const levelNodes: MutableTieNode[] = [];
    for (let slotIdx = 0; slotIdx < info.tiesCount; slotIdx += 1) {
      const slotOrder = slotIdx + 1;
      levelNodes.push({
        id: input.generateId(),
        roundId: info.round.id,
        roundIndex: level,
        legsFormat: info.legsFormat,
        tieCode: `${info.codePrefix}-${slotOrder}`,
        slotOrder,
        homeClubId: null,
        awayClubId: null,
        homeSeedLabel: 'A definir',
        awaySeedLabel: 'A definir',
        isBye: false,
        status: 'tbd',
        winnerClubId: null,
        decidedBy: null,
        nextTieId: null,
        nextTieSlot: null,
        loserNextTieId: null,
        loserNextTieSlot: null,
      });
    }
    tiesByLevel.push(levelNodes);
  }

  let thirdPlaceTie: MutableTieNode | null = null;
  if (thirdPlaceRound) {
    thirdPlaceTie = {
      id: input.generateId(),
      roundId: thirdPlaceRound.id,
      roundIndex: totalMainLevels,
      legsFormat: 'single_leg',
      tieCode: '3P-1',
      slotOrder: 1,
      homeClubId: null,
      awayClubId: null,
      homeSeedLabel: 'Perdedor SF-1',
      awaySeedLabel: 'Perdedor SF-2',
      isBye: false,
      status: 'tbd',
      winnerClubId: null,
      decidedBy: null,
      nextTieId: null,
      nextTieSlot: null,
      loserNextTieId: null,
      loserNextTieSlot: null,
    };
  }

  // 3. Conecta nextTieId / nextTieSlot e loserNextTieId (semifinais -> 3º lugar)
  for (let level = 0; level < totalMainLevels - 1; level += 1) {
    const currentTies = tiesByLevel[level];
    const nextTies = tiesByLevel[level + 1];
    const isSemifinalLevel = currentTies.length === 2 && nextTies.length === 1;

    currentTies.forEach((tie, idx) => {
      const targetTie = nextTies[Math.floor(idx / 2)];
      const targetSlot: KnockoutTieSlot = idx % 2 === 0 ? 'home' : 'away';
      tie.nextTieId = targetTie.id;
      tie.nextTieSlot = targetSlot;

      if (targetSlot === 'home') {
        targetTie.homeSeedLabel = `Vencedor ${tie.tieCode}`;
      } else {
        targetTie.awaySeedLabel = `Vencedor ${tie.tieCode}`;
      }

      if (isSemifinalLevel && thirdPlaceTie) {
        tie.loserNextTieId = thirdPlaceTie.id;
        tie.loserNextTieSlot = targetSlot;
        if (targetSlot === 'home') {
          thirdPlaceTie.homeSeedLabel = `Perdedor ${tie.tieCode}`;
        } else {
          thirdPlaceTie.awaySeedLabel = `Perdedor ${tie.tieCode}`;
        }
      }
    });
  }

  // 4. Popula a 1ª rodada usando buildStandardSeedBracketOrder (e cruzamento de grupos em fixed_bracket)
  const seedOrder = buildStandardSeedBracketOrder(bracketSize);
  const firstLevelTies = tiesByLevel[0];
  const tieById = new Map<string, MutableTieNode>();
  for (const levelNodes of tiesByLevel) {
    for (const node of levelNodes) {
      tieById.set(node.id, node);
    }
  }
  if (thirdPlaceTie) {
    tieById.set(thirdPlaceTie.id, thirdPlaceTie);
  }

  // Constrói pares iniciais [home, away] para a 1ª rodada
  const firstRoundPairs: Array<{
    home: SeededKnockoutClubInput | null;
    away: SeededKnockoutClubInput | null;
  }> = [];

  const allFromGroups =
    input.seedingMode === 'fixed_bracket' &&
    byesCount === 0 &&
    orderedClubs.every(
      (c) =>
        typeof c.groupOrder === 'number' &&
        c.groupOrder >= 1 &&
        typeof c.rankInGroup === 'number' &&
        c.rankInGroup >= 1,
    );

  if (allFromGroups) {
    // Regra: CMP-FMT-01 — fixed_bracket após fase de grupos: cruzamento entre grupos adjacentes
    // (ex.: 1ºA x 2ºB na chave superior, 1ºB x 2ºA na chave inferior) sem confronto intra-grupo na R1.
    const groupsMap = new Map<number, SeededKnockoutClubInput[]>();
    for (const club of orderedClubs) {
      const g = club.groupOrder!;
      const list = groupsMap.get(g) ?? [];
      list.push(club);
      groupsMap.set(g, list);
    }
    const groupOrders = Array.from(groupsMap.keys()).sort((a, b) => a - b);
    const uniformGroupSize =
      groupOrders.length >= 2 &&
      groupOrders.length % 2 === 0 &&
      groupOrders.every(
        (g) =>
          (groupsMap.get(g)?.length ?? 0) ===
          groupsMap.get(groupOrders[0])!.length,
      );

    if (uniformGroupSize) {
      for (const g of groupOrders) {
        groupsMap
          .get(g)!
          .sort((a, b) => (a.rankInGroup ?? 99) - (b.rankInGroup ?? 99));
      }
      const perGroup = groupsMap.get(groupOrders[0])!.length;
      const topHalf: Array<{
        home: SeededKnockoutClubInput;
        away: SeededKnockoutClubInput;
      }> = [];
      const bottomHalf: Array<{
        home: SeededKnockoutClubInput;
        away: SeededKnockoutClubInput;
      }> = [];
      for (let gi = 0; gi < groupOrders.length; gi += 2) {
        const gA = groupsMap.get(groupOrders[gi])!;
        const gB = groupsMap.get(groupOrders[gi + 1])!;
        for (let r = 0; r < perGroup; r += 1) {
          const opp = perGroup - 1 - r;
          if (r % 2 === 0) {
            topHalf.push({ home: gA[r], away: gB[opp] });
            bottomHalf.push({ home: gB[r], away: gA[opp] });
          } else {
            topHalf.push({ home: gB[r], away: gA[opp] });
            bottomHalf.push({ home: gA[r], away: gB[opp] });
          }
        }
      }
      // Mantém exatamente firstLevelTies.length pares (cada clube aparece 1x quando perGroup é par;
      // quando perGroup é ímpar ou geral, garante 1 aparição de cada clube).
      const usedClubIds = new Set<string>();
      for (const pair of [...topHalf, ...bottomHalf]) {
        if (
          !usedClubIds.has(pair.home.clubId) &&
          !usedClubIds.has(pair.away.clubId)
        ) {
          usedClubIds.add(pair.home.clubId);
          usedClubIds.add(pair.away.clubId);
          firstRoundPairs.push(pair);
        }
      }
    }
  }

  if (firstRoundPairs.length !== firstLevelTies.length) {
    firstRoundPairs.length = 0;
    for (let idx = 0; idx < firstLevelTies.length; idx += 1) {
      const seedA = seedOrder[idx * 2];
      const seedB = seedOrder[idx * 2 + 1];
      firstRoundPairs.push({
        home: seedA <= clubsCount ? orderedClubs[seedA - 1] : null,
        away: seedB <= clubsCount ? orderedClubs[seedB - 1] : null,
      });
    }

    // Se fixed_bracket ainda gerou confronto intra-grupo na R1, troca o visitante com o primeiro par compatível
    if (input.seedingMode === 'fixed_bracket') {
      for (let i = 0; i < firstRoundPairs.length; i += 1) {
        const pair = firstRoundPairs[i];
        if (
          pair.home?.groupOrder != null &&
          pair.away?.groupOrder != null &&
          pair.home.groupOrder === pair.away.groupOrder
        ) {
          for (let j = 0; j < firstRoundPairs.length; j += 1) {
            if (i === j) continue;
            const other = firstRoundPairs[j];
            if (
              other.home &&
              other.away &&
              other.away.groupOrder !== pair.home.groupOrder &&
              pair.away.groupOrder !== other.home.groupOrder
            ) {
              const tmp = pair.away;
              pair.away = other.away;
              other.away = tmp;
              break;
            }
          }
        }
      }
    }
  }

  for (let idx = 0; idx < firstLevelTies.length; idx += 1) {
    const tie = firstLevelTies[idx];
    const clubA = firstRoundPairs[idx].home;
    const clubB = firstRoundPairs[idx].away;

    tie.homeClubId = clubA?.clubId ?? null;
    tie.awayClubId = clubB?.clubId ?? null;
    tie.homeSeedLabel = clubA
      ? (clubA.seedLabel ?? `Seed #${clubA.seedRank}`)
      : 'BYE';
    tie.awaySeedLabel = clubB
      ? (clubB.seedLabel ?? `Seed #${clubB.seedRank}`)
      : 'BYE';

    if (clubA && clubB) {
      tie.status = 'scheduled';
    } else if (clubA || clubB) {
      // Regra: CMP-FMT-01 — avanço automático por BYE para cabeças de chave
      const winner = clubA ?? clubB!;
      tie.isBye = true;
      tie.status = 'finished';
      tie.winnerClubId = winner.clubId;
      tie.decidedBy = 'bye';

      if (tie.nextTieId && tie.nextTieSlot) {
        const nextTie = tieById.get(tie.nextTieId)!;
        if (tie.nextTieSlot === 'home') {
          nextTie.homeClubId = winner.clubId;
          nextTie.homeSeedLabel =
            winner.seedLabel ?? `Seed #${winner.seedRank} (Bye)`;
        } else {
          nextTie.awayClubId = winner.clubId;
          nextTie.awaySeedLabel =
            winner.seedLabel ?? `Seed #${winner.seedRank} (Bye)`;
        }
      }
    }
  }

  // Marca como 'scheduled' eventuais ties da 2ª rodada que receberam 2 vencedores de BYE
  for (let level = 1; level < totalMainLevels; level += 1) {
    for (const tie of tiesByLevel[level]) {
      if (tie.homeClubId !== null && tie.awayClubId !== null) {
        tie.status = 'scheduled';
      }
    }
  }

  // 5. Gera CompetitionRounds (ciclos temporais da fase eliminatória) e Matches dos ties 'scheduled'
  const orderedKnockoutRounds: KnockoutRound[] = [
    ...mainRounds.slice(0, totalMainLevels - 1).map((r) => r.round),
    ...(thirdPlaceRound ? [thirdPlaceRound] : []),
    mainRounds[totalMainLevels - 1].round,
  ];

  // Ciclos de calendário correspondem às fases principais (3º lugar compartilha o ciclo da Final/penúltimo ciclo ou tem ciclo próprio?
  // Para alinhar a calculateCupTotalCycles, contamos cada fase principal como 1 ciclo (single_leg) ou 2 ciclos (two_legs);
  // 3º lugar compartilha o 1º ciclo da Final quando houver 3º lugar.)
  const cycleDescriptors: Array<{
    roundNumber: number;
    label: string;
    knockoutRoundId: string;
    legNumber: 1 | 2;
  }> = [];

  let cycleCounter = 0;
  for (const info of mainRounds) {
    if (info.legsFormat === 'two_legs') {
      cycleCounter += 1;
      cycleDescriptors.push({
        roundNumber: cycleCounter,
        label: `${info.round.name} — Ida`,
        knockoutRoundId: info.round.id,
        legNumber: 1,
      });
      cycleCounter += 1;
      cycleDescriptors.push({
        roundNumber: cycleCounter,
        label: `${info.round.name} — Volta`,
        knockoutRoundId: info.round.id,
        legNumber: 2,
      });
    } else {
      cycleCounter += 1;
      cycleDescriptors.push({
        roundNumber: cycleCounter,
        label: info.round.name,
        knockoutRoundId: info.round.id,
        legNumber: 1,
      });
    }
  }

  const timelines = computeStageRoundTimelines({
    totalRounds: cycleDescriptors.length,
    scheduleConfig: input.scheduleConfig,
    timezone: input.timezone,
    postRoundGraceHours: input.postRoundGraceHours,
    startedAt: input.startedAt,
  });

  const competitionRounds: CompetitionRound[] = cycleDescriptors.map(
    (desc, idx) => {
      const timeline = timelines[idx];
      return new CompetitionRound(
        {
          federationId: input.federationId,
          seasonId: input.seasonId,
          competitionId: input.competitionId,
          stageId: input.stageId,
          roundNumber: desc.roundNumber,
          label: desc.label,
          opensAt: timeline.opensAt,
          closesAt: timeline.closesAt,
          graceEndsAt: timeline.graceEndsAt,
          status: timeline.status,
          createdAt: input.now,
          updatedAt: input.now,
        },
        input.generateId(),
      );
    },
  );

  const compRoundByKey = new Map<string, CompetitionRound>();
  cycleDescriptors.forEach((desc, idx) => {
    compRoundByKey.set(
      `${desc.knockoutRoundId}:${desc.legNumber}`,
      competitionRounds[idx],
    );
  });

  const matches: GeneratedKnockoutMatchBlueprint[] = [];
  const allTieNodes: MutableTieNode[] = [
    ...tiesByLevel.flat(),
    ...(thirdPlaceTie ? [thirdPlaceTie] : []),
  ];

  for (const node of allTieNodes) {
    if (
      node.isBye ||
      node.status !== 'scheduled' ||
      node.homeClubId === null ||
      node.awayClubId === null
    ) {
      continue;
    }

    const roundForLeg1 = compRoundByKey.get(`${node.roundId}:1`);
    if (!roundForLeg1) continue;

    if (node.legsFormat === 'single_leg') {
      matches.push({
        id: input.generateId(),
        knockoutTieId: node.id,
        competitionRoundId: roundForLeg1.id,
        roundNumber: roundForLeg1.roundNumber,
        legNumber: 1,
        homeClubId: node.homeClubId,
        awayClubId: node.awayClubId,
      });
    } else {
      // Regra: CMP-FMT-01 — em ida e volta, melhor seed (homeClubId) decide a Volta em casa
      const roundForLeg2 =
        compRoundByKey.get(`${node.roundId}:2`) ?? roundForLeg1;
      matches.push({
        id: input.generateId(),
        knockoutTieId: node.id,
        competitionRoundId: roundForLeg1.id,
        roundNumber: roundForLeg1.roundNumber,
        legNumber: 1,
        homeClubId: node.awayClubId,
        awayClubId: node.homeClubId,
      });
      matches.push({
        id: input.generateId(),
        knockoutTieId: node.id,
        competitionRoundId: roundForLeg2.id,
        roundNumber: roundForLeg2.roundNumber,
        legNumber: 2,
        homeClubId: node.homeClubId,
        awayClubId: node.awayClubId,
      });
    }
  }

  const ties: KnockoutTie[] = allTieNodes.map(
    (node) =>
      new KnockoutTie(
        {
          federationId: input.federationId,
          seasonId: input.seasonId,
          competitionId: input.competitionId,
          stageId: input.stageId,
          roundId: node.roundId,
          tieCode: node.tieCode,
          slotOrder: node.slotOrder,
          status: node.status,
          isBye: node.isBye,
          homeClubId: node.homeClubId,
          awayClubId: node.awayClubId,
          homeSeedLabel: node.homeSeedLabel,
          awaySeedLabel: node.awaySeedLabel,
          nextTieId: node.nextTieId,
          nextTieSlot: node.nextTieSlot,
          loserNextTieId: node.loserNextTieId,
          loserNextTieSlot: node.loserNextTieSlot,
          winnerClubId: node.winnerClubId,
          decidedBy: node.decidedBy,
          createdAt: input.now,
          updatedAt: input.now,
        },
        node.id,
      ),
  );

  return {
    rounds: orderedKnockoutRounds,
    ties,
    competitionRounds,
    matches,
    orderedClubs,
  };
}

function uniqueBySeedOrOrder(
  entries: Iterable<SeededKnockoutClubInput>,
): SeededKnockoutClubInput[] {
  return [...entries].sort((a, b) => a.seedRank - b.seedRank);
}

export interface ComputedRoundTimeline {
  readonly roundNumber: number;
  readonly status: 'pending' | 'open';
  readonly opensAt: Date | null;
  readonly closesAt: Date | null;
  readonly graceEndsAt: Date | null;
}

export interface ComputeStageRoundTimelinesInput {
  readonly totalRounds: number;
  readonly scheduleConfig: JsonObject;
  readonly timezone?: string;
  readonly postRoundGraceHours?: number;
  /** Quando `null`, todas as rodadas nascem `pending` sem datas preenchidas. */
  readonly startedAt: Date | null;
}

function getWeekdayInTimezone(date: Date, timezone: string): Weekday {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
  });
  const short = formatter.format(date);
  return WEEKDAY_CODE_BY_SHORT_EN[short] ?? 'mon';
}

function getTimezoneOffsetMs(date: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  const year = Number(map.get('year') ?? '1970');
  const month = Number(map.get('month') ?? '1');
  const day = Number(map.get('day') ?? '1');
  const rawHour = Number(map.get('hour') ?? '0');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.get('minute') ?? '0');
  const second = Number(map.get('second') ?? '0');
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  // Diferença entre relógio local projetado em UTC e o epoch real (arredondado ao segundo)
  const truncatedEpoch = Math.floor(date.getTime() / 1_000) * 1_000;
  return asUtc - truncatedEpoch;
}

function addLocalDaysPreservingWallTime(
  baseDate: Date,
  days: number,
  timezone: string,
): Date {
  const baseOffset = getTimezoneOffsetMs(baseDate, timezone);
  const roughCandidate = new Date(baseDate.getTime() + days * DAY_MS);
  const candidateOffset = getTimezoneOffsetMs(roughCandidate, timezone);
  if (candidateOffset === baseOffset) {
    return roughCandidate;
  }
  return new Date(roughCandidate.getTime() + (baseOffset - candidateOffset));
}

function findNextRecurrentDateUtc(
  afterDate: Date,
  allowedWeekdays: ReadonlySet<number>,
  timezone: string,
): Date {
  for (let stepDays = 1; stepDays <= 14; stepDays += 1) {
    const candidate = addLocalDaysPreservingWallTime(
      afterDate,
      stepDays,
      timezone,
    );
    const weekday = getWeekdayInTimezone(candidate, timezone);
    if (allowedWeekdays.has(WEEKDAY_INDEX_BY_CODE[weekday])) {
      return candidate;
    }
  }
  return addLocalDaysPreservingWallTime(afterDate, 7, timezone);
}

/**
 * Regra: CMP-CAL-02, MAT-PRZ-01, PLT-TIM-01 — Calcula a linha do tempo UTC de todas
 * as rodadas de uma stage:
 * - Se `startedAt === null` (grade pré-gerada antes do início): todas nascem `pending`;
 * - `none` (ritmo livre) e `manual`: Rodada 1 nasce `open` com `opensAt = startedAt` e `closesAt = null` / `graceEndsAt = null`;
 * - `fixed`: cada rodada tem janela corrida de `roundDurationDays` (1..30) + `postRoundGraceHours`;
 * - `recurrent`: calcula janelas nos dias da semana configurados no `Federation.timezone` (somente se `totalRounds >= 2`).
 */
export function computeStageRoundTimelines(
  input: ComputeStageRoundTimelinesInput,
): ComputedRoundTimeline[] {
  const totalRounds = Math.max(0, Math.trunc(input.totalRounds));
  if (totalRounds === 0) {
    return [];
  }

  if (input.startedAt === null) {
    return Array.from({ length: totalRounds }, (_, idx) => ({
      roundNumber: idx + 1,
      status: 'pending' as const,
      opensAt: null,
      closesAt: null,
      graceEndsAt: null,
    }));
  }

  const rawModel = input.scheduleConfig['roundDateModel'];
  const model: RoundDateModel =
    rawModel === 'fixed' ||
    rawModel === 'recurrent' ||
    rawModel === 'manual' ||
    rawModel === 'none'
      ? rawModel
      : 'none';

  const graceHours =
    typeof input.postRoundGraceHours === 'number' &&
    Number.isInteger(input.postRoundGraceHours) &&
    input.postRoundGraceHours >= 0
      ? input.postRoundGraceHours
      : 6;

  if (model === 'none' || model === 'manual') {
    return Array.from({ length: totalRounds }, (_, idx) => ({
      roundNumber: idx + 1,
      status: idx === 0 ? ('open' as const) : ('pending' as const),
      opensAt: idx === 0 ? input.startedAt : null,
      closesAt: null,
      graceEndsAt: null,
    }));
  }

  if (model === 'fixed' || (model === 'recurrent' && totalRounds === 1)) {
    const rawDays = input.scheduleConfig['roundDurationDays'];
    const durationDays =
      typeof rawDays === 'number' && Number.isInteger(rawDays) && rawDays >= 1
        ? rawDays
        : 7;
    const durationMs = durationDays * DAY_MS;

    return Array.from({ length: totalRounds }, (_, idx) => {
      const opensAt = new Date(input.startedAt!.getTime() + idx * durationMs);
      const closesAt = new Date(opensAt.getTime() + durationMs);
      const graceEndsAt = new Date(closesAt.getTime() + graceHours * HOUR_MS);
      return {
        roundNumber: idx + 1,
        status: idx === 0 ? ('open' as const) : ('pending' as const),
        opensAt,
        closesAt,
        graceEndsAt,
      };
    });
  }

  // model === 'recurrent' && totalRounds >= 2
  const timezone = input.timezone?.trim() || DEFAULT_FEDERATION_TIMEZONE;
  const rawDays = Array.isArray(input.scheduleConfig['roundOpeningWeekdays'])
    ? (input.scheduleConfig['roundOpeningWeekdays'] as unknown[])
    : [];
  const allowedIndices = new Set<number>();
  for (const item of rawDays) {
    if (typeof item === 'string' && item in WEEKDAY_INDEX_BY_CODE) {
      allowedIndices.add(WEEKDAY_INDEX_BY_CODE[item as Weekday]);
    }
  }
  if (allowedIndices.size === 0) {
    allowedIndices.add(WEEKDAY_INDEX_BY_CODE.mon);
  }

  const timelines: ComputedRoundTimeline[] = [];
  let cursorOpen = input.startedAt;
  for (let idx = 0; idx < totalRounds; idx += 1) {
    const opensAt = cursorOpen;
    const closesAt = findNextRecurrentDateUtc(
      opensAt,
      allowedIndices,
      timezone,
    );
    const graceEndsAt = new Date(closesAt.getTime() + graceHours * HOUR_MS);
    timelines.push({
      roundNumber: idx + 1,
      status: idx === 0 ? 'open' : 'pending',
      opensAt,
      closesAt,
      graceEndsAt,
    });
    cursorOpen = closesAt;
  }

  return timelines;
}
