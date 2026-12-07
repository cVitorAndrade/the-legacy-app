import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UserFederationMembership } from "../app/app/federations/_shared/user-memberships";
import { getMenuList } from "./menu-list";

function createMembership(
  overrides?: Partial<UserFederationMembership>,
): UserFederationMembership {
  return {
    federationId: "5",
    federationName: "Liga Firebird Europeia",
    federationSlug: "liga-firebird-europeia",
    formatLabel: "Pontos Corridos",
    seasonLabel: "Temporada 05",
    patchLabel: "Firebird Patch",
    organizerName: "Liga Firebird",
    policyMode: "self_pick",
    status: "bound",
    role: "member",
    club: null,
    bindingOrigin: "self_pick",
    waitlistPosition: null,
    pendingPreferencesCount: 0,
    marketStatus: "open",
    nextMatch: null,
    isLiveDraftPending: false,
    isDeployedFromWizard: false,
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

  it("includes Invites entry for organizer/staff roles and omits club nav without active membership", () => {
    const owner = createMembership({ role: "owner" });
    const withOwner = getMenuList("/app/federations/5/invites", owner, 1);
    const invitesItem = withOwner.navClub.find(
      (item) => item.url === "/app/federations/5/invites",
    );
    assert.ok(invitesItem);
    assert.equal(invitesItem.isActive, true);

    const withoutMembership = getMenuList("/app/federations", null, 0);
    assert.equal(withoutMembership.navClub.length, 0);
  });
});
