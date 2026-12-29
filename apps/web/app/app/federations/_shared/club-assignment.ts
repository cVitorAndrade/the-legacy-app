import {
  normalizeClubAssignmentPolicy as normalizeClubAssignmentPolicyContract,
  type ClubDrawMode,
} from "@repo/contracts";

export type { ClubDrawMode };

export type ClubAssignmentMode = "self_pick" | "admin_assign" | "club_draw";

export interface ClubAssignmentPolicy {
  mode: ClubAssignmentMode;
  drawMode?: ClubDrawMode;
  allowPreferenceList: boolean;
  hidePreDrawnRoster: boolean;
  respectDivisionsOnDraw: boolean;
  allowWaitlistWhenFull: boolean;
  allowSpectatorOrAdminWithoutClub: boolean;
}

export const CLUB_DRAW_MODE_LABELS: Record<ClubDrawMode, string> = {
  random_all: "Aleatório Geral",
  top_down_divisions: "Aleatório Geral (Divisões de Cima p/ Baixo)",
  division_pots: "Potes por Divisão no Lobby",
};

export const CLUB_DRAW_MODE_SHORT_LABELS: Record<ClubDrawMode, string> = {
  random_all: "Aleatório Geral",
  top_down_divisions: "Série A → Base",
  division_pots: "Potes por Divisão",
};

export const CLUB_DRAW_MODE_DESCRIPTIONS: Record<ClubDrawMode, string> = {
  random_all:
    "Sorteia todos os técnicos confirmados entre os clubes disponíveis da divisão única usando seed auditável.",
  top_down_divisions:
    "Sorteia todos os técnicos em um pote único preenchendo primeiro a Série A e depois as divisões inferiores.",
  division_pots:
    "O organizador distribui os técnicos em potes separados por divisão no Lobby antes de executar o sorteio auditável.",
};

export const MAX_CLUB_PREFERENCES = 3;
// TODO(fonte-unica): migrar para @repo/domain-rules quando o pacote compartilhado existir
export const MAX_PREFERENCE_NOTE_LENGTH = 240;
export const MAX_JOIN_REQUEST_MESSAGE_LENGTH = 240;
export const MAX_CLUB_CHANGE_REASON_LENGTH = 240;
export const MAX_CLUB_DRAW_SEED_LENGTH = 40;
export const DEFAULT_CLUB_DRAW_SEED = "CLUBS-2026-01";
export const CLUB_ONBOARDING_STORAGE_PREFIX = "the-legacy:club-onboarding:v1:";

export const CLUB_ASSIGNMENT_MODE_LABELS: Record<ClubAssignmentMode, string> = {
  self_pick: "Escolha Livre (Ordem de Chegada)",
  admin_assign: "Admin Atribui (com Preferências)",
  club_draw: "Sorteio de Clubes (Lobby + Seed)",
};

export const CLUB_ASSIGNMENT_MODE_SHORT_LABELS: Record<
  ClubAssignmentMode,
  string
> = {
  self_pick: "Escolha Livre",
  admin_assign: "Admin Atribui",
  club_draw: "Sorteio de Clubes",
};

export const CLUB_ASSIGNMENT_MODE_DESCRIPTIONS: Record<
  ClubAssignmentMode,
  string
> = {
  self_pick:
    "Ao entrar na federação, o técnico escolhe diretamente um clube vago na tela de vínculo, com confirmação atômica no servidor.",
  admin_assign:
    "O técnico solicita vínculo indicando preferências (ou qualquer clube livre) e o organizador aprova atribuindo o clube.",
  club_draw:
    "Os técnicos confirmam presença no Lobby de Pré-Temporada e o organizador sorteia os clubes com seed auditável e reproduzível.",
};

export function createDefaultClubAssignmentPolicy(
  overrides?: Partial<ClubAssignmentPolicy>,
): ClubAssignmentPolicy {
  return {
    mode: "self_pick",
    allowPreferenceList: true,
    hidePreDrawnRoster: true,
    respectDivisionsOnDraw: false,
    allowWaitlistWhenFull: true,
    allowSpectatorOrAdminWithoutClub: true,
    ...overrides,
  };
}

/**
 * Normaliza `ClubAssignmentPolicy` conforme nº de divisões e modo do draft (`A11-10`, `FED-MEM-02`, Premissa #5).
 * Delega para a fonte única em `@repo/contracts` (`normalizeClubAssignmentPolicy`).
 */
