import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canManageFederationInvites,
  computePortfolioSummary,
  extractFederationIdFromPathname,
  filterUserMemberships,
  hasEqualOrHigherStaffRole,
  hasPendingClubAction,
  isFederationStaffRole,
  resolveActiveMembership,
  resolveTargetHrefForSwitch,
  type UserFederationMembership,
} from "./user-memberships";

function makeMembership(
  overrides?: Partial<UserFederationMembership>,
): UserFederationMembership {
  return {
    memberId: "mem-1",
    federationId: "fed-1",
    federationName: "Master Liga Brasil",
    federationSlug: "master-liga-brasil",
    timezone: "America/Sao_Paulo",
    formatLabel: "Master Liga",
    seasonLabel: "Temporada 14",
    seasonStatus: "active",
    patchLabel: "MLB Patch",
    organizerName: "Comissão MLB",
    policyMode: "self_pick",
    status: "bound",
    role: "member",
    club: {
      id: "mil",
      name: "AC Milan",
      abbreviation: "MIL",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 120_000_000,
      availableBalance: 110_000_000,
      escrowReserved: 10_000_000,
      currencySymbol: "€",
      averageOvr: 84.2,
      squadCount: 20,
      highlightPlayers: [],
      standing: {
        position: 3,
        played: 10,
        points: 22,
        wins: 7,
        draws: 1,
        losses: 2,
      },
      isEconomyFrozen: false,
      managerId: "mem-1",
      managerName: "Você (Técnico)",
      managerUsername: "voce_pes6",
      version: 2,
    },
    bindingOrigin: "self_pick",
    waitlistPosition: null,
    hasPendingClubPreference: false,
    pendingPreferencesCount: 0,
    adminPendingActionsCount: 0,
    marketStatus: "open",
    nextMatch: null,
    isLiveDraftPending: false,
    ...overrides,
  };
}

describe("extractFederationIdFromPathname", () => {
  it("extracts federation IDs from federation routes while ignoring reserved segments", () => {
    assert.equal(extractFederationIdFromPathname("/app/federations/3"), "3");
    assert.equal(
      extractFederationIdFromPathname("/app/federations/fed-mlb-1a2b/onboarding"),
      "fed-mlb-1a2b",
    );
    assert.equal(
      extractFederationIdFromPathname("/app/federations/5/invites?tab=all"),
      "5",
    );
    assert.equal(
      extractFederationIdFromPathname("/app/federations/3/market"),
      "3",
    );
    assert.equal(extractFederationIdFromPathname("/app/federations/new"), null);
    assert.equal(
      extractFederationIdFromPathname("/app/federations/join/LGCY-MLB1-G202"),
      null,
    );
    assert.equal(
      extractFederationIdFromPathname("/app/federations/new/setup"),
      null,
    );
    assert.equal(extractFederationIdFromPathname("/app"), null);
    assert.equal(extractFederationIdFromPathname("/app/my-federations"), null);
  });
});

describe("resolveTargetHrefForSwitch", () => {
  it("keeps /app in-place, routes portfolio/explore to /app, and preserves standalone federation pages", () => {
    assert.equal(
      resolveTargetHrefForSwitch("5", "/app", "preserve_subroute"),
      null,
    );
    assert.equal(
      resolveTargetHrefForSwitch("5", "/app/my-federations", "preserve_subroute"),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch("5", "/app/federations", "preserve_subroute"),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/draft",
        "preserve_subroute",
      ),
      "/app/federations/5/draft",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/standings",
        "preserve_subroute",
      ),
      "/app/federations/5/standings",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/standings/scorers",
        "preserve_subroute",
      ),
      "/app/federations/5/standings/scorers",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/squad",
        "preserve_subroute",
      ),
      "/app/federations/5/squad",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/training",
        "preserve_subroute",
      ),
      "/app/federations/5/training",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/matches",
        "preserve_subroute",
      ),
      "/app/federations/5/matches",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/finances",
        "preserve_subroute",
      ),
      "/app/federations/5/finances",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/new/finances",
        "preserve_subroute",
      ),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/join/LGCY-MLB1-G202",
        "preserve_subroute",
      ),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/onboarding",
        "preserve_subroute",
      ),
      "/app/federations/5/onboarding",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/invites",
        "preserve_subroute",
        { targetRole: "owner" },
      ),
      "/app/federations/5/invites",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/invites",
        "preserve_subroute",
        { targetRole: "admin" },
      ),
      "/app/federations/5/invites",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/invites",
        "preserve_subroute",
        { targetRole: "commissioner" },
      ),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/invites",
        "preserve_subroute",
        { targetRole: "member" },
      ),
      "/app",
    );
    assert.equal(
      resolveTargetHrefForSwitch(
        "5",
        "/app/federations/3/market",
        "preserve_subroute",
      ),
      "/app/federations/5/market",
    );
    assert.equal(
      resolveTargetHrefForSwitch("5", "/app/my-federations", "dashboard"),
      "/app",
    );
    assert.equal(resolveTargetHrefForSwitch("5", "/app", "none"), null);
  });

  it("FED-INV-03 / FED-INV-05 / T05-04: helpers de RBAC restringem gestão de convites a owner/admin e comparam hierarquia de staff", () => {
    assert.equal(canManageFederationInvites("owner"), true);
    assert.equal(canManageFederationInvites("admin"), true);
    assert.equal(canManageFederationInvites("commissioner"), false);
    assert.equal(canManageFederationInvites("member"), false);
    assert.equal(canManageFederationInvites(null), false);

    assert.equal(isFederationStaffRole("owner"), true);
    assert.equal(isFederationStaffRole("admin"), true);
    assert.equal(isFederationStaffRole("commissioner"), true);
    assert.equal(isFederationStaffRole("member"), false);

    assert.equal(hasEqualOrHigherStaffRole("owner", "admin"), true);
    assert.equal(hasEqualOrHigherStaffRole("admin", "admin"), true);
    assert.equal(hasEqualOrHigherStaffRole("admin", "commissioner"), true);
    assert.equal(hasEqualOrHigherStaffRole("commissioner", "commissioner"), true);
    assert.equal(hasEqualOrHigherStaffRole("commissioner", "admin"), false);
    assert.equal(hasEqualOrHigherStaffRole("member", "commissioner"), false);
  });
});

