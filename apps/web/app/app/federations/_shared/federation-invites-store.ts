import z from "zod";
import { FEDERATIONS_MOCK_DATA } from "../_components/federation-mock-data";
import { WIZARD_STORAGE_KEYS } from "../new/_shared/wizard-steps";
import type { FederationDeployManifest } from "../new/review/_components/review-types";
import {
  buildOnboardingScenarioFromDeployManifest,
  getCatalogOnboardingScenarioById,
  type FederationOnboardingScenario,
} from "../[federationId]/onboarding/_components/onboarding-mock-data";
import {
  loadCompletedDraftSummary,
  type CompletedDraftSummarySnapshot,
} from "../[federationId]/draft/_components/draft-room-store";
import {
  CLUB_ONBOARDING_STORAGE_PREFIX,
  DEFAULT_CLUB_DRAW_SEED,
  type ClubBindingAuditEntry,
  type ClubDrawParticipant,
  type ClubPreferenceRequest,
  type OnboardingClub,
  type WaitlistEntry,
} from "./club-assignment";
import {
  FEDERATION_INVITES_STORAGE_PREFIX,
  FEDERATION_INVITE_INDEX_STORAGE_KEY,
  generateDeterministicInviteCode,
  normalizeInviteCode,
  type FederationInvite,
  type FederationInviteKind,
  type FederationInviteRole,
  type InviteAuditEntry,
} from "./federation-invites";

export interface PersistedFederationInvitesPayload {
  invites: FederationInvite[];
  auditLog: InviteAuditEntry[];
}

export interface DemoInviteShortcut {
  code: string;
  label: string;
  badge: string;
  federationName: string;
}

const redemptionSchema = z.object({
  id: z.string().min(1),
  memberId: z.string().min(1),
  memberName: z.string(),
  memberUsername: z.string(),
  redeemedAtIso: z.string(),
  assignedClubId: z.string().nullable(),
  assignedRole: z.enum(["member", "commissioner", "admin"]),
});

const federationInviteSchema = z.object({
  id: z.string().min(1),
  federationId: z.string().min(1),
  code: z.string().min(1),
  kind: z.enum(["general", "club_locked", "staff"]),
  label: z.string(),
  targetRole: z.enum(["member", "commissioner", "admin"]),
  targetClubId: z.string().nullable(),
  targetClubName: z.string().nullable(),
  targetClubAbbreviation: z.string().nullable(),
  targetDivisionName: z.string().nullable(),
  maxUses: z.number().int().nullable(),
  usedCount: z.number().int().min(0),
  expiresAtIso: z.string().nullable(),
  revokedAtIso: z.string().nullable(),
  revokedBy: z.string().nullable(),
  createdAtIso: z.string(),
  createdBy: z.string(),
  redemptions: z.array(redemptionSchema),
  version: z.number().int().min(1),
});

const inviteAuditEntrySchema = z.object({
  id: z.string().min(1),
  action: z.enum([
    "invite_created",
    "invite_revoked",
    "invite_rotated",
    "invite_redeemed",
  ]),
  actorName: z.string(),
  inviteCode: z.string(),
  summary: z.string(),
  timestampIso: z.string(),
});

const persistedInvitesSchema = z.object({
  invites: z.array(federationInviteSchema),
  auditLog: z.array(inviteAuditEntrySchema),
});

const inviteIndexSchema = z.record(z.string(), z.string());

const deployedEnvelopeSchema = z.object({
  receipt: z.object({
    federationId: z.string().min(1),
    federationName: z.string().min(1),
    inviteCode: z.string().min(1),
    deployedAtIso: z.string().min(1),
  }),
  manifestSnapshot: z.unknown(),
});

const SEEDED_CREATED_AT = "2026-11-28T14:00:00.000Z";
const SEEDED_FUTURE_72H = "2027-06-01T23:59:59.000Z";
const SEEDED_EXPIRED_ISO = "2026-10-01T12:00:00.000Z";

