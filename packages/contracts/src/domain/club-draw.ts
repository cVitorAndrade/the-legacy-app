/**
 * Motor puro determinístico e verificador pós-lock do Sorteio de Clubes (`club_draw`).
 * Fonte única de verdade compartilhada entre API e Web (ADR 0008, A13-03, A13-10).
 * Regras: FED-MEM-05, FED-INV-01.
 */
import type { ClubDrawMode } from "../enums";

export const CLUB_DRAW_SESSION_STATUSES = [
  "lobby",
  "locked",
  "cancelled",
] as const;
export type ClubDrawSessionStatus = (typeof CLUB_DRAW_SESSION_STATUSES)[number];

export const DEFAULT_CLUB_DRAW_SEED = "CLUBS-2026-01";
/** Limite máximo de tag/seed informada pelo organizador (DTO / UI). */
export const MAX_CLUB_DRAW_SEED_LENGTH = 40;
/** Limite máximo da seed efetiva persistida (suporta SHA-256 hex de 64 caracteres). */
export const MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH = 64;
export const MIN_CLUB_DRAW_SERVER_NONCE_LENGTH = 16;
export const MAX_CLUB_DRAW_SERVER_NONCE_LENGTH = 128;
export const CLUB_DRAW_FINGERPRINT_PATTERN = /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/;

export interface ClubDrawClubInput {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly divisionId: string;
  readonly divisionName: string;
  readonly divisionLevel: number;
  readonly managerId: string | null;
  /** Regra: FED-INV-01 — clubes com convite `club_locked` ativo ficam fora do pote. */
  readonly isReservedByInvite?: boolean;
}

export interface ClubDrawParticipantInput {
  readonly memberId: string;
  readonly memberName: string;
  readonly memberUsername: string;
  readonly checkedIn: boolean;
  /** Regra: FED-MEM-05 — pote explícito no modo `division_pots` (`null`/`undefined` = "Sem pote"). */
  readonly potDivisionId?: string | null;
}

export interface ClubDrawPairRecord {
  readonly order: number;
  readonly memberId: string;
  readonly memberName: string;
  readonly memberUsername: string;
  readonly clubId: string;
  readonly clubName: string;
  readonly clubAbbreviation: string;
  readonly divisionId: string;
  readonly divisionName: string;
  readonly divisionLevel: number;
  readonly potLabel: string;
}

export interface ClubDrawComputationResult {
  readonly seed: string;
  readonly fingerprint: string;
  readonly drawMode: ClubDrawMode;
  readonly respectDivisions: boolean;
  readonly pairs: ClubDrawPairRecord[];
  readonly unassignedClubIds: string[];
  readonly unassignedMemberIds: string[];
  readonly isCompleteForParticipants: boolean;
}

export type ClubDrawPotViolationCode =
  | "POT_DIVISION_NOT_FOUND"
  | "POT_OVERFLOW";

export interface ClubDrawPotViolation {
  readonly code: ClubDrawPotViolationCode;
  readonly divisionId: string;
  readonly divisionName: string | null;
  readonly assignedParticipantsCount: number;
  readonly vacantClubsCount: number;
}

export interface ClubDrawDivisionPotSummary {
  readonly divisionId: string;
  readonly divisionName: string;
  readonly divisionLevel: number;
  readonly vacantClubsCount: number;
  readonly assignedParticipantsCount: number;
  readonly remainingClubsCount: number;
}

export interface ClubDrawPotValidationResult {
  readonly valid: boolean;
  readonly violations: readonly ClubDrawPotViolation[];
  readonly potSummaries: readonly ClubDrawDivisionPotSummary[];
  readonly unassignedPotParticipantsCount: number;
}

export interface VerifyClubDrawFingerprintInput {
  readonly seed: string;
  readonly fingerprint: string;
  readonly drawMode?: ClubDrawMode;
  readonly respectDivisions?: boolean;
  readonly pairs: readonly Pick<ClubDrawPairRecord, "memberId" | "clubId">[];
  readonly serverNonce?: string | null;
  readonly adminTag?: string | null;
}

export type ClubDrawFingerprintVerificationReason =
  | "OK"
  | "EMPTY_SEED"
  | "EMPTY_FINGERPRINT"
  | "EMPTY_PAIRS"
  | "INVALID_SERVER_NONCE"
  | "INVALID_ADMIN_TAG"
  | "SEED_MISMATCH"
  | "FINGERPRINT_MISMATCH";