describe("resolveActiveMembership, hasPendingClubAction & portfolio summary", () => {
  it("resolves active membership prioritizing route over selected id over bound fallback", () => {
    const mWaitlist = makeMembership({
      federationId: "1",
      status: "waitlist",
      club: null,
    });
    const mBound = makeMembership({
      federationId: "3",
      status: "bound",
    });
    const mOwner = makeMembership({
      federationId: "5",
      federationName: "Liga Firebird",
      role: "owner",
      status: "staff",
      club: null,
    });

    const memberships = [mWaitlist, mBound, mOwner];

    assert.equal(
      resolveActiveMembership({
        memberships,
        selectedFederationId: "3",
        pathname: "/app/federations/5/invites",
      })?.federationId,
      "5",
    );

    assert.equal(
      resolveActiveMembership({
        memberships,
        selectedFederationId: "5",
        pathname: "/app",
      })?.federationId,
      "5",
    );

    assert.equal(
      resolveActiveMembership({
        memberships,
        selectedFederationId: "unknown",
        pathname: "/app",
      })?.federationId,
      "3",
    );

    assert.equal(
      resolveActiveMembership({
        memberships: [],
        selectedFederationId: "3",
        pathname: "/app",
      }),
      null,
    );
  });

  it("A02-09 / A02-14: identifica pendências reais (waitlist, unassigned, hasPendingClubPreference) e filtra sem acento", () => {
    const mBound = makeMembership({
      federationId: "3",
      federationName: "Federação Clássica",
    });
    const mPrefPending = makeMembership({
      federationId: "6",
      federationName: "FSAP",
      status: "bound",
      hasPendingClubPreference: true,
      pendingPreferencesCount: 1,
    });
    const mUnassigned = makeMembership({
      federationId: "7",
      federationName: "Liga Nova",
      status: "unassigned",
      club: null,
    });
    const mCommissioner = makeMembership({
      federationId: "8",
      federationName: "Copa Árbitros",
      role: "commissioner",
      status: "staff",
      club: null,
      adminPendingActionsCount: 5,
    });

    assert.equal(hasPendingClubAction(mBound), false);
    assert.equal(hasPendingClubAction(mPrefPending), true);
    assert.equal(hasPendingClubAction(mUnassigned), true);
    assert.equal(hasPendingClubAction(mCommissioner), false);

    const all = [mBound, mPrefPending, mUnassigned, mCommissioner];
    assert.deepEqual(
      filterUserMemberships(all, "pending", "").map((m) => m.federationId),
      ["6", "7"],
    );
    assert.deepEqual(
      filterUserMemberships(all, "all", "federacao classica").map(
        (m) => m.federationId,
      ),
      ["3"],
    );
    assert.deepEqual(
      filterUserMemberships(all, "staff_or_admin", "").map(
        (m) => m.federationId,
      ),
      ["8"],
    );
  });

  it("FIN-LED-05 / A02-14: calcula portfólio multi-moeda incluindo saldos negativos, pendingJoinRequests e pendências apenas de owner/admin", () => {
    const mBoundPositive = makeMembership({
      federationId: "3",
      club: {
        ...makeMembership().club!,
        id: "mil",
        budget: 120_000_000,
        currencySymbol: "€",
        averageOvr: 84.2,
      },
    });
    const mOwnerNegative = makeMembership({
      federationId: "5",
      role: "owner",
      adminPendingActionsCount: 3,
      club: {
        ...makeMembership().club!,
        id: "juv",
        name: "Juventus",
        abbreviation: "JUV",
        budget: -20_000_000,
        currencySymbol: "€",
        averageOvr: 82.0,
      },
    });
    const mCommissioner = makeMembership({
      federationId: "6",
      role: "commissioner",
      status: "staff",
      club: null,
      adminPendingActionsCount: 9, // commissioner não deve somar no adminPendingActionsTotal
    });
    const mBrl = makeMembership({
      federationId: "7",
      role: "admin",
      adminPendingActionsCount: 2,
      club: {
        ...makeMembership().club!,
        id: "fla",
        name: "Flamengo",
        abbreviation: "FLA",
        budget: 50_000_000,
        currencySymbol: "R$",
        averageOvr: null,
      },
    });

    const summary = computePortfolioSummary(
      [mBoundPositive, mOwnerNegative, mCommissioner, mBrl],
      2,
    );

    assert.equal(summary.totalFederations, 4);
    assert.equal(summary.boundClubsCount, 3);
    assert.equal(summary.staffOrOrganizerCount, 3);
    assert.equal(summary.pendingCount, 2);
    assert.equal(summary.adminPendingActionsTotal, 5);
    assert.equal(summary.combinedBudget, 150_000_000);
    assert.deepEqual(summary.budgetsByCurrency, [
      { currencySymbol: "€", totalBudget: 100_000_000 },
      { currencySymbol: "R$", totalBudget: 50_000_000 },
    ]);
    assert.equal(summary.averageOverall, 83.1);
  });
});