export const DEMO_INVITE_SHORTCUTS: readonly DemoInviteShortcut[] = [
  {
    code: "LGCY-MLB1-G202",
    label: "Convite Geral (MLB)",
    badge: "Geral",
    federationName: "Master Liga Brasil (MLB)",
  },
  {
    code: "LGCY-MLB1-CVAG",
    label: "Clube Direto (Vaga Livre)",
    badge: "Clube",
    federationName: "Master Liga Brasil (MLB)",
  },
  {
    code: "LGCY-MLB1-STAF",
    label: "Comissário / Staff",
    badge: "Staff",
    federationName: "Master Liga Brasil (MLB)",
  },
  {
    code: "LGCY-X1PR-G202",
    label: "Sob Aprovação (X1)",
    badge: "Geral",
    federationName: "Copa Elitária X1",
  },
  {
    code: "LGCY-MLB1-EXP0",
    label: "Convite Expirado",
    badge: "Erro",
    federationName: "Master Liga Brasil (MLB)",
  },
];

export function buildSeededInvitesForScenario(
  scenario: FederationOnboardingScenario,
  primaryInviteCodeOverride?: string,
): PersistedFederationInvitesPayload {
  const vacantClubs = scenario.clubs.filter((club) => club.managerId === null);
  const featuredVacantClub = vacantClubs[0] ?? null;

  const isMlb = scenario.federationId === "1";
  const isX1 = scenario.federationId === "2";

  const generalCode =
    primaryInviteCodeOverride ??
    (isMlb
      ? "LGCY-MLB1-G202"
      : isX1
        ? "LGCY-X1PR-G202"
        : generateDeterministicInviteCode({
            federationKey: scenario.slug || scenario.federationId,
            kind: "general",
            sequence: 1,
          }));

  const clubCode = isMlb
    ? "LGCY-MLB1-CVAG"
    : generateDeterministicInviteCode({
        federationKey: scenario.slug || scenario.federationId,
        kind: "club_locked",
        sequence: 2,
      });

  const staffCode = isMlb
    ? "LGCY-MLB1-STAF"
    : generateDeterministicInviteCode({
        federationKey: scenario.slug || scenario.federationId,
        kind: "staff",
        sequence: 3,
      });

  const invites: FederationInvite[] = [
    {
      id: `inv-${scenario.federationId}-general-1`,
      federationId: scenario.federationId,
      code: generalCode,
      kind: "general",
      label: `Convite Oficial — ${scenario.seasonLabel}`,
      targetRole: "member",
      targetClubId: null,
      targetClubName: null,
      targetClubAbbreviation: null,
      targetDivisionName: null,
      maxUses: null,
      usedCount: 2,
      expiresAtIso: null,
      revokedAtIso: null,
      revokedBy: null,
      createdAtIso: SEEDED_CREATED_AT,
      createdBy: scenario.organizerName,
      redemptions: [
        {
          id: `redemp-${scenario.federationId}-1`,
          memberId: "mgr-01",
          memberName: "Lucas Ferreira",
          memberUsername: "lucas_pes6",
          redeemedAtIso: "2026-11-29T18:10:00.000Z",
          assignedClubId: scenario.clubs[0]?.id ?? null,
          assignedRole: "member",
        },
        {
          id: `redemp-${scenario.federationId}-2`,
          memberId: "mgr-02",
          memberName: "Mateus Rocha",
          memberUsername: "mrocha_ml",
          redeemedAtIso: "2026-11-29T20:42:00.000Z",
          assignedClubId: scenario.clubs[1]?.id ?? null,
          assignedRole: "member",
        },
      ],
      version: 1,
    },
  ];

  if (featuredVacantClub) {
    invites.push({
      id: `inv-${scenario.federationId}-club-2`,
      federationId: scenario.federationId,
      code: clubCode,
      kind: "club_locked",
      label: `Reposição Direta — ${featuredVacantClub.name}`,
      targetRole: "member",
      targetClubId: featuredVacantClub.id,
      targetClubName: featuredVacantClub.name,
      targetClubAbbreviation: featuredVacantClub.abbreviation,
      targetDivisionName: featuredVacantClub.divisionName,
      maxUses: 1,
      usedCount: 0,
      expiresAtIso: SEEDED_FUTURE_72H,
      revokedAtIso: null,
      revokedBy: null,
      createdAtIso: "2026-11-30T11:30:00.000Z",
      createdBy: scenario.organizerName,
      redemptions: [],
      version: 1,
    });
  }

  invites.push({
    id: `inv-${scenario.federationId}-staff-3`,
    federationId: scenario.federationId,
    code: staffCode,
    kind: "staff",
    label: "Comissão Disciplinar & Arbitragem",
    targetRole: "commissioner",
    targetClubId: null,
    targetClubName: null,
    targetClubAbbreviation: null,
    targetDivisionName: null,
    maxUses: 3,
    usedCount: 1,
    expiresAtIso: SEEDED_FUTURE_72H,
    revokedAtIso: null,
    revokedBy: null,
    createdAtIso: "2026-11-30T15:00:00.000Z",
    createdBy: scenario.organizerName,
    redemptions: [
      {
        id: `redemp-${scenario.federationId}-staff-1`,
        memberId: "staff-01",
        memberName: "Henrique Dias",
        memberUsername: "hdias_arb",
        redeemedAtIso: "2026-11-30T16:15:00.000Z",
        assignedClubId: null,
        assignedRole: "commissioner",
      },
    ],
    version: 1,
  });

  if (isMlb) {
    invites.push(
      {
        id: "inv-1-expired-4",
        federationId: "1",
        code: "LGCY-MLB1-EXP0",
        kind: "general",
        label: "Lote Antigo — Pré-Inscrição",
        targetRole: "member",
        targetClubId: null,
        targetClubName: null,
        targetClubAbbreviation: null,
        targetDivisionName: null,
        maxUses: 10,
        usedCount: 4,
        expiresAtIso: SEEDED_EXPIRED_ISO,
        revokedAtIso: null,
        revokedBy: null,
        createdAtIso: "2026-09-15T10:00:00.000Z",
        createdBy: scenario.organizerName,
        redemptions: [],
        version: 1,
      },
      {
        id: "inv-1-revoked-5",
        federationId: "1",
        code: "LGCY-MLB1-REV0",
        kind: "general",
        label: "Link Discord Vazado (Revogado)",
        targetRole: "member",
        targetClubId: null,
        targetClubName: null,
        targetClubAbbreviation: null,
        targetDivisionName: null,
        maxUses: 20,
        usedCount: 2,
        expiresAtIso: null,
        revokedAtIso: "2026-11-29T22:10:00.000Z",
        revokedBy: scenario.organizerName,
        createdAtIso: "2026-11-20T09:00:00.000Z",
        createdBy: scenario.organizerName,
        redemptions: [],
        version: 2,
      },
    );
  }

  const auditLog: InviteAuditEntry[] = [
    {
      id: `inv-audit-init-${scenario.federationId}-1`,
      action: "invite_created",
      actorName: scenario.organizerName,
      inviteCode: generalCode,
      summary: `${scenario.organizerName} ativou o convite geral padrão (${generalCode}) na criação da temporada.`,
      timestampIso: SEEDED_CREATED_AT,
    },
  ];

  if (featuredVacantClub) {
    auditLog.unshift({
      id: `inv-audit-init-${scenario.federationId}-2`,
      action: "invite_created",
      actorName: scenario.organizerName,
      inviteCode: clubCode,
      summary: `${scenario.organizerName} gerou convite direto (${clubCode}) para ${featuredVacantClub.name}.`,
      timestampIso: "2026-11-30T11:30:00.000Z",
    });
  }

  return { invites, auditLog };
}

