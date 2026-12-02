import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "./club-assignment";
import {
  buildInviteSharePath,
  createFederationInvite,
  generateDeterministicInviteCode,
  getEffectiveInviteStatus,
  getInviteExpirationLabel,
  normalizeInviteCode,
  revokeFederationInvite,
  rotateFederationInvite,
  tryRedeemFederationInvite,
  validateCreateInviteInput,
} from "./federation-invites";

const NOW_ISO = "2026-12-01T18:00:00.000Z";

function createSampleClubs(): OnboardingClub[] {
  return [
    {
      id: "mil",
      name: "AC Milan",
      abbreviation: "MIL",
      logoUrl: "",
      divisionId: "div-2",
      divisionName: "Série B Acesso",
      divisionLevel: 2,
      budget: 110_000_000,
      currencySymbol: "€",
      averageOvr: 82.8,
      squadCount: 20,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: true,
      managerId: null,
      managerName: null,
      managerUsername: null,
      version: 1,
    },
    {
      id: "rma",
      name: "Real Madrid",
      abbreviation: "RMA",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 150_000_000,
      currencySymbol: "€",
      averageOvr: 84.5,
      squadCount: 20,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: false,
      managerId: "mgr-1",
      managerName: "Carlos Silva",
      managerUsername: "carlossilva",
      version: 2,
    },
  ];
}

describe("normalizeInviteCode & deterministic code generation", () => {
  it("normalizes bare codes and extracts codes from full invite URLs", () => {
    assert.equal(normalizeInviteCode("  lgcy-mlb1-g202  "), "LGCY-MLB1-G202");
    assert.equal(
      normalizeInviteCode(
        "https://thelegacy.gg/app/federations/join/lgcy-mlb1-cvag?ref=discord",
      ),
      "LGCY-MLB1-CVAG",
    );
    assert.equal(
      normalizeInviteCode("/app/federations/join/LGCY-X1PR-G202#top"),
      "LGCY-X1PR-G202",
    );
    assert.equal(
      buildInviteSharePath("lgcy-mlb1-g202"),
      "/app/federations/join/LGCY-MLB1-G202",
    );
  });

  it("generates deterministic codes with distinct tags per kind and sequence", () => {
    const codeA = generateDeterministicInviteCode({
      federationKey: "master-liga",
      kind: "general",
      sequence: 1,
    });
    const codeB = generateDeterministicInviteCode({
      federationKey: "master-liga",
      kind: "general",
      sequence: 1,
    });
    const codeClub = generateDeterministicInviteCode({
      federationKey: "master-liga",
      kind: "club_locked",
      sequence: 1,
    });
    const codeStaff = generateDeterministicInviteCode({
      federationKey: "master-liga",
      kind: "staff",
      sequence: 1,
    });

    assert.equal(codeA, codeB);
    assert.match(codeA, /^LGCY-MAST-G[A-Z0-9]{3}$/);
    assert.match(codeClub, /^LGCY-MAST-C[A-Z0-9]{3}$/);
    assert.match(codeStaff, /^LGCY-MAST-S[A-Z0-9]{3}$/);
  });
});

describe("validateCreateInviteInput & createFederationInvite", () => {
  it("returns all violations together without stopping on the first failure", () => {
    const clubs = createSampleClubs();

    const invalidClubInvite = validateCreateInviteInput({
      input: {
        kind: "club_locked",
        label: "Oi",
        targetRole: "member",
        targetClubId: "rma", // já ocupado
        maxUses: 1,
        expiresInHours: 0, // abaixo do mínimo
      },
      clubs,
      existingInvites: [],
      nowIso: NOW_ISO,
    });

    assert.equal(invalidClubInvite.isValid, false);
    const codes = new Set(invalidClubInvite.violations.map((v) => v.code));
    assert.equal(codes.has("LABEL_TOO_SHORT"), true);
    assert.equal(codes.has("CLUB_ALREADY_OCCUPIED"), true);
    assert.equal(codes.has("INVALID_EXPIRY_HOURS"), true);
  });

  it("prevents creating two active club_locked invites for the same vacant club", () => {
    const clubs = createSampleClubs();
    const first = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Convite Milan 01",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 5, // deve ser forçado para 1
        expiresInHours: 72,
      },
      clubs,
      existingInvites: [],
      actorName: "Comissão",
      nowIso: NOW_ISO,
    });

    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.invite.maxUses, 1);

    const duplicate = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Convite Milan Duplicado",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 24,
      },
      clubs,
      existingInvites: [first.invite],
      actorName: "Comissão",
      nowIso: NOW_ISO,
    });

    assert.equal(duplicate.ok, false);
    if (!duplicate.ok) {
      assert.equal(
        duplicate.violations.some(
          (v) => v.code === "CLUB_ALREADY_HAS_ACTIVE_INVITE",
        ),
        true,
      );
    }
  });
});

