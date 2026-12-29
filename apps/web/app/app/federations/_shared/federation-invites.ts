import type { UserFederationRole } from "./user-memberships";
import type {
  ClubBindingAuditEntry,
  OnboardingClub,
} from "./club-assignment";

export type FederationInviteKind = "general" | "club_locked" | "staff";

export type FederationInviteRole = "member" | "commissioner" | "admin";

export type FederationInviteStatus =
  | "active"
  | "revoked"
  | "expired"
  | "exhausted"
  | "club_occupied";

export const MIN_INVITE_CODE_LENGTH = 6;
export const MIN_INVITE_LABEL_LENGTH = 3;
export const MAX_INVITE_LABEL_LENGTH = 60;
export const MIN_INVITE_MAX_USES = 1;
export const MAX_INVITE_MAX_USES = 500;
export const MIN_INVITE_EXPIRY_HOURS = 1;
export const MAX_INVITE_EXPIRY_HOURS = 2160; // 90 dias

export const FEDERATION_INVITES_STORAGE_PREFIX =
  "the-legacy:federation-invites:v1:";
export const FEDERATION_INVITE_INDEX_STORAGE_KEY =
  "the-legacy:federation-invite-index:v1";

export const INVITE_KIND_LABELS: Record<FederationInviteKind, string> = {
  general: "Convite Geral",
  club_locked: "Clube Específico",
  staff: "Convite de Staff",
};

export const INVITE_KIND_DESCRIPTIONS: Record<FederationInviteKind, string> = {
  general:
    "Filia o técnico como membro e direciona ao Lobby de Vínculo seguindo a política da federação.",
  club_locked:
    "Uso único vinculado a um clube vago. Ao aceitar, o convidado assume imediatamente aquela equipe.",
  staff:
    "Concede acesso de Administrador ou Comissário sem ocupar vaga de clube na temporada.",
};

export const INVITE_ROLE_LABELS: Record<FederationInviteRole, string> = {
  member: "Técnico (Membro)",
  commissioner: "Comissário",
  admin: "Administrador",
};

export const INVITE_STATUS_LABELS: Record<FederationInviteStatus, string> = {
  active: "Ativo",
  revoked: "Revogado",
  expired: "Expirado",
  exhausted: "Esgotado",
  club_occupied: "Clube Ocupado",
};

export const INVITE_EXPIRATION_PRESETS: ReadonlyArray<{
  value: string;
  label: string;
  hours: number | null;
}> = [
  { value: "24", label: "24 horas", hours: 24 },
  { value: "72", label: "3 dias (72h)", hours: 72 },
  { value: "168", label: "7 dias", hours: 168 },
  { value: "720", label: "30 dias", hours: 720 },
  { value: "never", label: "Sem expiração", hours: null },
];

export interface FederationInviteRedemption {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  redeemedAtIso: string;
  assignedClubId: string | null;
  assignedRole: UserFederationRole;
}

export interface FederationInvite {
  id: string;
  federationId: string;
  code: string;
  kind: FederationInviteKind;
  label: string;
  targetRole: FederationInviteRole;
  targetClubId: string | null;
  targetClubName: string | null;
  targetClubAbbreviation: string | null;
  targetDivisionName: string | null;
  maxUses: number | null;
  usedCount: number;
  expiresAtIso: string | null;
  revokedAtIso: string | null;
  revokedBy: string | null;
  createdAtIso: string;
  createdBy: string;
  redemptions: FederationInviteRedemption[];
  version: number;
}

export type InviteAuditAction =
  | "invite_created"
  | "invite_revoked"
  | "invite_rotated"
  | "invite_redeemed";

export interface InviteAuditEntry {
  id: string;
  action: InviteAuditAction;
  actorName: string;
  inviteCode: string;
  summary: string;
  timestampIso: string;
}