export function normalizeClubAssignmentPolicyForContext(params: {
  policy: ClubAssignmentPolicy;
  leaguesCount: number;
  hasPreDeployAutoRoster: boolean;
}): ClubAssignmentPolicy {
  return normalizeClubAssignmentPolicyContract(params.policy, {
    leaguesCount: params.leaguesCount,
    hasPreDeployAutoRoster: params.hasPreDeployAutoRoster,
  });
}

export interface OnboardingDivision {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  color: string;
  clubsCount: number;
}

export interface ClubStandingSnapshot {
  position: number;
  played: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface ClubRosterStar {
  id: string;
  name: string;
  position: string;
  overall: number;
  isPreAllocated?: boolean;
}

export interface OnboardingClub {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  budget: number;
  currencySymbol: string;
  averageOvr: number | null;
  squadCount: number;
  highlightPlayers: ClubRosterStar[];
  standing: ClubStandingSnapshot | null;
  isEconomyFrozen: boolean;
  managerId: string | null;
  managerName: string | null;
  managerUsername: string | null;
  version: number;
}

export type OnboardingMemberRole =
  | "owner"
  | "admin"
  | "commissioner"
  | "member";

export type ClubPreferenceRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export interface ClubPreferenceRequest {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  preferredClubIds: string[];
  anyAvailableClub: boolean;
  note: string;
  status: ClubPreferenceRequestStatus;
  assignedClubId: string | null;
  submittedAtIso: string;
  resolvedAtIso: string | null;
  resolvedBy: string | null;
}

export interface ClubDrawParticipant {
  memberId: string;
  memberName: string;
  memberUsername: string;
  checkedIn: boolean;
  checkedInAtIso: string | null;
}

export interface ClubDrawPair {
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

export interface ClubDrawSimulationResult {
  seed: string;
  fingerprint: string;
  respectDivisions: boolean;
  pairs: ClubDrawPair[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  isCompleteForParticipants: boolean;
  isDryRun: true;
}

export interface WaitlistEntry {
  memberId: string;
  memberName: string;
  memberUsername: string;
  joinedAtIso: string;
  position: number;
}

export type ClubBindingAuditAction =
  | "self_pick_claimed"
  | "preference_submitted"
  | "preference_cancelled"
  | "admin_assigned"
  | "club_invite_claimed"
  | "staff_invite_joined"
  | "club_draw_locked"
  | "waitlist_joined"
  | "waitlist_left"
  | "entered_without_club"
  | "club_released";

export interface ClubBindingAuditEntry {
  id: string;
  action: ClubBindingAuditAction;
  actorName: string;
  summary: string;
  timestampIso: string;
  clubId?: string | null;
  seed?: string | null;
}

export type ClubEligibilityReasonCode = "CLUB_OCCUPIED" | "ALREADY_HAS_CLUB";

export interface ClubEligibilityResult {
  eligible: boolean;
  reasonCode?: ClubEligibilityReasonCode;
  reasonLabel?: string;
}

// Regra: FED-MEM-12 (ADR 0004) — sem restrição de "novatos" por divisão; qualquer membro elegível pode assumir qualquer clube vago.
export function evaluateClubEligibility(params: {
  club: Pick<OnboardingClub, "id" | "managerId">;
  currentMemberClubId: string | null;
}): ClubEligibilityResult {
  const { club, currentMemberClubId } = params;

  if (currentMemberClubId !== null) {
    return {
      eligible: false,
      reasonCode: "ALREADY_HAS_CLUB",
      reasonLabel: "Você já possui um clube vinculado nesta federação.",
    };
  }

  if (club.managerId !== null) {
    return {
      eligible: false,
      reasonCode: "CLUB_OCCUPIED",
      reasonLabel: "Clube já comandado por outro técnico.",
    };
  }

  return { eligible: true };
}

export function shouldMaskClubRoster(params: {
  policy: Pick<ClubAssignmentPolicy, "mode" | "hidePreDrawnRoster">;
  isPreDrawnRoster: boolean;
  isAssignedToCurrentUser: boolean;
  isAdminViewer: boolean;
}): boolean {
  const { policy, isPreDrawnRoster, isAssignedToCurrentUser, isAdminViewer } =
    params;

  if (!isPreDrawnRoster || isAssignedToCurrentUser || isAdminViewer) {
    return false;
  }

  return policy.mode === "self_pick" && policy.hidePreDrawnRoster;
}

export type ClaimClubErrorCode =
  | "MODE_NOT_SELF_PICK"
  | "CLUB_NOT_FOUND"
  | "CLUB_ALREADY_CLAIMED"
  | "VERSION_CONFLICT"
  | "ALREADY_HAS_CLUB";

export type ClaimClubResult =
  | {
      ok: true;
      updatedClubs: OnboardingClub[];
      claimedClub: OnboardingClub;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      ok: false;
      code: ClaimClubErrorCode;
      message: string;
    };

export function tryClaimClub(params: {
  clubs: readonly OnboardingClub[];
  policy: ClubAssignmentPolicy;
  clubId: string;
  expectedVersion?: number;
  member: {
    id: string;
    name: string;
    username: string;
    currentClubId: string | null;
  };
  nowIso: string;
}): ClaimClubResult {
  const { clubs, policy, clubId, expectedVersion, member, nowIso } = params;

  if (policy.mode !== "self_pick") {
    return {
      ok: false,
      code: "MODE_NOT_SELF_PICK",
      message:
        "Esta federação não permite assumir clubes diretamente. Siga a dinâmica configurada pelo organizador.",
    };
  }

  if (member.currentClubId !== null) {
    return {
      ok: false,
      code: "ALREADY_HAS_CLUB",
      message:
        "Você já está vinculado a um clube nesta temporada. Libere o vínculo atual antes de assumir outro.",
    };
  }

  const targetClub = clubs.find((club) => club.id === clubId);
  if (!targetClub) {
    return {
      ok: false,
      code: "CLUB_NOT_FOUND",
      message: "Clube não encontrado nesta federação.",
    };
  }

  if (
    expectedVersion !== undefined &&
    targetClub.version !== expectedVersion
  ) {
    return {
      ok: false,
      code: "VERSION_CONFLICT",
      message: `O estado de ${targetClub.name} foi atualizado por outro técnico neste instante. Escolha outro clube disponível.`,
    };
  }

  if (targetClub.managerId !== null) {
    return {
      ok: false,
      code: "CLUB_ALREADY_CLAIMED",
      message: `${targetClub.name} acabou de ser assumido por outro técnico. Selecione outro clube vago.`,
    };
  }

  const eligibility = evaluateClubEligibility({
    club: targetClub,
    currentMemberClubId: member.currentClubId,
  });

  if (!eligibility.eligible) {
    return {
      ok: false,
      code: "CLUB_ALREADY_CLAIMED",
      message:
        eligibility.reasonLabel ??
        "Este clube não está elegível para vínculo no momento.",
    };
  }

  const claimedClub: OnboardingClub = {
    ...targetClub,
    managerId: member.id,
    managerName: member.name,
    managerUsername: member.username,
    isEconomyFrozen: false,
    version: targetClub.version + 1,
  };

  const updatedClubs = clubs.map((club) =>
    club.id === claimedClub.id ? claimedClub : club,
  );

  const auditEntry: ClubBindingAuditEntry = {
    id: `audit-claim-${claimedClub.id}-${claimedClub.version}`,
    action: "self_pick_claimed",
    actorName: member.name,
    summary: `${member.name} (@${member.username}) assumiu o comando de ${claimedClub.name} (${claimedClub.divisionName}).`,
    timestampIso: nowIso,
    clubId: claimedClub.id,
  };

  return {
    ok: true,
    updatedClubs,
    claimedClub,
    auditEntry,
  };
}

export type PreferenceViolationCode =
  | "MODE_NOT_ADMIN_ASSIGN"
  | "ALREADY_HAS_CLUB"
  | "EMPTY_PREFERENCES"
  | "TOO_MANY_PREFERENCES"
  | "DUPLICATE_PREFERENCE"
  | "PREFERENCE_CLUB_NOT_FOUND"
  | "PREFERENCE_CLUB_INELIGIBLE"
  | "NOTE_TOO_LONG";

export interface PreferenceViolation {
  code: PreferenceViolationCode;
  message: string;
  clubId?: string;
}

export interface PreferenceValidationResult {
  isValid: boolean;
  violations: PreferenceViolation[];
}

export function validatePreferenceRequest(params: {
  policy: ClubAssignmentPolicy;
  clubs: readonly OnboardingClub[];
  preferredClubIds: readonly string[];
  anyAvailableClub: boolean;
  note: string;
  currentMemberClubId: string | null;
}): PreferenceValidationResult {
  const {
    policy,
    clubs,
    preferredClubIds,
    anyAvailableClub,
    note,
    currentMemberClubId,
  } = params;

  const violations: PreferenceViolation[] = [];

  if (policy.mode !== "admin_assign") {
    violations.push({
      code: "MODE_NOT_ADMIN_ASSIGN",
      message:
        "Esta federação não utiliza pedidos de preferência para atribuição de clube.",
    });
  }

  if (currentMemberClubId !== null) {
    violations.push({
      code: "ALREADY_HAS_CLUB",
      message: "Você já possui um clube vinculado nesta federação.",
    });
  }

  if (note.trim().length > MAX_PREFERENCE_NOTE_LENGTH) {
    violations.push({
      code: "NOTE_TOO_LONG",
      message: `A observação para a comissão deve ter no máximo ${MAX_PREFERENCE_NOTE_LENGTH} caracteres.`,
    });
  }

  if (!policy.allowPreferenceList) {
    return {
      isValid: violations.length === 0,
      violations,
    };
  }

  if (!anyAvailableClub && preferredClubIds.length === 0) {
    violations.push({
      code: "EMPTY_PREFERENCES",
      message:
        "Selecione entre 1 e 3 clubes em ordem de preferência ou marque que aceita qualquer clube disponível.",
    });
  }

  if (preferredClubIds.length > MAX_CLUB_PREFERENCES) {
    violations.push({
      code: "TOO_MANY_PREFERENCES",
      message: `Escolha no máximo ${MAX_CLUB_PREFERENCES} clubes na sua lista de preferências.`,
    });
  }

  const seen = new Set<string>();
  const clubMap = new Map(clubs.map((club) => [club.id, club]));

  for (const clubId of preferredClubIds) {
    if (seen.has(clubId)) {
      violations.push({
        code: "DUPLICATE_PREFERENCE",
        clubId,
        message: "Um mesmo clube não pode aparecer duplicado nas preferências.",
      });
      continue;
    }
    seen.add(clubId);

    const club = clubMap.get(clubId);
    if (!club) {
      violations.push({
        code: "PREFERENCE_CLUB_NOT_FOUND",
        clubId,
        message: "Um dos clubes escolhidos não existe mais nesta federação.",
      });
      continue;
    }

    const eligibility = evaluateClubEligibility({
      club,
      currentMemberClubId: null,
    });

    if (!eligibility.eligible) {
      violations.push({
        code: "PREFERENCE_CLUB_INELIGIBLE",
        clubId,
        message: `${club.name}: ${eligibility.reasonLabel ?? "Clube indisponível."}`,
      });
    }
  }

  return {
    isValid: violations.length === 0,
    violations,
  };
}

export type AdminAssignErrorCode =
  | "CLUB_NOT_FOUND"
  | "CLUB_ALREADY_OCCUPIED"
  | "MEMBER_ALREADY_HAS_CLUB";

export type AdminAssignResult =
  | {
      ok: true;
      updatedClubs: OnboardingClub[];
      assignedClub: OnboardingClub;
      auditEntry: ClubBindingAuditEntry;
    }
  | {
      ok: false;
      code: AdminAssignErrorCode;
      message: string;
    };

export function assignClubByAdmin(params: {
  clubs: readonly OnboardingClub[];
  clubId: string;
  targetMember: {
    id: string;
    name: string;
    username: string;
  };
  adminName: string;
  nowIso: string;
}): AdminAssignResult {
  const { clubs, clubId, targetMember, adminName, nowIso } = params;

  const existingClub = clubs.find((club) => club.managerId === targetMember.id);
  if (existingClub) {
    return {
      ok: false,
      code: "MEMBER_ALREADY_HAS_CLUB",
      message: `${targetMember.name} já comanda ${existingClub.name}. Libere o clube atual antes de reatribuir.`,
    };
  }

  const targetClub = clubs.find((club) => club.id === clubId);
  if (!targetClub) {
    return {
      ok: false,
      code: "CLUB_NOT_FOUND",
      message: "Clube selecionado não foi encontrado.",
    };
  }

  if (targetClub.managerId !== null) {
    return {
      ok: false,
      code: "CLUB_ALREADY_OCCUPIED",
      message: `${targetClub.name} já está ocupado por ${targetClub.managerName ?? "outro técnico"}.`,
    };
  }

  const assignedClub: OnboardingClub = {
    ...targetClub,
    managerId: targetMember.id,
    managerName: targetMember.name,
    managerUsername: targetMember.username,
    isEconomyFrozen: false,
    version: targetClub.version + 1,
  };

  const updatedClubs = clubs.map((club) =>
    club.id === assignedClub.id ? assignedClub : club,
  );

  const auditEntry: ClubBindingAuditEntry = {
    id: `audit-admin-assign-${assignedClub.id}-${assignedClub.version}`,
    action: "admin_assigned",
    actorName: adminName,
    summary: `${adminName} vinculou ${targetMember.name} (@${targetMember.username}) ao clube ${assignedClub.name} (${assignedClub.divisionName}).`,
    timestampIso: nowIso,
    clubId: assignedClub.id,
  };

  return {
    ok: true,
    updatedClubs,
    assignedClub,
    auditEntry,
  };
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
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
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
      return `${prefix}${String(currentNum + 1).padStart(width, "0")}`;
    }
  }

