import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OnboardingClub } from "./club-assignment";
import {
  buildInviteSharePath,
  getEffectiveInviteStatus,
  getInviteExpirationLabel,
  normalizeInviteCode,
  validateCreateInviteInput,
  type FederationInvite,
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

function makeInvite(overrides: Partial<FederationInvite> = {}): FederationInvite {
  return {
    id: "inv-1",
    federationId: "fed-1",
    code: "LGCY-MLB1-C123",
    kind: "club_locked",
    label: "Vaga AC Milan",
    targetRole: "member",
    targetClubId: "mil",
    targetClubName: "AC Milan",
    targetClubAbbreviation: "MIL",
    targetDivisionName: "Série B Acesso",
    maxUses: 1,
    usedCount: 0,
    expiresAtIso: "2026-12-02T18:00:00.000Z",
    revokedAtIso: null,
    revokedBy: null,
    createdAtIso: NOW_ISO,
    createdBy: "Admin",
    redemptions: [],
    version: 1,
    ...overrides,
  };
}

describe("normalizeInviteCode & buildInviteSharePath (FED-INV-01, A12-15)", () => {
  it("normaliza códigos crus e extrai códigos de URLs completas de convite", () => {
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
});

describe("validateCreateInviteInput (FED-INV-01, A12-15)", () => {
  it("retorna todas as violações de entrada juntas sem interromper na primeira falha", () => {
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

  it("bloqueia criação de segundo convite club_locked ativo para o mesmo clube vago e valida cargo de staff", () => {
    const clubs = createSampleClubs();
    const existingActive = makeInvite();

    const duplicate = validateCreateInviteInput({
      input: {
        kind: "club_locked",
        label: "Convite Milan Duplicado",
        targetRole: "member",
        targetClubId: "mil",
        maxUses: 1,
        expiresInHours: 24,
      },
      clubs,
      existingInvites: [existingActive],
      nowIso: NOW_ISO,
    });

    assert.equal(duplicate.isValid, false);
    assert.equal(
      duplicate.violations.some(
        (v) => v.code === "CLUB_ALREADY_HAS_ACTIVE_INVITE",
      ),
      true,
    );

    const invalidStaff = validateCreateInviteInput({
      input: {
        kind: "staff",
        label: "Convite Staff Inválido",
        targetRole: "member",
        targetClubId: null,
        maxUses: 2,
        expiresInHours: 48,
      },
      clubs,
      existingInvites: [],
      nowIso: NOW_ISO,
    });

    assert.equal(invalidStaff.isValid, false);
    assert.equal(
      invalidStaff.violations.some((v) => v.code === "INVALID_STAFF_ROLE"),
      true,
    );
  });
});

describe("getEffectiveInviteStatus & getInviteExpirationLabel (FED-INV-01)", () => {
  it("calcula deterministicamente active, expired, exhausted, club_occupied e revoked", () => {
    const clubs = createSampleClubs();
    const invite = makeInvite();

    assert.equal(
      getEffectiveInviteStatus({ invite, clubs, nowIso: NOW_ISO }),
      "active",
    );
    assert.equal(
      getEffectiveInviteStatus({
        invite,
        clubs,
        nowIso: "2026-12-03T18:00:00.000Z",
      }),
      "expired",
    );
    assert.equal(
      getEffectiveInviteStatus({
        invite: makeInvite({ usedCount: 1, maxUses: 1 }),
        clubs,
        nowIso: NOW_ISO,
      }),
      "exhausted",
    );
    assert.equal(
      getEffectiveInviteStatus({
        invite,
        clubs: clubs.map((c) =>
          c.id === "mil" ? { ...c, managerId: "someone" } : c,
        ),
        nowIso: NOW_ISO,
      }),
      "club_occupied",
    );
    assert.equal(
      getEffectiveInviteStatus({
        invite: makeInvite({ revokedAtIso: NOW_ISO, revokedBy: "Admin" }),
        clubs,
        nowIso: NOW_ISO,
      }),
      "revoked",
    );
  });

  it("formata rótulos de expiração para minutos, horas, dias e datas inválidas", () => {
    assert.equal(getInviteExpirationLabel(null, NOW_ISO), "Sem expiração");
    assert.equal(
      getInviteExpirationLabel("2026-12-04T17:00:00.000Z", "2026-12-01T18:00:00.000Z"),
      "Expira em 2d 23h",
    );
    assert.equal(
      getInviteExpirationLabel("2026-12-01T18:30:00.000Z", NOW_ISO),
      "Expira em 30 min",
    );
    assert.equal(
      getInviteExpirationLabel("2026-11-30T18:00:00.000Z", NOW_ISO),
      "Expirado",
    );
    assert.equal(getInviteExpirationLabel("invalida", NOW_ISO), "Data inválida");
  });
});