export function normalizeInviteCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return "";
  }

  let candidate = trimmed;

  // Extrai o último segmento caso o usuário cole um link completo (/app/federations/join/CODE)
  const joinMatch = /\/join\/([^/?#]+)/i.exec(trimmed);
  if (joinMatch?.[1]) {
    candidate = joinMatch[1];
  } else if (trimmed.includes("/")) {
    const cleanedPath = trimmed.split(/[?#]/)[0] ?? trimmed;
    const segments = cleanedPath.split("/").filter(Boolean);
    candidate = segments[segments.length - 1] ?? trimmed;
  }

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    // Mantém string bruta se houver escape inválido
  }

  return candidate
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
}

function fnv1a32(input: string, initialSeed = 0x811c9dc5): number {
  let hash = initialSeed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function generateDeterministicInviteCode(params: {
  federationKey: string;
  kind: FederationInviteKind;
  sequence: number;
  salt?: string;
}): string {
  const { federationKey, kind, sequence, salt = "legacy-invites-v1" } = params;
  const cleanPrefix = federationKey
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
    .padEnd(4, "X");

  const kindTag =
    kind === "club_locked" ? "C" : kind === "staff" ? "S" : "G";
  const digest = fnv1a32(`${federationKey}|${kind}|${sequence}|${salt}`)
    .toString(36)
    .toUpperCase()
    .padStart(4, "0")
    .slice(0, 3);

  return `LGCY-${cleanPrefix}-${kindTag}${digest}`;
}

export function buildInviteSharePath(code: string): string {
  return `/app/federations/join/${encodeURIComponent(normalizeInviteCode(code))}`;
}

export function getEffectiveInviteStatus(params: {
  invite: Pick<
    FederationInvite,
    "kind" | "targetClubId" | "maxUses" | "usedCount" | "expiresAtIso" | "revokedAtIso"
  >;
  clubs: readonly Pick<OnboardingClub, "id" | "managerId">[];
  nowIso: string;
}): FederationInviteStatus {
  const { invite, clubs, nowIso } = params;

  if (invite.revokedAtIso !== null) {
    return "revoked";
  }

  if (invite.expiresAtIso !== null) {
    const expiresMs = Date.parse(invite.expiresAtIso);
    const nowMs = Date.parse(nowIso);
    if (Number.isFinite(expiresMs) && Number.isFinite(nowMs) && expiresMs <= nowMs) {
      return "expired";
    }
  }

  if (invite.maxUses !== null && invite.usedCount >= invite.maxUses) {
    return "exhausted";
  }

  if (invite.kind === "club_locked") {
    const club = clubs.find((item) => item.id === invite.targetClubId);
    if (!club || club.managerId !== null) {
      return "club_occupied";
    }
  }

  return "active";
}

export function getInviteExpirationLabel(
  expiresAtIso: string | null,
  nowIso: string,
): string {
  if (!expiresAtIso) {
    return "Sem expiração";
  }

  if (!nowIso) {
    return "—";
  }

  const expiresMs = Date.parse(expiresAtIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(expiresMs) || !Number.isFinite(nowMs)) {
    return "Data inválida";
  }

  const diffMs = expiresMs - nowMs;
  if (diffMs <= 0) {
    return "Expirado";
  }

  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return `Expira em ${totalMinutes} min`;
  }

  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) {
    return `Expira em ${totalHours}h`;
  }

  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  return remainingHours > 0
    ? `Expira em ${days}d ${remainingHours}h`
    : `Expira em ${days} ${days === 1 ? "dia" : "dias"}`;
}

export type CreateInviteViolationCode =
  | "LABEL_TOO_SHORT"
  | "LABEL_TOO_LONG"
  | "CLUB_REQUIRED"
  | "CLUB_NOT_FOUND"
  | "CLUB_ALREADY_OCCUPIED"
  | "CLUB_ALREADY_HAS_ACTIVE_INVITE"
  | "INVALID_STAFF_ROLE"
  | "INVALID_MAX_USES"
  | "INVALID_EXPIRY_HOURS"
  | "API_ERROR";

export interface CreateInviteViolation {
  code: CreateInviteViolationCode | string;
  field:
    | "label"
    | "targetClubId"
    | "targetRole"
    | "maxUses"
    | "expiresInHours"
    | "form";
  message: string;
}

export interface CreateInviteInput {
  kind: FederationInviteKind;
  label: string;
  targetRole: FederationInviteRole;
  targetClubId: string | null;
  maxUses: number | null;
  expiresInHours: number | null;
}

export interface CreateInviteValidationResult {
  isValid: boolean;
  violations: CreateInviteViolation[];
}

export function validateCreateInviteInput(params: {
  input: CreateInviteInput;
  clubs: readonly OnboardingClub[];
  existingInvites: readonly FederationInvite[];
  nowIso: string;
}): CreateInviteValidationResult {
  const { input, clubs, existingInvites, nowIso } = params;
  const violations: CreateInviteViolation[] = [];
  const trimmedLabel = input.label.trim();

  if (trimmedLabel.length < MIN_INVITE_LABEL_LENGTH) {
    violations.push({
      code: "LABEL_TOO_SHORT",
      field: "label",
      message: `Informe um rótulo com pelo menos ${MIN_INVITE_LABEL_LENGTH} caracteres para identificar este convite.`,
    });
  } else if (trimmedLabel.length > MAX_INVITE_LABEL_LENGTH) {
    violations.push({
      code: "LABEL_TOO_LONG",
      field: "label",
      message: `O rótulo do convite deve ter no máximo ${MAX_INVITE_LABEL_LENGTH} caracteres.`,
    });
  }

  if (input.kind === "club_locked") {
    if (!input.targetClubId) {
      violations.push({
        code: "CLUB_REQUIRED",
        field: "targetClubId",
        message: "Selecione qual clube vago será vinculado a este convite.",
      });
    } else {
      const targetClub = clubs.find((club) => club.id === input.targetClubId);
      if (!targetClub) {
        violations.push({
          code: "CLUB_NOT_FOUND",
          field: "targetClubId",
          message: "O clube selecionado não existe nesta federação.",
        });
      } else if (targetClub.managerId !== null) {
        violations.push({
          code: "CLUB_ALREADY_OCCUPIED",
          field: "targetClubId",
          message: `${targetClub.name} já possui técnico vinculado. Libere a vaga ou escolha outro clube.`,
        });
      } else {
        const duplicateActive = existingInvites.some(
          (invite) =>
            invite.kind === "club_locked" &&
            invite.targetClubId === targetClub.id &&
            getEffectiveInviteStatus({ invite, clubs, nowIso }) === "active",
        );
        if (duplicateActive) {
          violations.push({
            code: "CLUB_ALREADY_HAS_ACTIVE_INVITE",
            field: "targetClubId",
            message: `${targetClub.name} já possui um convite direto ativo. Revogue ou rotacione o existente antes de gerar outro.`,
          });
        }
      }
    }
  }

  if (
    input.kind === "staff" &&
    input.targetRole !== "admin" &&
    input.targetRole !== "commissioner"
  ) {
    violations.push({
      code: "INVALID_STAFF_ROLE",
      field: "targetRole",
      message:
        "Convites de Staff devem atribuir o papel de Comissário ou Administrador.",
    });
  }

  const effectiveMaxUses = input.kind === "club_locked" ? 1 : input.maxUses;
  if (
    effectiveMaxUses !== null &&
    (!Number.isInteger(effectiveMaxUses) ||
      effectiveMaxUses < MIN_INVITE_MAX_USES ||
      effectiveMaxUses > MAX_INVITE_MAX_USES)
  ) {
    violations.push({
      code: "INVALID_MAX_USES",
      field: "maxUses",
      message: `O limite de usos deve ser um número inteiro entre ${MIN_INVITE_MAX_USES} e ${MAX_INVITE_MAX_USES} (ou ilimitado).`,
    });
  }

  if (
    input.expiresInHours !== null &&
    (!Number.isInteger(input.expiresInHours) ||
      input.expiresInHours < MIN_INVITE_EXPIRY_HOURS ||
      input.expiresInHours > MAX_INVITE_EXPIRY_HOURS)
  ) {
    violations.push({
      code: "INVALID_EXPIRY_HOURS",
      field: "expiresInHours",
      message: `A validade deve estar entre ${MIN_INVITE_EXPIRY_HOURS}h e ${MAX_INVITE_EXPIRY_HOURS}h (90 dias).`,
    });
  }

  return {
    isValid: violations.length === 0,
    violations,
  };
}

export function createFederationInvite(params: {
  federationId: string;
  federationSlug: string;
  input: CreateInviteInput;
  clubs: readonly OnboardingClub[];
  existingInvites: readonly FederationInvite[];
  actorName: string;
  nowIso: string;
}):
  | { ok: true; invite: FederationInvite; auditEntry: InviteAuditEntry }
  | { ok: false; violations: CreateInviteViolation[] } {
  const {
    federationId,
    federationSlug,
    input,
    clubs,
    existingInvites,
    actorName,
    nowIso,
  } = params;

  const validation = validateCreateInviteInput({
    input,
    clubs,
    existingInvites,
    nowIso,
  });

  if (!validation.isValid) {
    return { ok: false, violations: validation.violations };
  }

  const targetClub =
    input.kind === "club_locked" && input.targetClubId
      ? (clubs.find((club) => club.id === input.targetClubId) ?? null)
      : null;

  const resolvedRole: FederationInviteRole =
    input.kind === "staff" ? input.targetRole : "member";
  const resolvedMaxUses = input.kind === "club_locked" ? 1 : input.maxUses;

  const nowMs = Date.parse(nowIso);
  const expiresAtIso =
    input.expiresInHours !== null && Number.isFinite(nowMs)
      ? new Date(nowMs + input.expiresInHours * 3_600_000).toISOString()
      : null;

  const existingCodes = new Set(existingInvites.map((item) => item.code));
  const existingIds = new Set(existingInvites.map((item) => item.id));
  let sequence = existingInvites.length + 1;
  let nextId = `inv-${federationId}-${sequence}`;
  let code = generateDeterministicInviteCode({
    federationKey: federationSlug || federationId,
    kind: input.kind,
    sequence,
    salt: `${nowIso}|${input.label.trim()}`,
  });
  while (existingCodes.has(code) || existingIds.has(nextId)) {
    sequence += 1;
    nextId = `inv-${federationId}-${sequence}`;
    code = generateDeterministicInviteCode({
      federationKey: federationSlug || federationId,
      kind: input.kind,
      sequence,
      salt: `${nowIso}|${input.label.trim()}`,
    });
  }

  const invite: FederationInvite = {
    id: nextId,
    federationId,
    code,
    kind: input.kind,
    label: input.label.trim(),
    targetRole: resolvedRole,
    targetClubId: targetClub?.id ?? null,
    targetClubName: targetClub?.name ?? null,
    targetClubAbbreviation: targetClub?.abbreviation ?? null,
    targetDivisionName: targetClub?.divisionName ?? null,
    maxUses: resolvedMaxUses,
    usedCount: 0,
    expiresAtIso,
    revokedAtIso: null,
    revokedBy: null,
    createdAtIso: nowIso,
    createdBy: actorName,
    redemptions: [],
    version: 1,
  };

  const targetContext = targetClub
    ? ` vinculado ao clube ${targetClub.name}`
    : input.kind === "staff"
      ? ` para o cargo ${INVITE_ROLE_LABELS[resolvedRole]}`
      : "";

  const auditEntry: InviteAuditEntry = {
    id: `inv-audit-create-${invite.id}`,
    action: "invite_created",
    actorName,
    inviteCode: invite.code,
    summary: `${actorName} gerou ${INVITE_KIND_LABELS[invite.kind]} (${invite.code})${targetContext}.`,
    timestampIso: nowIso,
  };

  return { ok: true, invite, auditEntry };
}

export function revokeFederationInvite(params: {
  invites: readonly FederationInvite[];
  inviteId: string;
  actorName: string;
  nowIso: string;
}):
  | {
      ok: true;
      updatedInvites: FederationInvite[];
      revokedInvite: FederationInvite;
      auditEntry: InviteAuditEntry;
    }
  | { ok: false; message: string } {
  const { invites, inviteId, actorName, nowIso } = params;
  const target = invites.find((item) => item.id === inviteId);
  if (!target) {
    return { ok: false, message: "Convite não encontrado." };
  }
  if (target.revokedAtIso !== null) {
    return { ok: false, message: "Este convite já está revogado." };
  }

  const revokedInvite: FederationInvite = {
    ...target,
    revokedAtIso: nowIso,
    revokedBy: actorName,
    version: target.version + 1,
  };

  const updatedInvites = invites.map((item) =>
    item.id === revokedInvite.id ? revokedInvite : item,
  );

  const auditEntry: InviteAuditEntry = {
    id: `inv-audit-revoke-${revokedInvite.id}-${revokedInvite.version}`,
    action: "invite_revoked",
    actorName,
    inviteCode: revokedInvite.code,
    summary: `${actorName} revogou o convite ${revokedInvite.code} (${revokedInvite.label}).`,
    timestampIso: nowIso,
  };

  return { ok: true, updatedInvites, revokedInvite, auditEntry };
}

export function rotateFederationInvite(params: {
  invites: readonly FederationInvite[];
  clubs: readonly OnboardingClub[];
  inviteId: string;
  federationSlug: string;
  actorName: string;
  nowIso: string;
}):
  | {
      ok: true;
      updatedInvites: FederationInvite[];
      replacementInvite: FederationInvite;
      auditEntry: InviteAuditEntry;
    }
  | { ok: false; message: string } {
  const { invites, clubs, inviteId, federationSlug, actorName, nowIso } = params;
  const target = invites.find((item) => item.id === inviteId);
  if (!target) {
    return { ok: false, message: "Convite não encontrado para rotação." };
  }

  if (target.kind === "club_locked") {
    const club = clubs.find((item) => item.id === target.targetClubId);
    if (!club || club.managerId !== null) {
      return {
        ok: false,
        message:
          "Não é possível rotacionar: o clube vinculado já está ocupado.",
      };
    }

    const hasOtherActiveClubInvite = invites.some(
      (item) =>
        item.id !== target.id &&
        item.kind === "club_locked" &&
        item.targetClubId === target.targetClubId &&
        getEffectiveInviteStatus({ invite: item, clubs, nowIso }) === "active",
    );
    if (hasOtherActiveClubInvite) {
      return {
        ok: false,
        message:
          "Já existe outro convite direto ativo para este clube. Revogue-o antes de rotacionar.",
      };
    }
  }

  const revokedOld: FederationInvite =
    target.revokedAtIso === null
      ? {
          ...target,
          revokedAtIso: nowIso,
          revokedBy: actorName,
          version: target.version + 1,
        }
      : target;

  let nextExpiresAtIso = target.expiresAtIso;
  if (target.expiresAtIso !== null) {
    const nowMs = Date.parse(nowIso);
    const expiresMs = Date.parse(target.expiresAtIso);
    const createdMs = Date.parse(target.createdAtIso);
    if (Number.isFinite(nowMs) && (!Number.isFinite(expiresMs) || expiresMs <= nowMs)) {
      const originalDurationMs =
        Number.isFinite(expiresMs) && Number.isFinite(createdMs) && expiresMs > createdMs
          ? expiresMs - createdMs
          : 72 * 3_600_000;
      nextExpiresAtIso = new Date(nowMs + originalDurationMs).toISOString();
    }
  }

  const existingCodes = new Set(invites.map((item) => item.code));
  const existingIds = new Set(invites.map((item) => item.id));
  let sequence = invites.length + 1;
  let nextId = `inv-${target.federationId}-${sequence}`;
  let nextCode = generateDeterministicInviteCode({
    federationKey: federationSlug || target.federationId,
    kind: target.kind,
    sequence,
    salt: `${nowIso}|rotate|${target.code}`,
  });
  while (existingCodes.has(nextCode) || existingIds.has(nextId)) {
    sequence += 1;
    nextId = `inv-${target.federationId}-${sequence}`;
    nextCode = generateDeterministicInviteCode({
      federationKey: federationSlug || target.federationId,
      kind: target.kind,
      sequence,
      salt: `${nowIso}|rotate|${target.code}`,
    });
  }

  const replacementInvite: FederationInvite = {
    ...target,
    id: nextId,
    code: nextCode,
    usedCount: 0,
    expiresAtIso: nextExpiresAtIso,
    revokedAtIso: null,
    revokedBy: null,
    createdAtIso: nowIso,
    createdBy: actorName,
    redemptions: [],
    version: 1,
  };

  const updatedInvites = [
    replacementInvite,
    ...invites.map((item) => (item.id === revokedOld.id ? revokedOld : item)),
  ];

  const auditEntry: InviteAuditEntry = {
    id: `inv-audit-rotate-${replacementInvite.id}`,
    action: "invite_rotated",
    actorName,
    inviteCode: replacementInvite.code,
    summary: `${actorName} rotacionou ${target.code} → ${replacementInvite.code} (${target.label}).`,
    timestampIso: nowIso,
  };

  return { ok: true, updatedInvites, replacementInvite, auditEntry };
}

export type RedeemInviteErrorCode =
  | "INVITE_NOT_FOUND"
  | "INVITE_REVOKED"
  | "INVITE_EXPIRED"
  | "INVITE_EXHAUSTED"
  | "INVITE_CLUB_OCCUPIED"
  | "INVITE_VERSION_CONFLICT"
  | "ALREADY_REDEEMED_BY_MEMBER"
  | "MEMBER_ALREADY_HAS_CLUB";

export type RedeemInviteRedirectTarget =
  | "club_bound"
  | "staff_panel"
  | "onboarding";

export type RedeemInviteResult =
  | {
      ok: true;
      updatedInvites: FederationInvite[];
      updatedClubs: OnboardingClub[];
      redeemedInvite: FederationInvite;
      assignedClub: OnboardingClub | null;
      assignedRole: FederationInviteRole;
      redirectTarget: RedeemInviteRedirectTarget;
      inviteAuditEntry: InviteAuditEntry;
      clubAuditEntry: ClubBindingAuditEntry | null;
    }
  | {
      ok: false;
      code: RedeemInviteErrorCode;
      message: string;
    };

export function tryRedeemFederationInvite(params: {
  invites: readonly FederationInvite[];
  clubs: readonly OnboardingClub[];
  code: string;
  expectedVersion?: number;
  member: {
    id: string;
    name: string;
    username: string;
    currentClubId: string | null;
  };
  nowIso: string;
}): RedeemInviteResult {
  const { invites, clubs, code, expectedVersion, member, nowIso } = params;
  const normalizedCode = normalizeInviteCode(code);

  const targetInvite = invites.find(
    (item) => normalizeInviteCode(item.code) === normalizedCode,
  );
  if (!targetInvite) {
    return {
      ok: false,
      code: "INVITE_NOT_FOUND",
      message:
        "Código de convite não localizado. Verifique se o link ou código foi digitado corretamente.",
    };
  }

  if (
    expectedVersion !== undefined &&
    targetInvite.version !== expectedVersion
  ) {
    return {
      ok: false,
      code: "INVITE_VERSION_CONFLICT",
      message:
        "Este convite foi alterado ou utilizado por outra pessoa neste instante. Atualize e tente novamente.",
    };
  }

  const effectiveStatus = getEffectiveInviteStatus({
    invite: targetInvite,
    clubs,
    nowIso,
  });

  if (effectiveStatus === "revoked") {
    return {
      ok: false,
      code: "INVITE_REVOKED",
      message:
        "Este convite foi revogado pelo organizador. Solicite um novo link à comissão da federação.",
    };
  }

  if (effectiveStatus === "expired") {
    return {
      ok: false,
      code: "INVITE_EXPIRED",
      message:
        "O prazo de validade deste convite expirou. Peça um novo convite ao organizador.",
    };
  }

  if (effectiveStatus === "exhausted") {
    return {
      ok: false,
      code: "INVITE_EXHAUSTED",
      message:
        "Este convite atingiu o limite máximo de utilizações permitidas.",
    };
  }

  if (effectiveStatus === "club_occupied") {
    return {
      ok: false,
      code: "INVITE_CLUB_OCCUPIED",
      message: `O clube ${targetInvite.targetClubName ?? "vinculado"} já está ocupado por outro técnico.`,
    };
  }

  if (
    targetInvite.redemptions.some(
      (redemption) => redemption.memberId === member.id,
    )
  ) {
    return {
      ok: false,
      code: "ALREADY_REDEEMED_BY_MEMBER",
      message: "Você já resgatou este convite anteriormente.",
    };
  }

  let updatedClubs = [...clubs];
  let assignedClub: OnboardingClub | null = null;
  let clubAuditEntry: ClubBindingAuditEntry | null = null;

  if (targetInvite.kind === "club_locked") {
    const memberAlreadyManagesClub =
      member.currentClubId !== null ||
      clubs.some((club) => club.managerId === member.id);

    if (memberAlreadyManagesClub) {
      return {
        ok: false,
        code: "MEMBER_ALREADY_HAS_CLUB",
        message:
          "Você já comanda um clube nesta federação. Libere seu vínculo atual antes de resgatar um convite direto de clube.",
      };
    }

    const targetClub = clubs.find(
      (club) => club.id === targetInvite.targetClubId,
    );
    if (!targetClub || targetClub.managerId !== null) {
      return {
        ok: false,
        code: "INVITE_CLUB_OCCUPIED",
        message: `O clube ${targetInvite.targetClubName ?? "vinculado"} acabou de ser ocupado por outro técnico.`,
      };
    }

    const nextAssignedClub: OnboardingClub = {
      ...targetClub,
      managerId: member.id,
      managerName: member.name,
      managerUsername: member.username,
      isEconomyFrozen: false,
      version: targetClub.version + 1,
    };

    assignedClub = nextAssignedClub;

    updatedClubs = clubs.map((club) =>
      club.id === nextAssignedClub.id ? nextAssignedClub : club,
    );

    clubAuditEntry = {
      id: `audit-invite-club-${nextAssignedClub.id}-${nextAssignedClub.version}`,
      action: "club_invite_claimed",
      actorName: member.name,
      summary: `${member.name} (@${member.username}) assumiu ${nextAssignedClub.name} via convite direto ${targetInvite.code}.`,
      timestampIso: nowIso,
      clubId: nextAssignedClub.id,
    };
  } else if (targetInvite.kind === "staff") {
    clubAuditEntry = {
      id: `audit-invite-staff-${targetInvite.id}-${targetInvite.version + 1}`,
      action: "staff_invite_joined",
      actorName: member.name,
      summary: `${member.name} (@${member.username}) ingressou como ${INVITE_ROLE_LABELS[targetInvite.targetRole]} sem ocupar vaga de clube (${targetInvite.code}).`,
      timestampIso: nowIso,
      clubId: null,
    };
  }

  const redemption: FederationInviteRedemption = {
    id: `redemp-${targetInvite.id}-${targetInvite.usedCount + 1}`,
    memberId: member.id,
    memberName: member.name,
    memberUsername: member.username,
    redeemedAtIso: nowIso,
    assignedClubId: assignedClub?.id ?? null,
    assignedRole: targetInvite.targetRole,
  };

  const redeemedInvite: FederationInvite = {
    ...targetInvite,
    usedCount: targetInvite.usedCount + 1,
    redemptions: [redemption, ...targetInvite.redemptions],
    version: targetInvite.version + 1,
  };

  const updatedInvites = invites.map((item) =>
    item.id === redeemedInvite.id ? redeemedInvite : item,
  );

  const redirectTarget: RedeemInviteRedirectTarget =
    targetInvite.kind === "club_locked"
      ? "club_bound"
      : targetInvite.kind === "staff"
        ? "staff_panel"
        : "onboarding";

  const summary =
    targetInvite.kind === "club_locked" && assignedClub
      ? `${member.name} (@${member.username}) resgatou ${redeemedInvite.code} e assumiu ${assignedClub.name}.`
      : targetInvite.kind === "staff"
        ? `${member.name} (@${member.username}) ingressou como ${INVITE_ROLE_LABELS[redeemedInvite.targetRole]} via ${redeemedInvite.code}.`
        : `${member.name} (@${member.username}) filiou-se via convite geral ${redeemedInvite.code}.`;

  const inviteAuditEntry: InviteAuditEntry = {
    id: `inv-audit-redeem-${redeemedInvite.id}-${redeemedInvite.version}`,
    action: "invite_redeemed",
    actorName: member.name,
    inviteCode: redeemedInvite.code,
    summary,
    timestampIso: nowIso,
  };

  return {
    ok: true,
    updatedInvites,
    updatedClubs,
    redeemedInvite,
    assignedClub,
    assignedRole: redeemedInvite.targetRole,
    redirectTarget,
    inviteAuditEntry,
    clubAuditEntry,
  };
}
