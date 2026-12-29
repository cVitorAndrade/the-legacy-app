import {
  DEFAULT_CLUB_DRAW_SEED,
  MAX_CLUB_DRAW_SEED_LENGTH,
  computeClubDrawFingerprint,
  deriveClubDrawEffectiveSeed,
  deriveNextClubDrawSeed,
  normalizeClubAssignmentPolicy as normalizeClubAssignmentPolicyContract,
  validateClubDrawPots,
  verifyClubDrawFingerprint,
  type ClubDrawDivisionPotSummary,
  type ClubDrawMode,
  type ClubDrawPotValidationResult,
  type ClubDrawPotViolation,
  type FederationMemberStatus,
  type VerifyClubDrawFingerprintInput,
  type VerifyClubDrawFingerprintResult,
} from "@repo/contracts";

export {
  DEFAULT_CLUB_DRAW_SEED,
  MAX_CLUB_DRAW_SEED_LENGTH,
  computeClubDrawFingerprint,
  deriveClubDrawEffectiveSeed,
  deriveNextClubDrawSeed,
  validateClubDrawPots,
  verifyClubDrawFingerprint,
};
export type {
  ClubDrawDivisionPotSummary,
  ClubDrawMode,
  ClubDrawPotValidationResult,
  ClubDrawPotViolation,
  FederationMemberStatus,
  VerifyClubDrawFingerprintInput,
  VerifyClubDrawFingerprintResult,
};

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
export const MAX_PREFERENCE_NOTE_LENGTH = 240;
export const MAX_JOIN_REQUEST_MESSAGE_LENGTH = 240;
export const MAX_CLUB_CHANGE_REASON_LENGTH = 240;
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
  isBudgetMasked?: boolean;
  currencySymbol: string;
  averageOvr: number | null;
  squadCount: number;
  highlightPlayers: ClubRosterStar[];
  standing: ClubStandingSnapshot | null;
  isEconomyFrozen: boolean;
  isOccupied?: boolean;
  isReservedByInvite?: boolean;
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
  role?: OnboardingMemberRole;
  memberStatus?: FederationMemberStatus;
  checkedIn: boolean;
  checkedInAtIso: string | null;
  potDivisionId?: string | null;
}

export interface OnboardingUnassignedMember {
  memberId: string;
  userId: string;
  memberName: string;
  memberUsername: string;
  role: OnboardingMemberRole;
  status: FederationMemberStatus;
  waitlistPosition: number | null;
  joinedAtIso: string;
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

export interface LockedClubDrawRound {
  id: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  seed: string;
  serverNonce: string | null;
  adminTag: string | null;
  fingerprint: string;
  respectDivisions: boolean;
  pairs: ClubDrawPair[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  executedAtIso: string;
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
  | "preference_rejected"
  | "admin_assigned"
  | "club_changed"
  | "club_invite_claimed"
  | "staff_invite_joined"
  | "club_draw_locked"
  | "club_draw_round_opened"
  | "club_draw_mode_updated"
  | "club_draw_participant_updated"
  | "club_draw_seed_updated"
  | "waitlist_joined"
  | "waitlist_left"
  | "entered_without_club"
  | "club_change_requested"
  | "club_change_cancelled"
  | "club_change_rejected"
  | "club_released"
  | "member_joined"
  | "join_request_submitted"
  | "join_request_cancelled"
  | "join_request_approved"
  | "join_request_rejected";

export interface ClubBindingAuditEntry {
  id: string;
  action: ClubBindingAuditAction;
  actorName: string;
  summary: string;
  timestampIso: string;
  clubId?: string | null;
  seed?: string | null;
}

export type ClubEligibilityReasonCode =
  | "CLUB_OCCUPIED"
  | "ALREADY_HAS_CLUB"
  | "CLUB_RESERVED_BY_INVITE";

export interface ClubEligibilityResult {
  eligible: boolean;
  reasonCode?: ClubEligibilityReasonCode;
  reasonLabel?: string;
}

// Regra: FED-MEM-12, FED-INV-01 (ADR 0004, A12-04) — sem restrição de "novatos" por divisão; bloqueia ocupados, reservados por convite direto ou quem já comanda clube.
export function evaluateClubEligibility(params: {
  club: Pick<OnboardingClub, "id" | "managerId" | "isOccupied" | "isReservedByInvite">;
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

  if (club.managerId !== null || club.isOccupied === true) {
    return {
      eligible: false,
      reasonCode: "CLUB_OCCUPIED",
      reasonLabel: "Clube já comandado por outro técnico.",
    };
  }

  if (club.isReservedByInvite === true) {
    return {
      eligible: false,
      reasonCode: "CLUB_RESERVED_BY_INVITE",
      reasonLabel: "Clube reservado por um convite direto ativo.",
    };
  }

  return { eligible: true };
}

// Regra: FED-MEM-02 (A12-02) — mascara exclusivamente clubes vagos em self_pick + balanced_auto pre_deploy para não-admins.
export function shouldMaskClubRoster(params: {
  policy: Pick<ClubAssignmentPolicy, "mode" | "hidePreDrawnRoster">;
  isPreDrawnRoster: boolean;
  isAssignedToCurrentUser: boolean;
  isAdminViewer: boolean;
  isOccupied?: boolean;
}): boolean {
  const {
    policy,
    isPreDrawnRoster,
    isAssignedToCurrentUser,
    isAdminViewer,
    isOccupied = false,
  } = params;

  if (
    !isPreDrawnRoster ||
    isAssignedToCurrentUser ||
    isAdminViewer ||
    isOccupied
  ) {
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

// Regra: FED-MEM-05 (A13-01, A13-02, A13-10) — dry-run client-side pré-lock removido.
// O servidor é a única autoridade de execução do sorteio; o cliente usa apenas `verifyClubDrawFingerprint` pós-lock de `@repo/contracts`.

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