export function loadDeployedWizardScenario(): {
  federationId: string;
  inviteCode: string;
  scenario: FederationOnboardingScenario;
} | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      WIZARD_STORAGE_KEYS.deployedFederation,
    );
    if (!raw) return null;
    const parsed = deployedEnvelopeSchema.safeParse(JSON.parse(raw));
    if (
      !parsed.success ||
      !parsed.data.manifestSnapshot ||
      typeof parsed.data.manifestSnapshot !== "object"
    ) {
      return null;
    }

    const scenario = buildOnboardingScenarioFromDeployManifest(
      parsed.data.receipt.federationId,
      parsed.data.manifestSnapshot as FederationDeployManifest,
    );

    return {
      federationId: parsed.data.receipt.federationId,
      inviteCode: normalizeInviteCode(parsed.data.receipt.inviteCode),
      scenario,
    };
  } catch {
    return null;
  }
}

export function applyCompletedDraftToClubs(
  clubs: readonly OnboardingClub[],
  completed: CompletedDraftSummarySnapshot | null,
): OnboardingClub[] {
  if (!completed) return [...clubs];

  const patchByClubId = new Map(
    completed.clubs.map((entry) => [entry.clubId, entry]),
  );

  return clubs.map((club) => {
    const patch = patchByClubId.get(club.id);
    if (!patch) return club;
    return {
      ...club,
      averageOvr: patch.averageOvr,
      squadCount: patch.squadCount,
      budget: patch.remainingBudget,
      highlightPlayers:
        patch.highlightPlayers.length > 0
          ? patch.highlightPlayers
          : club.highlightPlayers,
    };
  });
}