describe("revoke, rotate & getEffectiveInviteStatus", () => {
  it("computes expired, revoked, exhausted, and club_occupied statuses deterministically", () => {
    const clubs = createSampleClubs();
    const created = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Vaga AC Milan",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 24,
      },
      clubs,
      existingInvites: [],
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    assert.equal(
      getEffectiveInviteStatus({
        invite: created.invite,
        clubs,
        nowIso: NOW_ISO,
      }),
      "active",
    );

    assert.equal(
      getEffectiveInviteStatus({
        invite: created.invite,
        clubs,
        nowIso: "2026-12-03T18:00:00.000Z",
      }),
      "expired",
    );

    const occupiedClubs = clubs.map((c) =>
      c.id === "mil" ? { ...c, managerId: "someone" } : c,
    );
    assert.equal(
      getEffectiveInviteStatus({
        invite: created.invite,
        clubs: occupiedClubs,
        nowIso: NOW_ISO,
      }),
      "club_occupied",
    );

    const revoked = revokeFederationInvite({
      invites: [created.invite],
      inviteId: created.invite.id,
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(revoked.ok, true);
    if (!revoked.ok) return;
    assert.equal(
      getEffectiveInviteStatus({
        invite: revoked.revokedInvite,
        clubs,
        nowIso: NOW_ISO,
      }),
      "revoked",
    );
  });

  it("rotates an invite by revoking the old code and issuing a fresh active code", () => {
    const clubs = createSampleClubs();
    const created = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "general",
        label: "Convite Geral",
        targetRole: "member",
        targetClubId: null,
        maxUses: 10,
        expiresInHours: 72,
      },
      clubs,
      existingInvites: [],
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const rotated = rotateFederationInvite({
      invites: [created.invite],
      clubs,
      inviteId: created.invite.id,
      federationSlug: "mlb",
      actorName: "Admin",
      nowIso: "2026-12-01T19:00:00.000Z",
    });

    assert.equal(rotated.ok, true);
    if (!rotated.ok) return;
    assert.notEqual(rotated.replacementInvite.code, created.invite.code);
    assert.equal(rotated.updatedInvites.length, 2);
    assert.equal(rotated.updatedInvites[1]?.revokedAtIso !== null, true);
    assert.equal(
      getInviteExpirationLabel(
        rotated.replacementInvite.expiresAtIso,
        "2026-12-01T19:00:00.000Z",
      ),
      "Expira em 2d 23h",
    );
  });
});

