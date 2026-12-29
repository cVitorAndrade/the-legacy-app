import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultClubAssignmentPolicy } from "./club-assignment";
import type { FederationOnboardingScenario } from "../[federationId]/onboarding/_components/onboarding-mock-data";
import {
  buildMembershipFromScenarioAndPatch,
  canManageFederationInvites,
  computePortfolioSummary,
  extractFederationIdFromPathname,
  filterUserMemberships,
  hasEqualOrHigherStaffRole,
  isFederationStaffRole,
  resolveActiveMembership,
  resolveTargetHrefForSwitch,
  type UserFederationMembership,
} from "./user-memberships";

function createSampleScenario(
  overrides?: Partial<FederationOnboardingScenario>,
): FederationOnboardingScenario {
  return {
    federationId: "fed-1",
    federationName: "Master Liga Brasil",
    slug: "master-liga-brasil",
    formatLabel: "Master Liga",
    seasonLabel: "Temporada 14",
    patchLabel: "MLB Patch",
    organizerName: "Comissão MLB",
    admissionStatus: "open",
    isMidSeason: true,
    isPreDrawnRoster: false,
    isLiveDraftPending: false,
    currencySymbol: "€",
    policy: createDefaultClubAssignmentPolicy(),
    divisions: [
      {
        id: "div-1",
        name: "Série A Elite",
        acronym: "SAE",
        divisionLevel: 1,
        color: "#9cff93",
        clubsCount: 2,
      },
    ],
    clubs: [
      {
        id: "mil",
        name: "AC Milan",
        abbreviation: "MIL",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A Elite",
        divisionLevel: 1,
        budget: 120_000_000,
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
        managerId: "user-current",
        managerName: "Você (Técnico)",
        managerUsername: "voce_pes6",
        version: 2,
      },
      {
        id: "rma",
        name: "Real Madrid",
        abbreviation: "RMA",
        logoUrl: "",
        divisionId: "div-1",
        divisionName: "Série A Elite",
        divisionLevel: 1,
        budget: 140_000_000,
        currencySymbol: "€",
        averageOvr: 85.0,
        squadCount: 20,
        highlightPlayers: [],
        standing: null,
        isEconomyFrozen: false,
        managerId: "mgr-1",
        managerName: "Carlos",
        managerUsername: "carlos",
        version: 2,
      },
    ],
    drawSeed: "CLUBS-2026-01",
    drawParticipants: [],
    preferenceRequests: [],
    waitlist: [],
    auditLog: [],
    currentUser: {
      id: "user-current",
      name: "Você (Técnico)",
      username: "voce_pes6",
    },
    initialMemberClubId: "mil",
    initialBindingOrigin: "self_pick",
    initialUserRole: "member",
    initialEnteredWithoutClub: false,
    ...overrides,
  };
}