export interface VerifyClubDrawFingerprintResult {
  readonly valid: boolean;
  readonly expectedFingerprint: string | null;
  readonly fingerprintMatches: boolean;
  readonly seedVerified: boolean | null;
  readonly expectedSeed: string | null;
  readonly reason: ClubDrawFingerprintVerificationReason;
}

// ============================================================================
// Utilitários Puros (Codepoint, FNV-1a, Mulberry32 e SHA-256 FIPS 180-4)
// ============================================================================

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
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

const SHA256_K: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function encodeUtf8Bytes(input: string): Uint8Array {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(input);
  }
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    let codePoint = input.charCodeAt(i);
    if (
      codePoint >= 0xd800 &&
      codePoint <= 0xdbff &&
      i + 1 < input.length
    ) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

function rotr32(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

/**
 * SHA-256 puro (FIPS 180-4) síncrono e isomórfico (Node.js e navegador).
 * Usado na derivação e verificação auditável da seed do sorteio pós-lock.
 */
export function sha256Hex(input: string): string {
  const bytes = encodeUtf8Bytes(input);
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000) >>> 0;
  const bitLenLo = (bytes.length * 8) >>> 0;

  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLenHi, false);
  view.setUint32(paddedLength - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        rotr32(w[i - 15]!, 7) ^ rotr32(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 =
        rotr32(w[i - 2]!, 17) ^ rotr32(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, "0"))
    .join("");
}

// ============================================================================
// Seed, Validação de Potes, Motor Determinístico & Verificação Pós-Lock
// ============================================================================

/**
 * Regra: FED-MEM-05 (A13-02) — Deriva a seed efetiva do sorteio combinando
 * uma tag opcional do organizador com o `serverNonce` criptográfico gerado no lock.
 */
export function deriveClubDrawEffectiveSeed(params: {
  readonly serverNonce: string;
  readonly adminTag?: string | null;
}): string {
  const normalizedNonce = params.serverNonce.trim();
  if (
    normalizedNonce.length < MIN_CLUB_DRAW_SERVER_NONCE_LENGTH ||
    normalizedNonce.length > MAX_CLUB_DRAW_SERVER_NONCE_LENGTH
  ) {
    throw new RangeError(
      `serverNonce deve ter entre ${MIN_CLUB_DRAW_SERVER_NONCE_LENGTH} e ${MAX_CLUB_DRAW_SERVER_NONCE_LENGTH} caracteres.`,
    );
  }

  const normalizedTag = params.adminTag?.trim() ?? "";
  if (normalizedTag.length > MAX_CLUB_DRAW_SEED_LENGTH) {
    throw new RangeError(
      `adminTag não pode exceder ${MAX_CLUB_DRAW_SEED_LENGTH} caracteres.`,
    );
  }

  return sha256Hex(
    `club-draw-v2|${normalizedTag.length}:${normalizedTag}|${normalizedNonce.length}:${normalizedNonce}`,
  );
}

/**
 * Regra: FED-MEM-05 (A13-08) — Gera próxima seed respeitando sempre o limite de 40 caracteres.
 */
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
      const candidate = `${prefix}${String(currentNum + 1).padStart(width, "0")}`;
      if (candidate.length <= MAX_CLUB_DRAW_SEED_LENGTH) {
        return candidate;
      }
    }
  }

  const safeIndex =
    Number.isInteger(rerollIndex) && rerollIndex >= 0 ? rerollIndex % 100 : 1;
  const hash = fnv1a32(`${normalized}#club-draw#${safeIndex}`);
  const code = hash.toString(36).toUpperCase().slice(0, 4).padStart(4, "0");
  return `CLB-${code}-${String(safeIndex).padStart(2, "0")}`;
}

function resolveEffectiveDrawMode(params: {
  readonly drawMode?: ClubDrawMode;
  readonly respectDivisions?: boolean;
}): ClubDrawMode {
  if (
    params.drawMode === "random_all" ||
    params.drawMode === "top_down_divisions" ||
    params.drawMode === "division_pots"
  ) {
    return params.drawMode;
  }
  return params.respectDivisions === false ? "random_all" : "top_down_divisions";
}