describe("tryRedeemFederationInvite", () => {
  it("atomically binds club, unfreezes economy, and exhausts single-use club_locked invite", () => {
    const clubs = createSampleClubs();
    const created = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Convite Direto AC Milan",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 48,
      },
      clubs,
      existingInvites: [],
      actorName: "Comissão",
      nowIso: NOW_ISO,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const redeemed = tryRedeemFederationInvite({
      invites: [created.invite],
      clubs,
      code: created.invite.code,
      expectedVersion: 1,
      member: {
        id: "u-10",
        name: "Rafael Costa",
        username: "rafacosta",
        currentClubId: null,
      },
      nowIso: "2026-12-01T18:30:00.000Z",
    });

    assert.equal(redeemed.ok, true);
    if (!redeemed.ok) return;
    assert.equal(redeemed.redirectTarget, "club_bound");
    assert.equal(redeemed.assignedClub?.id, "mil");
    assert.equal(redeemed.assignedClub?.managerId, "u-10");
    assert.equal(redeemed.assignedClub?.isEconomyFrozen, false);
    assert.equal(redeemed.redeemedInvite.usedCount, 1);
    assert.equal(redeemed.clubAuditEntry?.action, "club_invite_claimed");

    // Segunda tentativa deve falhar como esgotado
    const secondAttempt = tryRedeemFederationInvite({
      invites: redeemed.updatedInvites,
      clubs: redeemed.updatedClubs,
      code: created.invite.code,
      member: {
        id: "u-11",
        name: "Outro Técnico",
        username: "outro",
        currentClubId: null,
      },
      nowIso: "2026-12-01T18:35:00.000Z",
    });
    assert.equal(secondAttempt.ok, false);
    if (!secondAttempt.ok) {
      assert.equal(secondAttempt.code, "INVITE_EXHAUSTED");
    }
  });

  it("redeems staff invite without occupying any club slot and blocks duplicate redemption", () => {
    const clubs = createSampleClubs();
    const created = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "staff",
        label: "Convite Comissário",
        targetRole: "commissioner",
        targetClubId: null,
        maxUses: 2,
        expiresInHours: null,
      },
      clubs,
      existingInvites: [],
      actorName: "Owner",
      nowIso: NOW_ISO,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const redeemed = tryRedeemFederationInvite({
      invites: [created.invite],
      clubs,
      code: created.invite.code,
      member: {
        id: "u-staff",
        name: "Camila Arbitragem",
        username: "camila_arb",
        currentClubId: null,
      },
      nowIso: NOW_ISO,
    });

    assert.equal(redeemed.ok, true);
    if (!redeemed.ok) return;
    assert.equal(redeemed.redirectTarget, "staff_panel");
    assert.equal(redeemed.assignedRole, "commissioner");
    assert.equal(redeemed.assignedClub, null);
    assert.equal(redeemed.clubAuditEntry?.action, "staff_invite_joined");

    const dupBySameMember = tryRedeemFederationInvite({
      invites: redeemed.updatedInvites,
      clubs: redeemed.updatedClubs,
      code: created.invite.code,
      member: {
        id: "u-staff",
        name: "Camila Arbitragem",
        username: "camila_arb",
        currentClubId: null,
      },
      nowIso: NOW_ISO,
    });
    assert.equal(dupBySameMember.ok, false);
    if (!dupBySameMember.ok) {
      assert.equal(dupBySameMember.code, "ALREADY_REDEEMED_BY_MEMBER");
    }
  });

  it("refreshes expiration when rotating an expired invite and blocks duplicate active club_locked rotation", () => {
    const clubs = createSampleClubs();
    const expiredInvite = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "general",
        label: "Lote Expirado",
        targetRole: "member",
        targetClubId: null,
        maxUses: 10,
        expiresInHours: 24,
      },
      clubs,
      existingInvites: [],
      actorName: "Admin",
      nowIso: "2026-11-01T12:00:00.000Z",
    });
    assert.equal(expiredInvite.ok, true);
    if (!expiredInvite.ok) return;

    const rotatedExpired = rotateFederationInvite({
      invites: [expiredInvite.invite],
      clubs,
      inviteId: expiredInvite.invite.id,
      federationSlug: "mlb",
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(rotatedExpired.ok, true);
    if (!rotatedExpired.ok) return;
    assert.equal(
      getEffectiveInviteStatus({
        invite: rotatedExpired.replacementInvite,
        clubs,
        nowIso: NOW_ISO,
      }),
      "active",
    );

    const clubInvite1 = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Milan #1",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 48,
      },
      clubs,
      existingInvites: [],
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(clubInvite1.ok, true);
    if (!clubInvite1.ok) return;

    const firstRotation = rotateFederationInvite({
      invites: [clubInvite1.invite],
      clubs,
      inviteId: clubInvite1.invite.id,
      federationSlug: "mlb",
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(firstRotation.ok, true);
    if (!firstRotation.ok) return;

    // Tentar rotacionar o convite revogado antigo enquanto já há um novo ativo para o mesmo clube deve falhar
    const duplicateRotation = rotateFederationInvite({
      invites: firstRotation.updatedInvites,
      clubs,
      inviteId: clubInvite1.invite.id,
      federationSlug: "mlb",
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(duplicateRotation.ok, false);
  });

  it("rejects version conflicts, member already managing a club, and prevents id collisions", () => {
    const clubs = createSampleClubs();
    const clubInvite = createFederationInvite({
      federationId: "1",
      federationSlug: "mlb",
      input: {
        kind: "club_locked",
        label: "Milan Direto",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 48,
      },
      clubs,
      existingInvites: [
        // Simula convite existente com id inv-1-2 para garantir que o próximo não colida
        {
          id: "inv-1-2",
          federationId: "1",
          code: "LGCY-MLB1-OLD1",
          kind: "general",
          label: "Antigo",
          targetRole: "member",
          targetClubId: null,
          targetClubName: null,
          targetClubAbbreviation: null,
          targetDivisionName: null,
          maxUses: null,
          usedCount: 0,
          expiresAtIso: null,
          revokedAtIso: null,
          revokedBy: null,
          createdAtIso: NOW_ISO,
          createdBy: "Admin",
          redemptions: [],
          version: 1,
        },
      ],
      actorName: "Admin",
      nowIso: NOW_ISO,
    });
    assert.equal(clubInvite.ok, true);
    if (!clubInvite.ok) return;
    assert.notEqual(clubInvite.invite.id, "inv-1-2");

    // Versão obsoleta
    const conflict = tryRedeemFederationInvite({
      invites: [clubInvite.invite],
      clubs,
      code: clubInvite.invite.code,
      expectedVersion: 0,
      member: {
        id: "u-99",
        name: "Novo Técnico",
        username: "novotec",
        currentClubId: null,
      },
      nowIso: NOW_ISO,
    });
    assert.equal(conflict.ok, false);
    if (!conflict.ok) {
      assert.equal(conflict.code, "INVITE_VERSION_CONFLICT");
    }

    // Membro que já comanda rma via clubs.managerId mesmo se currentClubId vier nulo
    const alreadyManaging = tryRedeemFederationInvite({
      invites: [clubInvite.invite],
      clubs,
      code: clubInvite.invite.code,
      member: {
        id: "mgr-1",
        name: "Carlos Silva",
        username: "carlossilva",
        currentClubId: null,
      },
      nowIso: NOW_ISO,
    });
    assert.equal(alreadyManaging.ok, false);
    if (!alreadyManaging.ok) {
      assert.equal(alreadyManaging.code, "MEMBER_ALREADY_HAS_CLUB");
    }
  });
});
