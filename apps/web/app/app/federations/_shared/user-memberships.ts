import type {
  ClubAssignmentMode,
  OnboardingClub,
} from "./club-assignment";
import type { StoredOnboardingPatch } from "./federation-invites-store";
import type { FederationOnboardingScenario } from "../[federationId]/onboarding/_components/onboarding-mock-data";

export type UserFederationMembershipStatus =
  | "bound"
  | "staff"
  | "spectator"
  | "pending_request"
  | "waitlist"
  | "unassigned";

export type UserFederationRole =
  | "owner"
  | "admin"
  | "commissioner"
  | "member";

const ROLE_PRIORITY: Record<UserFederationRole, number> = {
  member: 0,
  commissioner: 1,
  admin: 2,
  owner: 3,
};

/**
 * Regra: FED-INV-03, T05-04 (A12-01) — Central de Convites exclusiva de `owner` e `admin`.
 * Fonte única na UI para exibir links, CTAs e preservar subrota `/invites`.
 */
export function canManageFederationInvites(
  role: UserFederationRole | null | undefined,
): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Regra: FED-MEM-09 — Identifica papéis administrativos/staff que podem operar sem clube
 * mesmo quando `allowSpectatorOrAdminWithoutClub = false`.
 */
export function isFederationStaffRole(
  role: UserFederationRole | null | undefined,
): boolean {
  return role === "owner" || role === "admin" || role === "commissioner";
}

/**
 * Regra: FED-INV-05 (A12-05) — Verifica se o membro já possui papel igual ou superior
 * ao concedido por um convite de staff (evitando tentativa de resgate sem efeito).
 */
export function hasEqualOrHigherStaffRole(
  currentRole: UserFederationRole | null | undefined,
  targetRole: UserFederationRole,
): boolean {
  if (!currentRole) return false;
  return ROLE_PRIORITY[currentRole] >= ROLE_PRIORITY[targetRole];
}

export type FederationMarketWindowStatus = "open" | "closing_soon" | "closed";

export interface ClubNextMatchPreview {
  opponentName: string;
  opponentAbbreviation: string;
  competitionName: string;
  kickoffLabel: string;
  isHome: boolean;
}

export interface UserFederationMembership {
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  federationCoverImage?: string;
  formatLabel: string;
  seasonLabel: string;
  patchLabel: string;
  organizerName: string;
  policyMode: ClubAssignmentMode;
  status: UserFederationMembershipStatus;
  role: UserFederationRole;
  club: OnboardingClub | null;
  bindingOrigin:
    | "self_pick"
    | "admin_assign"
    | "club_draw"
    | "club_invite"
    | null;
  waitlistPosition: number | null;
  pendingPreferencesCount: number;
  marketStatus: FederationMarketWindowStatus;
  nextMatch: ClubNextMatchPreview | null;
  isLiveDraftPending: boolean;
  isDeployedFromWizard: boolean;
}

export type MembershipFilterKey =
  | "all"
  | "bound"
  | "staff_or_admin"
  | "pending";

export const MEMBERSHIP_STATUS_LABELS: Record<
  UserFederationMembershipStatus,
  string
> = {
  bound: "Clube Ativo",
  staff: "Staff / Gestão",
  spectator: "Espectador (Leitura)",
  pending_request: "Aguardando Aprovação",
  waitlist: "Fila de Espera",
  unassigned: "Sem Clube",
};

export const MEMBERSHIP_ROLE_LABELS: Record<UserFederationRole, string> = {
  owner: "Organizador",
  admin: "Administrador",
  commissioner: "Comissário",
  member: "Técnico",
};

export const MARKET_STATUS_LABELS: Record<
  FederationMarketWindowStatus,
  string
> = {
  open: "Mercado: Aberto",
  closing_soon: "Mercado: Encerrando",
  closed: "Mercado: Fechado",
};

export const MARKET_STATUS_SHORT_LABELS: Record<
  FederationMarketWindowStatus,
  string
> = {
  open: "Aberto",
  closing_soon: "Encerrando",
  closed: "Fechado",
};

