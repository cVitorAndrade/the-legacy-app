export const DEFAULT_CLUB_DRAW_SEED = 'CLUBS-2026-01';
export const MAX_CLUB_DRAW_SEED_LENGTH = 40;

export interface ClubDrawClubInput {
  id: string;
  name: string;
  abbreviation: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  managerId: string | null;
}

export interface ClubDrawParticipantInput {
  memberId: string;
  memberName: string;
  memberUsername: string;
  checkedIn: boolean;
}

export interface ClubDrawPairRecord {
  order: number;
  memberId: string;
  memberName: string;
  memberUsername: string;
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  potLabel: string;
}

export interface ClubDrawComputationResult {
  seed: string;
  fingerprint: string;
  respectDivisions: boolean;
  pairs: ClubDrawPairRecord[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  isCompleteForParticipants: boolean;
}

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function fnv1a32(input: string, initialSeed = 0x811c9dc5): number {
  let hash = initialSeed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function createMulberry32(seed: string): () => number {
  const normalized = seed.trim() || DEFAULT_CLUB_DRAW_SEED;
  let state = fnv1a32(normalized);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function deriveNextClubDrawSeed(
  currentSeed: string,
  rerollIndex: number,
): string {
  const normalized = currentSeed.trim() || DEFAULT_CLUB_DRAW_SEED;
  const sequentialMatch = /^(.*-)(\d{2,})$/.exec(normalized);
  if (sequentialMatch?.[1] && sequentialMatch[2]) {
    const prefix = sequentialMatch[1];
    const width = sequentialMatch[2].length;
    const currentNum = Number.parseInt(sequentialMatch[2], 10);
    if (Number.isFinite(currentNum)) {
      return `${prefix}${String(currentNum + 1).padStart(width, '0')}`;
    }
  }

  const hash = fnv1a32(`${normalized}#club-draw#${rerollIndex}`);
  const code = hash.toString(36).toUpperCase().slice(0, 4).padStart(4, '0');
  return `CLB-${code}-${String(rerollIndex).padStart(2, '0')}`;
}

export function computeClubDrawFingerprint(payload: {
  seed: string;
  respectDivisions: boolean;
  pairs: readonly Pick<ClubDrawPairRecord, 'memberId' | 'clubId'>[];
}): string {
  const serialized = JSON.stringify({
    seed: payload.seed,
    respectDivisions: payload.respectDivisions,
    pairs: payload.pairs.map((pair) => [pair.memberId, pair.clubId]),
  });
  const high = fnv1a32(serialized, 0x811c9dc5)
    .toString(16)
    .toUpperCase()
    .padStart(8, '0');
  const low = fnv1a32(`${serialized}|club-draw-v1`, 0x9e3779b9)
    .toString(16)
    .toUpperCase()
    .padStart(8, '0');
  return `${high.slice(0, 4)}-${high.slice(4, 8)}-${low.slice(0, 4)}`;
}

/**
 * Regra: FED-MEM-05 — Motor puro determinístico de sorteio de clubes.
 * Espelha exatamente o algoritmo do preview da UI para garantir o mesmo fingerprint e pares.
 */
export function runDeterministicClubDraw(params: {
  clubs: readonly ClubDrawClubInput[];
  participants: readonly ClubDrawParticipantInput[];
  seed: string;
  respectDivisions: boolean;
}): ClubDrawComputationResult {
  const { clubs, participants, respectDivisions } = params;
  const normalizedSeed = params.seed.trim() || DEFAULT_CLUB_DRAW_SEED;
  const rng = createMulberry32(normalizedSeed);

  const vacantClubsMap = new Map<string, ClubDrawClubInput>();
  for (const club of clubs) {
    if (club.managerId !== null) continue;
    if (!vacantClubsMap.has(club.id)) {
      vacantClubsMap.set(club.id, club);
    }
  }
  const canonicalVacantClubs = Array.from(vacantClubsMap.values()).sort(
    (a, b) => compareCodepoint(a.id, b.id),
  );

  const checkedInMap = new Map<string, ClubDrawParticipantInput>();
  for (const participant of participants) {
    if (!participant.checkedIn) continue;
    if (!checkedInMap.has(participant.memberId)) {
      checkedInMap.set(participant.memberId, participant);
    }
  }
  const canonicalParticipants = Array.from(checkedInMap.values()).sort((a, b) =>
    compareCodepoint(a.memberId, b.memberId),
  );

  const shuffledParticipants = shuffleDeterministic(canonicalParticipants, rng);

  let orderedClubsWithPot: Array<{
    club: ClubDrawClubInput;
    potLabel: string;
  }> = [];

  if (respectDivisions) {
    const byDivisionLevel = new Map<number, ClubDrawClubInput[]>();
    for (const club of canonicalVacantClubs) {
      const bucket = byDivisionLevel.get(club.divisionLevel) ?? [];
      bucket.push(club);
      byDivisionLevel.set(club.divisionLevel, bucket);
    }

    const sortedLevels = Array.from(byDivisionLevel.keys()).sort(
      (a, b) => a - b,
    );

    for (const level of sortedLevels) {
      const levelClubs = byDivisionLevel.get(level) ?? [];
      const shuffledPot = shuffleDeterministic(levelClubs, rng);
      const potDivisionName =
        levelClubs[0]?.divisionName ?? `${level}ª Divisão`;
      for (const club of shuffledPot) {
        orderedClubsWithPot.push({
          club,
          potLabel: `Pote ${level} • ${potDivisionName}`,
        });
      }
    }
  } else {
    orderedClubsWithPot = shuffleDeterministic(canonicalVacantClubs, rng).map(
      (club) => ({
        club,
        potLabel: 'Pote Único',
      }),
    );
  }

  const pairCount = Math.min(
    shuffledParticipants.length,
    orderedClubsWithPot.length,
  );
  const pairs: ClubDrawPairRecord[] = [];

  for (let index = 0; index < pairCount; index += 1) {
    const participant = shuffledParticipants[index];
    const { club, potLabel } = orderedClubsWithPot[index];
    pairs.push({
      order: index + 1,
      memberId: participant.memberId,
      memberName: participant.memberName,
      memberUsername: participant.memberUsername,
      clubId: club.id,
      clubName: club.name,
      clubAbbreviation: club.abbreviation,
      divisionId: club.divisionId,
      divisionName: club.divisionName,
      divisionLevel: club.divisionLevel,
      potLabel,
    });
  }

  const unassignedClubIds = orderedClubsWithPot
    .slice(pairCount)
    .map((entry) => entry.club.id);
  const unassignedMemberIds = shuffledParticipants
    .slice(pairCount)
    .map((participant) => participant.memberId);

  const fingerprint = computeClubDrawFingerprint({
    seed: normalizedSeed,
    respectDivisions,
    pairs,
  });

  return {
    seed: normalizedSeed,
    fingerprint,
    respectDivisions,
    pairs,
    unassignedClubIds,
    unassignedMemberIds,
    isCompleteForParticipants: unassignedMemberIds.length === 0,
  };
}
