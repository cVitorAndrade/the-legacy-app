import type { OnboardingClub } from "./club-assignment";
import type { UserFederationRole } from "./user-memberships";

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

export function buildInviteSharePath(code: string): string {
  return `/app/federations/join/${encodeURIComponent(normalizeInviteCode(code))}`;
}

export function getEffectiveInviteStatus(params: {
  invite: Pick<
    FederationInvite,
    | "kind"
    | "targetClubId"
    | "maxUses"
    | "usedCount"
    | "expiresAtIso"
    | "revokedAtIso"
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
    if (
      Number.isFinite(expiresMs) &&
      Number.isFinite(nowMs) &&
      expiresMs <= nowMs
    ) {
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

// Regra: FED-INV-01 / A12-15 — mantém apenas tipos, labels, formatadores e validação pura alinhada à API.
// Criação, rotação, revogação e resgate são executados exclusivamente no backend.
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