export const ACTIVE_FEDERATION_STORAGE_KEY = "the-legacy:active-federation:v1";
export const USER_MEMBERSHIPS_UPDATED_EVENT =
  "the-legacy:user-memberships-updated";

const RESERVED_FEDERATION_SEGMENTS = new Set(["new", "join"]);

export function extractFederationIdFromPathname(
  pathname: string,
): string | null {
  const cleanPath = pathname.split(/[?#]/)[0] ?? "";
  const federationMatch = /^\/app\/federations\/([^/]+)(?:\/|$)/.exec(
    cleanPath,
  );
  if (federationMatch?.[1]) {
    const candidate = federationMatch[1];
    if (!RESERVED_FEDERATION_SEGMENTS.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

export type FederationSwitchNavigationMode =
  | "dashboard"
  | "preserve_subroute"
  | "none";

export function resolveTargetHrefForSwitch(
  federationId: string,
  currentPathname: string,
  mode: FederationSwitchNavigationMode,
  options?: { targetRole?: UserFederationRole | null },
): string | null {
  if (mode === "none") return null;
  if (mode === "dashboard") {
    return "/app";
  }

  const cleanPath = currentPathname.split(/[?#]/)[0] ?? "";
  if (cleanPath === "/app") {
    return null;
  }

  const fedSegment = /^\/app\/federations\/([^/]+)(?:\/|$)/.exec(cleanPath)?.[1];
  if (fedSegment && RESERVED_FEDERATION_SEGMENTS.has(fedSegment)) {
    return "/app";
  }

  if (/^\/app\/federations\/[^/]+\/market(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/market`;
  }

  if (/^\/app\/federations\/[^/]+\/draft(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/draft`;
  }
  const standingsMatch =
    /^\/app\/federations\/[^/]+\/standings(?:\/([^/]+))?(?:\/|$)/.exec(
      cleanPath,
    );
  if (standingsMatch) {
    const subRanking = standingsMatch[1];
    return subRanking
      ? `/app/federations/${federationId}/standings/${subRanking}`
      : `/app/federations/${federationId}/standings`;
  }
  if (/^\/app\/federations\/[^/]+\/squad(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/squad`;
  }
  if (/^\/app\/federations\/[^/]+\/training(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/training`;
  }
  if (/^\/app\/federations\/[^/]+\/matches(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/matches`;
  }
  if (/^\/app\/federations\/[^/]+\/finances(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/finances`;
  }
  if (/^\/app\/federations\/[^/]+\/onboarding(?:\/|$)/.test(cleanPath)) {
    return `/app/federations/${federationId}/onboarding`;
  }
  if (/^\/app\/federations\/[^/]+\/invites(?:\/|$)/.test(cleanPath)) {
    // Regra: FED-INV-03, T05-04 — não preserva `/invites` se o usuário não for owner/admin no destino
    if (
      options?.targetRole !== undefined &&
      !canManageFederationInvites(options.targetRole)
    ) {
      return "/app";
    }
    return `/app/federations/${federationId}/invites`;
  }

  return "/app";
}

export function resolveActiveMembership(params: {
  memberships: readonly UserFederationMembership[];
  selectedFederationId: string | null;
  pathname: string;
}): UserFederationMembership | null {
  const { memberships, selectedFederationId, pathname } = params;
  if (memberships.length === 0) return null;

  const routeFederationId = extractFederationIdFromPathname(pathname);
  if (routeFederationId) {
    const fromRoute = memberships.find(
      (item) => item.federationId === routeFederationId,
    );
    if (fromRoute) return fromRoute;
  }

  if (selectedFederationId) {
    const fromSelection = memberships.find(
      (item) => item.federationId === selectedFederationId,
    );
    if (fromSelection) return fromSelection;
  }

  return (
    memberships.find((item) => item.status === "bound") ??
    memberships[0] ??
    null
  );
}

export function filterUserMemberships(
  memberships: readonly UserFederationMembership[],
  filter: MembershipFilterKey,
  searchQuery: string,
): UserFederationMembership[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return memberships.filter((item) => {
    if (filter === "bound" && item.status !== "bound") {
      return false;
    }
    if (
      filter === "staff_or_admin" &&
      item.role === "member" &&
      item.status !== "staff"
    ) {
      return false;
    }
    if (
      filter === "pending" &&
      item.status !== "pending_request" &&
      item.status !== "waitlist" &&
      item.status !== "unassigned"
    ) {
      return false;
    }

    if (!normalizedQuery) return true;

    return (
      item.federationName.toLowerCase().includes(normalizedQuery) ||
      item.seasonLabel.toLowerCase().includes(normalizedQuery) ||
      item.patchLabel.toLowerCase().includes(normalizedQuery) ||
      (item.club?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
      (item.club?.abbreviation.toLowerCase().includes(normalizedQuery) ??
        false) ||
      (item.club?.divisionName.toLowerCase().includes(normalizedQuery) ?? false)
    );
  });
}

export interface CurrencyBudgetTotal {
  currencySymbol: string;
  totalBudget: number;
}

export interface PortfolioSummary {
  totalFederations: number;
  boundClubsCount: number;
  staffOrOrganizerCount: number;
  pendingCount: number;
  combinedBudget: number;
  primaryCurrencySymbol: string;
  budgetsByCurrency: CurrencyBudgetTotal[];
  averageOverall: number | null;
}

export function computePortfolioSummary(
  memberships: readonly UserFederationMembership[],
): PortfolioSummary {
  let boundClubsCount = 0;
  let staffOrOrganizerCount = 0;
  let pendingCount = 0;
  let combinedBudget = 0;
  let primaryCurrencySymbol = "€";
  let ovrSum = 0;
  let ovrCount = 0;
  const totalsByCurrency = new Map<string, number>();

  for (const membership of memberships) {
    if (membership.status === "bound" && membership.club) {
      boundClubsCount += 1;
      const currency = membership.club.currencySymbol || "€";
      if (boundClubsCount === 1) {
        primaryCurrencySymbol = currency;
      }
      combinedBudget += membership.club.budget;
      totalsByCurrency.set(
        currency,
        (totalsByCurrency.get(currency) ?? 0) + membership.club.budget,
      );
      if (membership.club.averageOvr !== null) {
        ovrSum += membership.club.averageOvr;
        ovrCount += 1;
      }
    }

    if (membership.role !== "member" || membership.status === "staff") {
      staffOrOrganizerCount += 1;
    }

    if (
      membership.status === "pending_request" ||
      membership.status === "waitlist" ||
      membership.status === "unassigned"
    ) {
      pendingCount += 1;
    }
  }

  const budgetsByCurrency: CurrencyBudgetTotal[] = Array.from(
    totalsByCurrency.entries(),
  ).map(([currencySymbol, totalBudget]) => ({
    currencySymbol,
    totalBudget,
  }));

  return {
    totalFederations: memberships.length,
    boundClubsCount,
    staffOrOrganizerCount,
    pendingCount,
    combinedBudget,
    primaryCurrencySymbol,
    budgetsByCurrency,
    averageOverall:
      ovrCount > 0 ? Number((ovrSum / ovrCount).toFixed(1)) : null,
  };
}

export const NEXT_MATCH_KICKOFF_SLOTS = [
  "Hoje • 21:00",
  "Amanhã • 20:30",
  "Sáb • 19:00",
  "Dom • 21:30",
] as const;

export function deriveKickoffLabelForMatch(
  clubName: string,
  opponentName: string,
  roundOffset = 0,
): string {
  const seedNum = clubName.length + opponentName.length + roundOffset;
  return (
    NEXT_MATCH_KICKOFF_SLOTS[seedNum % NEXT_MATCH_KICKOFF_SLOTS.length] ??
    "Hoje • 21:00"
  );
}

function deriveNextMatchForClub(
  club: OnboardingClub,
  allClubs: readonly OnboardingClub[],
): ClubNextMatchPreview | null {
  const rivals = allClubs.filter(
    (candidate) =>
      candidate.id !== club.id && candidate.divisionId === club.divisionId,
  );
  const opponent =
    rivals[0] ?? allClubs.find((candidate) => candidate.id !== club.id) ?? null;

  if (!opponent) return null;

  const seedNum = club.name.length + opponent.name.length;

  return {
    opponentName: opponent.name,
    opponentAbbreviation: opponent.abbreviation,
    competitionName: club.divisionName,
    kickoffLabel: deriveKickoffLabelForMatch(club.name, opponent.name, 0),
    isHome: seedNum % 2 === 0,
  };
}

function deriveMarketStatus(
  scenario: FederationOnboardingScenario,
  club: OnboardingClub | null,
): FederationMarketWindowStatus {
  if (club?.isEconomyFrozen) return "closed";
  if (scenario.isLiveDraftPending) return "closed";
  if (scenario.federationId === "5") return "closing_soon";
  return "open";
}

export function buildMembershipFromScenarioAndPatch(params: {
  scenario: FederationOnboardingScenario;
  patch: StoredOnboardingPatch | null;
  isDeployedFromWizard?: boolean;
}): UserFederationMembership | null {
  const { scenario, patch, isDeployedFromWizard = false } = params;

  const liveClubs =
    patch && patch.clubs.length > 0 ? patch.clubs : scenario.clubs;
  const currentUserId = scenario.currentUser.id;

  const effectiveClubId = patch
    ? patch.currentMemberClubId
    : scenario.initialMemberClubId;
  const boundClub = effectiveClubId
    ? (liveClubs.find((club) => club.id === effectiveClubId) ?? null)
    : null;

  const effectiveBindingOrigin = patch
    ? (patch.bindingOrigin ?? null)
    : (scenario.initialBindingOrigin ?? null);

  const grantedStaffRole = patch?.grantedStaffRole ?? null;
  const enteredWithoutClub = patch
    ? patch.enteredWithoutClub
    : scenario.initialEnteredWithoutClub;

  const preferenceRequests =
    patch?.preferenceRequests ?? scenario.preferenceRequests;
  const pendingRequest =
    preferenceRequests.find(
      (req) => req.memberId === currentUserId && req.status === "pending",
    ) ?? null;

  const waitlist = patch?.waitlist ?? scenario.waitlist;
  const waitlistEntry =
    waitlist.find((entry) => entry.memberId === currentUserId) ?? null;

  const role: UserFederationRole = isDeployedFromWizard
    ? "owner"
    : grantedStaffRole
      ? grantedStaffRole
      : (scenario.initialUserRole ?? "member");

  let status: UserFederationMembershipStatus | null = null;
  if (boundClub) {
    status = "bound";
  } else if (role !== "member") {
    status = "staff";
  } else if (pendingRequest) {
    status = "pending_request";
  } else if (waitlistEntry) {
    status = "waitlist";
  } else if (enteredWithoutClub) {
    status = "unassigned";
  }

  if (!status) {
    return null;
  }

  return {
    federationId: scenario.federationId,
    federationName: scenario.federationName,
    federationSlug: scenario.slug,
    federationLogo: scenario.logo,
    federationCoverImage: scenario.coverImage,
    formatLabel: scenario.formatLabel ?? "Master Liga",
    seasonLabel: scenario.seasonLabel,
    patchLabel: scenario.patchLabel,
    organizerName: scenario.organizerName,
    policyMode: scenario.policy.mode,
    status,
    role,
    club: boundClub,
    bindingOrigin: effectiveBindingOrigin,
    waitlistPosition: waitlistEntry?.position ?? null,
    pendingPreferencesCount: pendingRequest
      ? pendingRequest.anyAvailableClub
        ? 0
        : pendingRequest.preferredClubIds.length
      : 0,
    marketStatus: deriveMarketStatus(scenario, boundClub),
    nextMatch:
      boundClub && !scenario.isLiveDraftPending
        ? deriveNextMatchForClub(boundClub, liveClubs)
        : null,
    isLiveDraftPending: scenario.isLiveDraftPending,
    isDeployedFromWizard,
  };
}