function extractCanonicalEligibleClubs(
  clubs: readonly ClubDrawClubInput[],
): ClubDrawClubInput[] {
  const map = new Map<string, ClubDrawClubInput>();
  for (const club of clubs) {
    if (club.managerId !== null || club.isReservedByInvite === true) continue;
    if (!map.has(club.id)) {
      map.set(club.id, club);
    }
  }
  return Array.from(map.values()).sort((a, b) => compareCodepoint(a.id, b.id));
}

function extractCanonicalParticipants(
  participants: readonly ClubDrawParticipantInput[],
): ClubDrawParticipantInput[] {
  const map = new Map<string, ClubDrawParticipantInput>();
  for (const participant of participants) {
    if (!participant.checkedIn) continue;
    if (!map.has(participant.memberId)) {
      map.set(participant.memberId, participant);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    compareCodepoint(a.memberId, b.memberId),
  );
}

interface DivisionClubBucket {
  readonly divisionId: string;
  readonly divisionName: string;
  readonly divisionLevel: number;
  readonly clubs: ClubDrawClubInput[];
}

function groupClubsByDivisionCanonical(
  clubs: readonly ClubDrawClubInput[],
): DivisionClubBucket[] {
  const byDivisionId = new Map<
    string,
    {
      divisionId: string;
      divisionName: string;
      divisionLevel: number;
      clubs: ClubDrawClubInput[];
    }
  >();

  for (const club of clubs) {
    const existing = byDivisionId.get(club.divisionId);
    if (existing) {
      existing.clubs.push(club);
    } else {
      byDivisionId.set(club.divisionId, {
        divisionId: club.divisionId,
        divisionName: club.divisionName,
        divisionLevel: club.divisionLevel,
        clubs: [club],
      });
    }
  }

  return Array.from(byDivisionId.values()).sort((a, b) => {
    if (a.divisionLevel !== b.divisionLevel) {
      return a.divisionLevel - b.divisionLevel;
    }
    return compareCodepoint(a.divisionId, b.divisionId);
  });
}

/**
 * Regra: FED-MEM-05, FED-INV-01 (A13-03) — Valida a composição de potes parciais
 * no modo `division_pots`, garantindo `tecnicosNoPote <= clubesVagosElegiveisDaDivisao`
 * por `divisionId` (sem fundir ligas no mesmo `divisionLevel`).
 */
export function validateClubDrawPots(params: {
  readonly clubs: readonly ClubDrawClubInput[];
  readonly participants: readonly ClubDrawParticipantInput[];
  readonly drawMode: ClubDrawMode;
}): ClubDrawPotValidationResult {
  const eligibleClubs = extractCanonicalEligibleClubs(params.clubs);
  const checkedInParticipants = extractCanonicalParticipants(
    params.participants,
  );
  const divisionBuckets = groupClubsByDivisionCanonical(eligibleClubs);

  const knownDivisionMeta = new Map<
    string,
    { divisionName: string; divisionLevel: number }
  >();
  for (const club of params.clubs) {
    if (!knownDivisionMeta.has(club.divisionId)) {
      knownDivisionMeta.set(club.divisionId, {
        divisionName: club.divisionName,
        divisionLevel: club.divisionLevel,
      });
    }
  }

  const assignedCountByDivisionId = new Map<string, number>();
  let unassignedPotParticipantsCount = 0;

  for (const participant of checkedInParticipants) {
    const potId = participant.potDivisionId?.trim() || null;
    if (params.drawMode !== "division_pots" || potId === null) {
      unassignedPotParticipantsCount += 1;
      continue;
    }
    assignedCountByDivisionId.set(
      potId,
      (assignedCountByDivisionId.get(potId) ?? 0) + 1,
    );
  }

  const vacantCountByDivisionId = new Map(
    divisionBuckets.map((bucket) => [bucket.divisionId, bucket.clubs.length]),
  );

  // Inclui todas as divisões conhecidas (inclusive com 0 vagas livres) ordenadas canonicamente
  const sortedKnownDivisions = Array.from(knownDivisionMeta.entries()).sort(
    ([idA, metaA], [idB, metaB]) => {
      if (metaA.divisionLevel !== metaB.divisionLevel) {
        return metaA.divisionLevel - metaB.divisionLevel;
      }
      return compareCodepoint(idA, idB);
    },
  );

  const potSummaries: ClubDrawDivisionPotSummary[] = sortedKnownDivisions.map(
    ([divisionId, meta]) => {
      const vacantClubsCount = vacantCountByDivisionId.get(divisionId) ?? 0;
      const assigned = assignedCountByDivisionId.get(divisionId) ?? 0;
      return {
        divisionId,
        divisionName: meta.divisionName,
        divisionLevel: meta.divisionLevel,
        vacantClubsCount,
        assignedParticipantsCount: assigned,
        remainingClubsCount: Math.max(0, vacantClubsCount - assigned),
      };
    },
  );

  if (params.drawMode !== "division_pots") {
    return {
      valid: true,
      violations: [],
      potSummaries,
      unassignedPotParticipantsCount,
    };
  }

  const violations: ClubDrawPotViolation[] = [];
  const sortedPotIds = Array.from(assignedCountByDivisionId.keys()).sort(
    compareCodepoint,
  );

  for (const potId of sortedPotIds) {
    const assignedCount = assignedCountByDivisionId.get(potId) ?? 0;
    const vacantCount = vacantCountByDivisionId.get(potId) ?? 0;
    const meta = knownDivisionMeta.get(potId);

    if (!meta) {
      violations.push({
        code: "POT_DIVISION_NOT_FOUND",
        divisionId: potId,
        divisionName: null,
        assignedParticipantsCount: assignedCount,
        vacantClubsCount: 0,
      });
      continue;
    }

    if (assignedCount > vacantCount) {
      violations.push({
        code: "POT_OVERFLOW",
        divisionId: potId,
        divisionName: meta.divisionName,
        assignedParticipantsCount: assignedCount,
        vacantClubsCount: vacantCount,
      });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
    potSummaries,
    unassignedPotParticipantsCount,
  };
}

/**
 * Regra: FED-MEM-05 (A13-10) — Calcula o fingerprint determinístico (`XXXX-XXXX-XXXX`)
 * de um sorteio de clubes. Mantém compatibilidade estrita com sessões v1 (`random_all` e
 * `top_down_divisions`) e discrimina `division_pots` no payload serializado.
 */
export function computeClubDrawFingerprint(payload: {
  readonly seed: string;
  readonly respectDivisions?: boolean;
  readonly drawMode?: ClubDrawMode;
  readonly pairs: readonly Pick<ClubDrawPairRecord, "memberId" | "clubId">[];
}): string {
  const effectiveDrawMode = resolveEffectiveDrawMode(payload);
  const respectDivisions = effectiveDrawMode !== "random_all";

  const serializedPayload =
    effectiveDrawMode === "division_pots"
      ? {
          seed: payload.seed,
          drawMode: effectiveDrawMode,
          respectDivisions,
          pairs: payload.pairs.map((pair) => [pair.memberId, pair.clubId]),
        }
      : {
          seed: payload.seed,
          respectDivisions,
          pairs: payload.pairs.map((pair) => [pair.memberId, pair.clubId]),
        };

  const serialized = JSON.stringify(serializedPayload);
  const high = fnv1a32(serialized, 0x811c9dc5)
    .toString(16)
    .toUpperCase()
    .padStart(8, "0");
  const low = fnv1a32(`${serialized}|club-draw-v1`, 0x9e3779b9)
    .toString(16)
    .toUpperCase()
    .padStart(8, "0");
  return `${high.slice(0, 4)}-${high.slice(4, 8)}-${low.slice(0, 4)}`;
}

/**
 * Regra: FED-MEM-05 (A13-10) — Verificador puro pós-lock compartilhado entre API e Web.
 * Valida integridade do `fingerprint` (e opcionalmente a derivação SHA-256 da `seed` a partir
 * de `serverNonce` + `adminTag`), sem executar nenhum dry-run pré-lock no cliente.
 */
export function verifyClubDrawFingerprint(
  input: VerifyClubDrawFingerprintInput,
): VerifyClubDrawFingerprintResult {
  const normalizedSeed = input.seed.trim();
  if (!normalizedSeed) {
    return {
      valid: false,
      expectedFingerprint: null,
      fingerprintMatches: false,
      seedVerified: null,
      expectedSeed: null,
      reason: "EMPTY_SEED",
    };
  }

  const normalizedFingerprint = input.fingerprint.trim().toUpperCase();
  if (!normalizedFingerprint) {
    return {
      valid: false,
      expectedFingerprint: null,
      fingerprintMatches: false,
      seedVerified: null,
      expectedSeed: null,
      reason: "EMPTY_FINGERPRINT",
    };
  }

  if (input.pairs.length === 0) {
    return {
      valid: false,
      expectedFingerprint: null,
      fingerprintMatches: false,
      seedVerified: null,
      expectedSeed: null,
      reason: "EMPTY_PAIRS",
    };
  }

  let seedVerified: boolean | null = null;
  let expectedSeed: string | null = null;

  if (input.serverNonce !== undefined && input.serverNonce !== null) {
    const trimmedNonce = input.serverNonce.trim();
    if (
      trimmedNonce.length < MIN_CLUB_DRAW_SERVER_NONCE_LENGTH ||
      trimmedNonce.length > MAX_CLUB_DRAW_SERVER_NONCE_LENGTH
    ) {
      return {
        valid: false,
        expectedFingerprint: null,
        fingerprintMatches: false,
        seedVerified: false,
        expectedSeed: null,
        reason: "INVALID_SERVER_NONCE",
      };
    }

    const trimmedTag = input.adminTag?.trim() ?? "";
    if (trimmedTag.length > MAX_CLUB_DRAW_SEED_LENGTH) {
      return {
        valid: false,
        expectedFingerprint: null,
        fingerprintMatches: false,
        seedVerified: false,
        expectedSeed: null,
        reason: "INVALID_ADMIN_TAG",
      };
    }

    expectedSeed = deriveClubDrawEffectiveSeed({
      serverNonce: trimmedNonce,
      adminTag: trimmedTag,
    });
    seedVerified = expectedSeed === normalizedSeed;
  }

  const expectedFingerprint = computeClubDrawFingerprint({
    seed: normalizedSeed,
    drawMode: input.drawMode,
    respectDivisions: input.respectDivisions,
    pairs: input.pairs,
  });
  const fingerprintMatches = expectedFingerprint === normalizedFingerprint;

  if (seedVerified === false) {
    return {
      valid: false,
      expectedFingerprint,
      fingerprintMatches,
      seedVerified,
      expectedSeed,
      reason: "SEED_MISMATCH",
    };
  }

  if (!fingerprintMatches) {
    return {
      valid: false,
      expectedFingerprint,
      fingerprintMatches: false,
      seedVerified,
      expectedSeed,
      reason: "FINGERPRINT_MISMATCH",
    };
  }

  return {
    valid: true,
    expectedFingerprint,
    fingerprintMatches: true,
    seedVerified,
    expectedSeed,
    reason: "OK",
  };
}

/**
 * Regra: FED-MEM-05, FED-INV-01 (A13-03, A13-10) — Motor puro determinístico de sorteio de clubes.
 * Totalmente determinístico e invariante à ordem dos arrays de entrada.
 * Suporta os 3 modos oficiais: `random_all`, `top_down_divisions` e `division_pots`.
 */
export function runDeterministicClubDraw(params: {
  readonly clubs: readonly ClubDrawClubInput[];
  readonly participants: readonly ClubDrawParticipantInput[];
  readonly seed: string;
  readonly drawMode?: ClubDrawMode;
  readonly respectDivisions?: boolean;
}): ClubDrawComputationResult {
  const effectiveDrawMode = resolveEffectiveDrawMode(params);
  const respectDivisions = effectiveDrawMode !== "random_all";
  const normalizedSeed = params.seed.trim() || DEFAULT_CLUB_DRAW_SEED;
  const rng = createMulberry32(normalizedSeed);

  const canonicalVacantClubs = extractCanonicalEligibleClubs(params.clubs);
  const canonicalParticipants = extractCanonicalParticipants(
    params.participants,
  );

  if (effectiveDrawMode === "division_pots") {
    const potValidation = validateClubDrawPots({
      clubs: params.clubs,
      participants: params.participants,
      drawMode: "division_pots",
    });
    if (!potValidation.valid) {
      throw new RangeError(
        `Configuração de potes inválida para o sorteio: ${potValidation.violations.map((v) => `${v.code}:${v.divisionId}`).join(", ")}.`,
      );
    }

    const divisionBuckets = groupClubsByDivisionCanonical(canonicalVacantClubs);
    const participantsByPot = new Map<string, ClubDrawParticipantInput[]>();
    const noPotParticipants: ClubDrawParticipantInput[] = [];

    for (const participant of canonicalParticipants) {
      const potId = participant.potDivisionId?.trim() || null;
      if (potId === null) {
        noPotParticipants.push(participant);
      } else {
        const list = participantsByPot.get(potId) ?? [];
        list.push(participant);
        participantsByPot.set(potId, list);
      }
    }

    const pairs: ClubDrawPairRecord[] = [];
    const remainingClubsTopDown: Array<{
      club: ClubDrawClubInput;
      potLabel: string;
    }> = [];

    for (const bucket of divisionBuckets) {
      const shuffledDivisionClubs = shuffleDeterministic(bucket.clubs, rng);
      const potMembers = participantsByPot.get(bucket.divisionId) ?? [];
      const shuffledPotMembers = shuffleDeterministic(potMembers, rng);
      const potLabel = `Pote ${bucket.divisionLevel} • ${bucket.divisionName}`;

      for (let i = 0; i < shuffledPotMembers.length; i += 1) {
        const participant = shuffledPotMembers[i]!;
        const club = shuffledDivisionClubs[i]!;
        pairs.push({
          order: pairs.length + 1,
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

      for (
        let i = shuffledPotMembers.length;
        i < shuffledDivisionClubs.length;
        i += 1
      ) {
        const club = shuffledDivisionClubs[i]!;
        remainingClubsTopDown.push({
          club,
          potLabel: `Sem pote • ${bucket.divisionName}`,
        });
      }
    }

    const shuffledNoPot = shuffleDeterministic(noPotParticipants, rng);
    const noPotPairCount = Math.min(
      shuffledNoPot.length,
      remainingClubsTopDown.length,
    );

    for (let i = 0; i < noPotPairCount; i += 1) {
      const participant = shuffledNoPot[i]!;
      const { club, potLabel } = remainingClubsTopDown[i]!;
      pairs.push({
        order: pairs.length + 1,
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

    const unassignedClubIds = remainingClubsTopDown
      .slice(noPotPairCount)
      .map((entry) => entry.club.id);
    const unassignedMemberIds = shuffledNoPot
      .slice(noPotPairCount)
      .map((participant) => participant.memberId);

    const fingerprint = computeClubDrawFingerprint({
      seed: normalizedSeed,
      drawMode: "division_pots",
      respectDivisions: true,
      pairs,
    });

    return {
      seed: normalizedSeed,
      fingerprint,
      drawMode: "division_pots",
      respectDivisions: true,
      pairs,
      unassignedClubIds,
      unassignedMemberIds,
      isCompleteForParticipants: unassignedMemberIds.length === 0,
    };
  }

  // Modos `random_all` e `top_down_divisions`
  const shuffledParticipants = shuffleDeterministic(canonicalParticipants, rng);

  let orderedClubsWithPot: Array<{
    club: ClubDrawClubInput;
    potLabel: string;
  }> = [];

  if (effectiveDrawMode === "top_down_divisions") {
    const divisionBuckets = groupClubsByDivisionCanonical(canonicalVacantClubs);
    for (const bucket of divisionBuckets) {
      const shuffledPot = shuffleDeterministic(bucket.clubs, rng);
      for (const club of shuffledPot) {
        orderedClubsWithPot.push({
          club,
          potLabel: `Pote ${bucket.divisionLevel} • ${bucket.divisionName}`,
        });
      }
    }
  } else {
    orderedClubsWithPot = shuffleDeterministic(canonicalVacantClubs, rng).map(
      (club) => ({
        club,
        potLabel: "Pote Único",
      }),
    );
  }

  const pairCount = Math.min(
    shuffledParticipants.length,
    orderedClubsWithPot.length,
  );
  const pairs: ClubDrawPairRecord[] = [];

  for (let index = 0; index < pairCount; index += 1) {
    const participant = shuffledParticipants[index]!;
    const { club, potLabel } = orderedClubsWithPot[index]!;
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
    drawMode: effectiveDrawMode,
    respectDivisions,
    pairs,
  });

  return {
    seed: normalizedSeed,
    fingerprint,
    drawMode: effectiveDrawMode,
    respectDivisions,
    pairs,
    unassignedClubIds,
    unassignedMemberIds,
    isCompleteForParticipants: unassignedMemberIds.length === 0,
  };
}