describe("extractFederationIdFromPathname", () => {
  it("extracts federation IDs from federation and league routes while ignoring reserved segments", () => {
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
    assert.equal(resolveTargetHrefForSwitch("5", "/app", "preserve_subroute"), null);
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
    assert.equal(resolveTargetHrefForSwitch("5", "/app/my-federations", "dashboard"), "/app");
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

describe("buildMembershipFromScenarioAndPatch & portfolio summary", () => {
  it("builds a bound membership, supports club release override, and detects staff role", () => {
    const scenario = createSampleScenario();
    const initial = buildMembershipFromScenarioAndPatch({
      scenario,
      patch: null,
    });

    assert.ok(initial);
    assert.equal(initial.status, "bound");
    assert.equal(initial.club?.id, "mil");
    assert.equal(initial.nextMatch?.opponentAbbreviation, "RMA");

    // Se o usuário liberou o clube em sessionStorage, patch sobrescreve o starter seed
    const afterRelease = buildMembershipFromScenarioAndPatch({
      scenario,
      patch: {
        currentMemberClubId: null,
        bindingOrigin: null,
        enteredWithoutClub: false,
        grantedStaffRole: null,
        isDrawLocked: false,
        drawSeed: "CLUBS-2026-01",
        clubs: scenario.clubs,
        preferenceRequests: [],
        drawParticipants: [],
        waitlist: [],
        auditLog: [],
      },
    });
    assert.equal(afterRelease, null);

    // Se o usuário entrou via convite de Staff sem clube
    const staffMembership = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({ initialMemberClubId: null }),
      patch: {
        currentMemberClubId: null,
        bindingOrigin: null,
        enteredWithoutClub: true,
        grantedStaffRole: "commissioner",
        isDrawLocked: false,
        drawSeed: "CLUBS-2026-01",
        clubs: scenario.clubs,
        preferenceRequests: [],
        drawParticipants: [],
        waitlist: [],
        auditLog: [],
      },
    });
    assert.ok(staffMembership);
    assert.equal(staffMembership.status, "staff");
    assert.equal(staffMembership.role, "commissioner");
    assert.equal(staffMembership.club, null);
  });

  it("resolves active membership prioritizing route over selected id over fallback", () => {
    const m1 = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({ federationId: "3" }),
      patch: null,
    })!;
    const m2 = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({
        federationId: "5",
        federationName: "Liga Firebird",
        initialUserRole: "owner",
      }),
      patch: null,
    })!;

    const memberships: UserFederationMembership[] = [m1, m2];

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
  });

  it("filters memberships and calculates multi-club portfolio summary accurately", () => {
    const mBound = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({ federationId: "3" }),
      patch: null,
    })!;
    const mOwner = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({
        federationId: "5",
        federationName: "Liga Firebird",
        initialUserRole: "owner",
        clubs: [
          {
            ...createSampleScenario().clubs[0]!,
            id: "juv",
            name: "Juventus",
            abbreviation: "JUV",
            budget: 80_000_000,
            averageOvr: 82.0,
          },
        ],
        initialMemberClubId: "juv",
      }),
      patch: null,
    })!;
    const mPending = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({
        federationId: "6",
        federationName: "FSAP",
        initialMemberClubId: null,
        preferenceRequests: [
          {
            id: "req-1",
            memberId: "user-current",
            memberName: "Você",
            memberUsername: "voce_pes6",
            preferredClubIds: ["mil"],
            anyAvailableClub: false,
            note: "",
            status: "pending",
            assignedClubId: null,
            submittedAtIso: "2026-12-01T10:00:00.000Z",
            resolvedAtIso: null,
            resolvedBy: null,
          },
        ],
      }),
      patch: null,
    })!;

    const all = [mBound, mOwner, mPending];
    const summary = computePortfolioSummary(all);

    assert.equal(summary.totalFederations, 3);
    assert.equal(summary.boundClubsCount, 2);
    assert.equal(summary.staffOrOrganizerCount, 1);
    assert.equal(summary.pendingCount, 1);
    assert.equal(summary.combinedBudget, 200_000_000);
    assert.equal(summary.budgetsByCurrency.length, 1);
    assert.equal(summary.budgetsByCurrency[0]?.currencySymbol, "€");
    assert.equal(summary.budgetsByCurrency[0]?.totalBudget, 200_000_000);
    assert.equal(summary.averageOverall, 83.1);

    // Multi-moeda: mantém totais separados por moeda
    const mBrl = buildMembershipFromScenarioAndPatch({
      scenario: createSampleScenario({
        federationId: "99",
        federationName: "Liga BRL",
        clubs: [
          {
            ...createSampleScenario().clubs[0]!,
            id: "fla",
            name: "Flamengo",
            abbreviation: "FLA",
            budget: 50_000_000,
            currencySymbol: "R$",
          },
        ],
        initialMemberClubId: "fla",
      }),
      patch: null,
    })!;
    const multiCurrencySummary = computePortfolioSummary([...all, mBrl]);
    assert.equal(multiCurrencySummary.budgetsByCurrency.length, 2);
    assert.equal(multiCurrencySummary.budgetsByCurrency[1]?.currencySymbol, "R$");
    assert.equal(multiCurrencySummary.budgetsByCurrency[1]?.totalBudget, 50_000_000);

    assert.equal(filterUserMemberships(all, "bound", "").length, 2);
    assert.equal(filterUserMemberships(all, "staff_or_admin", "").length, 1);
    assert.equal(filterUserMemberships(all, "pending", "").length, 1);
    assert.equal(filterUserMemberships(all, "all", "juventus").length, 1);
  });
});
