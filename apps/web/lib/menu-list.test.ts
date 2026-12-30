import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UserFederationMembership } from "../app/app/federations/_shared/user-memberships";
import { getMenuList } from "./menu-list";

function createMembership(
  overrides?: Partial<UserFederationMembership>,
): UserFederationMembership {
  return {
    memberId: "mem-1",
    federationId: "5",
    federationName: "Liga Firebird Europeia",
    federationSlug: "liga-firebird-europeia",
    timezone: "America/Sao_Paulo",
    formatLabel: "Pontos Corridos",
    seasonLabel: "Temporada 05",
    seasonStatus: "active",
    patchLabel: "Firebird Patch",
    organizerName: "Liga Firebird",
    policyMode: "self_pick",
    status: "bound",
    role: "member",
    club: null,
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

describe("getMenuList", () => {
  it("keeps all standalone federation pages in the club sidebar with proper URLs and active states", () => {
    const member = createMembership({ role: "member" });
    const { navClub } = getMenuList(
      "/app/federations/5/standings/scorers",
      member,
      2,
    );

    const urls = navClub.map((item) => item.url);
    assert.deepEqual(urls, [
      "/app",
      "/app/federations/5/draft",
      "/app/federations/5/standings",
      "/app/federations/5/squad",
      "/app/federations/5/training",
      "/app/federations/5/matches",
      "/app/federations/5/market",
      "/app/federations/5/finances",
      "/app/federations/5/onboarding",
    ]);

    const draftItemDefault = navClub.find(
      (item) => item.url === "/app/federations/5/draft",
    );
    assert.ok(draftItemDefault);
    assert.equal(draftItemDefault.badge, undefined);

    const draftPendingNav = getMenuList(
      "/app/federations/5/draft",
      createMembership({ role: "member", isLiveDraftPending: true }),
      2,
    ).navClub.find((item) => item.url === "/app/federations/5/draft");
    assert.ok(draftPendingNav);
    assert.equal(draftPendingNav.isActive, true);
    assert.equal(draftPendingNav.badge, "AO VIVO");

    const standingsItem = navClub.find(
      (item) => item.url === "/app/federations/5/standings",
    );
    assert.ok(standingsItem);
    assert.equal(standingsItem.isActive, true);

    const trainingActive = getMenuList(
      "/app/federations/5/training/skills",
      member,
      2,
    ).navClub.find((item) => item.url === "/app/federations/5/training");
    assert.ok(trainingActive);
    assert.equal(trainingActive.title, "Treinos");
    assert.equal(trainingActive.isActive, true);
  });

  it("FED-INV-03 / T05-04 / A02-09: exibe Convites e badge de pendências administrativas apenas para owner e admin (com teto 99+)", () => {
    const owner = createMembership({
      role: "owner",
      adminPendingActionsCount: 4,
    });
    const withOwner = getMenuList("/app/federations/5/invites", owner, 1);
    const ownerInvitesItem = withOwner.navClub.find(
      (item) => item.url === "/app/federations/5/invites",
    );
    assert.ok(ownerInvitesItem);
    assert.equal(ownerInvitesItem.isActive, true);

    const ownerOnboardingItem = withOwner.navClub.find(
      (item) => item.url === "/app/federations/5/onboarding",
    );
    assert.equal(ownerOnboardingItem?.badge, "4");

    const adminOverflow = createMembership({
      role: "admin",
      adminPendingActionsCount: 150,
    });
    const withAdmin = getMenuList("/app/federations/5/invites", adminOverflow, 1);
    assert.ok(
      withAdmin.navClub.some(
        (item) => item.url === "/app/federations/5/invites",
      ),
    );
    assert.equal(
      withAdmin.navClub.find(
        (item) => item.url === "/app/federations/5/onboarding",
      )?.badge,
      "99+",
    );

    const commissioner = createMembership({
      role: "commissioner",
      adminPendingActionsCount: 12,
    });
    const withCommissioner = getMenuList(
      "/app/federations/5/onboarding",
      commissioner,
      1,
    );
    assert.equal(
      withCommissioner.navClub.some(
        (item) => item.url === "/app/federations/5/invites",
      ),
      false,
    );
    assert.equal(
      withCommissioner.navClub.find(
        (item) => item.url === "/app/federations/5/onboarding",
      )?.badge,
      undefined,
    );

    const member = createMembership({
      role: "member",
      adminPendingActionsCount: 5,
    });
    const withMember = getMenuList("/app/federations/5/onboarding", member, 1);
    assert.equal(
      withMember.navClub.some(
        (item) => item.url === "/app/federations/5/invites",
      ),
      false,
    );
    assert.equal(
      withMember.navClub.find(
        (item) => item.url === "/app/federations/5/onboarding",
      )?.badge,
      undefined,
    );

    const withoutMembership = getMenuList("/app/federations", null, 0);
    assert.equal(withoutMembership.navClub.length, 0);
  });
});