  const hash = fnv1a32(`${normalized}#club-draw#${rerollIndex}`);
  const code = hash.toString(36).toUpperCase().slice(0, 4).padStart(4, "0");
  return `CLB-${code}-${String(rerollIndex).padStart(2, "0")}`;
}

function computeClubDrawFingerprint(payload: {
  seed: string;
  respectDivisions: boolean;
  pairs: readonly ClubDrawPair[];
}): string {
  const serialized = JSON.stringify({
    seed: payload.seed,
    respectDivisions: payload.respectDivisions,
    pairs: payload.pairs.map((pair) => [pair.memberId, pair.clubId]),
  });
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
 * Motor determinístico de sorteio de clubes para o Lobby de Pré-Temporada.
 * Totalmente puro (sem Math.random ou Date.now) e invariante à ordem dos arrays de entrada.
 */
export function simulateClubDraw(params: {
  clubs: readonly OnboardingClub[];
  participants: readonly ClubDrawParticipant[];
  seed: string;
  respectDivisions: boolean;
}): ClubDrawSimulationResult {
  const { clubs, participants, respectDivisions } = params;
  const normalizedSeed = params.seed.trim() || DEFAULT_CLUB_DRAW_SEED;
  const rng = createMulberry32(normalizedSeed);

  // Deduplica e ordena canonicamente por id para invariância de entrada
  const vacantClubsMap = new Map<string, OnboardingClub>();
  for (const club of clubs) {
    if (club.managerId !== null) continue;
    if (!vacantClubsMap.has(club.id)) {
      vacantClubsMap.set(club.id, club);
    }
  }
  const canonicalVacantClubs = Array.from(vacantClubsMap.values()).sort(
    (a, b) => compareCodepoint(a.id, b.id),
  );

  const checkedInMap = new Map<string, ClubDrawParticipant>();
  for (const participant of participants) {
    if (!participant.checkedIn) continue;
    if (!checkedInMap.has(participant.memberId)) {
      checkedInMap.set(participant.memberId, participant);
    }
  }
  const canonicalParticipants = Array.from(checkedInMap.values()).sort(
    (a, b) => compareCodepoint(a.memberId, b.memberId),
  );

  const shuffledParticipants = shuffleDeterministic(canonicalParticipants, rng);

  let orderedClubsWithPot: Array<{ club: OnboardingClub; potLabel: string }> =
    [];

  if (respectDivisions) {
    const byDivisionLevel = new Map<number, OnboardingClub[]>();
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
        potLabel: "Pote Único",
      }),
    );
  }

  const pairCount = Math.min(
    shuffledParticipants.length,
    orderedClubsWithPot.length,
  );
  const pairs: ClubDrawPair[] = [];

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
    isDryRun: true,
  };
}

export function joinWaitlistQueue(
  queue: readonly WaitlistEntry[],
  member: {
    memberId: string;
    memberName: string;
    memberUsername: string;
    joinedAtIso: string;
  },
): WaitlistEntry[] {
  const alreadyPresent = queue.some(
    (entry) => entry.memberId === member.memberId,
  );
  if (alreadyPresent) {
    return queue.map((entry, index) => ({ ...entry, position: index + 1 }));
  }

  const next = [
    ...queue,
    {
      ...member,
      position: queue.length + 1,
    },
  ];
  return next.map((entry, index) => ({ ...entry, position: index + 1 }));
}

export function leaveWaitlistQueue(
  queue: readonly WaitlistEntry[],
  memberId: string,
): WaitlistEntry[] {
  return queue
    .filter((entry) => entry.memberId !== memberId)
    .map((entry, index) => ({ ...entry, position: index + 1 }));
}