export function applyCompletedDraftToScenario(
  scenario: FederationOnboardingScenario,
  completedOverride?: CompletedDraftSummarySnapshot | null,
): FederationOnboardingScenario {
  const completed =
    completedOverride !== undefined
      ? completedOverride
      : loadCompletedDraftSummary(scenario.federationId);
  if (!completed) return scenario;

  return {
    ...scenario,
    isLiveDraftPending: false,
    clubs: applyCompletedDraftToClubs(scenario.clubs, completed),
  };
}

export function resolveFederationScenarioClient(
  federationId: string,
  initialScenario: FederationOnboardingScenario | null,
): {
  scenario: FederationOnboardingScenario | null;
  primaryInviteCodeOverride?: string;
} {
  const deployed = loadDeployedWizardScenario();
  const deployedInviteCodeOverride =
    deployed && deployed.federationId === federationId
      ? deployed.inviteCode
      : undefined;

  if (initialScenario) {
    return {
      scenario: applyCompletedDraftToScenario(initialScenario),
      primaryInviteCodeOverride: deployedInviteCodeOverride,
    };
  }

  const catalogScenario = getCatalogOnboardingScenarioById(federationId);
  if (catalogScenario) {
    return {
      scenario: applyCompletedDraftToScenario(catalogScenario),
      primaryInviteCodeOverride: deployedInviteCodeOverride,
    };
  }

  if (deployed && deployed.federationId === federationId) {
    return {
      scenario: applyCompletedDraftToScenario(deployed.scenario),
      primaryInviteCodeOverride: deployed.inviteCode,
    };
  }

  return { scenario: null };
}

export function loadPersistedFederationInvites(
  federationId: string,
): PersistedFederationInvitesPayload | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      `${FEDERATION_INVITES_STORAGE_PREFIX}${federationId}`,
    );
    if (!raw) return null;
    const parsed = persistedInvitesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function savePersistedFederationInvites(
  federationId: string,
  payload: PersistedFederationInvitesPayload,
): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      `${FEDERATION_INVITES_STORAGE_PREFIX}${federationId}`,
      JSON.stringify(payload),
    );

    const rawIndex = window.sessionStorage.getItem(
      FEDERATION_INVITE_INDEX_STORAGE_KEY,
    );
    const parsedIndex = rawIndex
      ? inviteIndexSchema.safeParse(JSON.parse(rawIndex))
      : null;
    const nextIndex: Record<string, string> = parsedIndex?.success
      ? { ...parsedIndex.data }
      : {};

    for (const invite of payload.invites) {
      nextIndex[normalizeInviteCode(invite.code)] = federationId;
    }

    window.sessionStorage.setItem(
      FEDERATION_INVITE_INDEX_STORAGE_KEY,
      JSON.stringify(nextIndex),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}

