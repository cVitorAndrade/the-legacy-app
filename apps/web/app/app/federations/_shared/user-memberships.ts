import {
  normalizeCatalogSearchText,
  type FederationMemberStatus,
} from "@repo/contracts";
import type {
  ClubAssignmentMode,
  ClubRosterStar,
  ClubStandingSnapshot,
} from "./club-assignment";

export type UserFederationMembershipStatus = FederationMemberStatus;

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

export interface UserFederationClubSummary {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string | null;
  divisionName: string | null;
  divisionLevel: number | null;
  budget: number;
  availableBalance?: number | null;
  escrowReserved?: number | null;
  isBudgetMasked?: boolean;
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

export interface UserFederationMembership {
  memberId?: string;
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  federationCoverImage?: string;
  timezone?: string;
  formatLabel: string;
  seasonLabel: string | null;
  seasonStatus?: string | null;
  patchLabel: string;
  organizerName: string;
  policyMode: ClubAssignmentMode;
  status: UserFederationMembershipStatus;
  role: UserFederationRole;
  club: UserFederationClubSummary | null;
  bindingOrigin:
    | "self_pick"
    | "admin_assign"
    | "club_draw"
    | "club_invite"
    | null;
  waitlistPosition: number | null;
  hasPendingClubPreference?: boolean;
  pendingPreferencesCount: number;
  adminPendingActionsCount?: number;
  marketStatus: FederationMarketWindowStatus;
  nextMatch: ClubNextMatchPreview | null;
  isLiveDraftPending: boolean;
}

export interface UserPendingJoinRequest {
  requestId: string;
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  patchLabel: string;
  organizerName: string;
  message: string | null;
  createdAtIso: string;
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
    // Regra: FED-INV-03, T05-04 (A02-13) — não preserva `/invites` se o usuário não for owner/admin no destino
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

export function hasPendingClubAction(
  membership: Pick<
    UserFederationMembership,
    "status" | "hasPendingClubPreference" | "pendingPreferencesCount"
  >,
): boolean {
  return (
    membership.status === "waitlist" ||
    membership.status === "unassigned" ||
    Boolean(membership.hasPendingClubPreference) ||
    membership.pendingPreferencesCount > 0
  );
}

export function filterUserMemberships(
  memberships: readonly UserFederationMembership[],
  filter: MembershipFilterKey,
  searchQuery: string,
): UserFederationMembership[] {
  const normalizedQuery = normalizeCatalogSearchText(searchQuery);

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
    if (filter === "pending" && !hasPendingClubAction(item)) {
      return false;
    }

    if (!normalizedQuery) return true;

    const haystack = [
      item.federationName,
      item.seasonLabel ?? "",
      item.patchLabel,
      item.club?.name ?? "",
      item.club?.abbreviation ?? "",
      item.club?.divisionName ?? "",
    ]
      .map(normalizeCatalogSearchText)
      .join(" ");

    return haystack.includes(normalizedQuery);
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
  adminPendingActionsTotal: number;
  combinedBudget: number;
  primaryCurrencySymbol: string;
  budgetsByCurrency: CurrencyBudgetTotal[];
  averageOverall: number | null;
}

export function computePortfolioSummary(
  memberships: readonly UserFederationMembership[],
  pendingJoinRequestsCount = 0,
): PortfolioSummary {
  let boundClubsCount = 0;
  let staffOrOrganizerCount = 0;
  let pendingCount = pendingJoinRequestsCount;
  let adminPendingActionsTotal = 0;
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

    if (hasPendingClubAction(membership)) {
      pendingCount += 1;
    }

    if (canManageFederationInvites(membership.role)) {
      adminPendingActionsTotal += membership.adminPendingActionsCount ?? 0;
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
    adminPendingActionsTotal,
    combinedBudget,
    primaryCurrencySymbol,
    budgetsByCurrency,
    averageOverall:
      ovrCount > 0 ? Number((ovrSum / ovrCount).toFixed(1)) : null,
  };
}