export interface ResolvedInviteLookup {
  federationId: string;
  scenario: FederationOnboardingScenario;
  invitesPayload: PersistedFederationInvitesPayload;
  invite: FederationInvite;
}

const KNOWN_CATALOG_FEDERATION_IDS: readonly string[] =
  FEDERATIONS_MOCK_DATA.map((federation) => federation.id);

export function resolveInviteByCodeClient(
  rawCode: string,
): ResolvedInviteLookup | null {
  const normalizedCode = normalizeInviteCode(rawCode);
  if (!normalizedCode) return null;

  // 1. Procura primeiro no índice dinâmico de convites salvos na sessão
  if (typeof window !== "undefined") {
    try {
      const rawIndex = window.sessionStorage.getItem(
        FEDERATION_INVITE_INDEX_STORAGE_KEY,
      );
      if (rawIndex) {
        const parsedIndex = inviteIndexSchema.safeParse(JSON.parse(rawIndex));
        const mappedFederationId = parsedIndex.success
          ? parsedIndex.data[normalizedCode]
          : undefined;

        if (mappedFederationId) {
          const { scenario, primaryInviteCodeOverride } =
            resolveFederationScenarioClient(mappedFederationId, null);
          if (scenario) {
            const payload =
              loadPersistedFederationInvites(mappedFederationId) ??
              buildSeededInvitesForScenario(
                scenario,
                primaryInviteCodeOverride,
              );
            const matched = payload.invites.find(
              (item) => normalizeInviteCode(item.code) === normalizedCode,
            );
            if (matched) {
              return {
                federationId: mappedFederationId,
                scenario,
                invitesPayload: payload,
                invite: matched,
              };
            }
          }
        }
      }
    } catch {
      // Continua nos fallbacks determinísticos
    }
  }

  // 2. Procura na federação provisionada localmente pelo Passo 06 do Wizard
  const deployed = loadDeployedWizardScenario();
  if (deployed) {
    const resolvedDeployedScenario = applyCompletedDraftToScenario(
      deployed.scenario,
    );
    const payload =
      loadPersistedFederationInvites(deployed.federationId) ??
      buildSeededInvitesForScenario(
        resolvedDeployedScenario,
        deployed.inviteCode,
      );
    const matched = payload.invites.find(
      (item) => normalizeInviteCode(item.code) === normalizedCode,
    );
    if (matched) {
      return {
        federationId: deployed.federationId,
        scenario: resolvedDeployedScenario,
        invitesPayload: payload,
        invite: matched,
      };
    }
  }

  // 3. Procura nas federações do catálogo padrão
  for (const federationId of KNOWN_CATALOG_FEDERATION_IDS) {
    const rawScenario = getCatalogOnboardingScenarioById(federationId);
    if (!rawScenario) continue;
    const scenario = applyCompletedDraftToScenario(rawScenario);
    const payload =
      loadPersistedFederationInvites(federationId) ??
      buildSeededInvitesForScenario(scenario);
    const matched = payload.invites.find(
      (item) => normalizeInviteCode(item.code) === normalizedCode,
    );
    if (matched) {
      return {
        federationId,
        scenario,
        invitesPayload: payload,
        invite: matched,
      };
    }
  }

  return null;
}

const onboardingPatchReadSchema = z.object({
  currentMemberClubId: z.string().nullable(),
  bindingOrigin: z
    .enum(["self_pick", "admin_assign", "club_draw", "club_invite"])
    .nullable()
    .optional(),
  enteredWithoutClub: z.boolean(),
  grantedStaffRole: z.enum(["admin", "commissioner"]).nullable().optional(),
  isDrawLocked: z.boolean(),
  drawSeed: z.string(),
  clubs: z.array(z.custom<OnboardingClub>()),
  preferenceRequests: z.array(z.custom<ClubPreferenceRequest>()),
  drawParticipants: z.array(z.custom<ClubDrawParticipant>()),
  waitlist: z.array(z.custom<WaitlistEntry>()),
  auditLog: z.array(z.custom<ClubBindingAuditEntry>()),
});

export type StoredOnboardingPatch = z.infer<typeof onboardingPatchReadSchema>;

export function loadStoredOnboardingPatch(
  federationId: string,
): StoredOnboardingPatch | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(
      `${CLUB_ONBOARDING_STORAGE_PREFIX}${federationId}`,
    );
    if (!raw) return null;
    const parsed = onboardingPatchReadSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function loadLiveClubsForFederation(
  federationId: string,
  fallbackClubs: readonly OnboardingClub[],
): OnboardingClub[] {
  const stored = loadStoredOnboardingPatch(federationId);
  const completedDraft = loadCompletedDraftSummary(federationId);
  const baseClubs =
    stored && stored.clubs.length > 0 ? stored.clubs : fallbackClubs;
  return applyCompletedDraftToClubs(baseClubs, completedDraft);
}

export function applyInviteRedemptionToOnboardingStorage(params: {
  scenario: FederationOnboardingScenario;
  updatedClubs: OnboardingClub[];
  assignedClubId: string | null;
  assignedRole: FederationInviteRole;
  inviteKind: FederationInviteKind;
  clubAuditEntry: ClubBindingAuditEntry | null;
}): void {
  if (typeof window === "undefined") return;

  const {
    scenario,
    updatedClubs,
    assignedClubId,
    assignedRole,
    inviteKind,
    clubAuditEntry,
  } = params;

  const existing = loadStoredOnboardingPatch(scenario.federationId);

  const baseAuditLog = existing?.auditLog ?? scenario.auditLog;
  const nextAuditLog = clubAuditEntry
    ? [clubAuditEntry, ...baseAuditLog].slice(0, 50)
    : baseAuditLog;

  let nextMemberClubId = existing
    ? existing.currentMemberClubId
    : scenario.initialMemberClubId;
  let nextBindingOrigin = existing
    ? (existing.bindingOrigin ?? null)
    : (scenario.initialBindingOrigin ?? null);
  let nextEnteredWithoutClub = existing
    ? existing.enteredWithoutClub
    : scenario.initialEnteredWithoutClub;
  let nextGrantedStaffRole = existing?.grantedStaffRole ?? null;

  if (inviteKind === "club_locked" && assignedClubId) {
    nextMemberClubId = assignedClubId;
    nextBindingOrigin = "club_invite";
    nextEnteredWithoutClub = false;
  } else if (inviteKind === "staff") {
    nextEnteredWithoutClub = nextMemberClubId === null;
    nextGrantedStaffRole =
      assignedRole === "admin" || assignedRole === "commissioner"
        ? assignedRole
        : null;
  } else if (inviteKind === "general") {
    nextEnteredWithoutClub = nextMemberClubId === null;
  }

  const nextPatch: StoredOnboardingPatch = {
    currentMemberClubId: nextMemberClubId,
    bindingOrigin: nextBindingOrigin,
    enteredWithoutClub: nextEnteredWithoutClub,
    grantedStaffRole: nextGrantedStaffRole,
    isDrawLocked: existing?.isDrawLocked ?? false,
    drawSeed: existing?.drawSeed ?? scenario.drawSeed ?? DEFAULT_CLUB_DRAW_SEED,
    clubs: updatedClubs,
    preferenceRequests:
      existing?.preferenceRequests ?? scenario.preferenceRequests,
    drawParticipants: existing?.drawParticipants ?? scenario.drawParticipants,
    waitlist: existing?.waitlist ?? scenario.waitlist,
    auditLog: nextAuditLog,
  };

  try {
    window.sessionStorage.setItem(
      `${CLUB_ONBOARDING_STORAGE_PREFIX}${scenario.federationId}`,
      JSON.stringify(nextPatch),
    );
  } catch {
    // Ignora falha de quota em storage privado
  }
}
