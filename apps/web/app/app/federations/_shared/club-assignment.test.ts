import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeClubDrawFingerprint,
  deriveClubDrawEffectiveSeed,
  runDeterministicClubDraw,
} from "@repo/contracts";
import {
  assignClubByAdmin,
  createDefaultClubAssignmentPolicy,
  deriveNextClubDrawSeed,
  evaluateClubEligibility,
  joinWaitlistQueue,
  leaveWaitlistQueue,
  shouldMaskClubRoster,
  tryClaimClub,
  validateClubDrawPots,
  validatePreferenceRequest,
  verifyClubDrawFingerprint,
  type ClubDrawParticipant,
  type OnboardingClub,
} from "./club-assignment";

function createSampleClubs(): OnboardingClub[] {
  return [
    {
      id: "rma",
      name: "Real Madrid",
      abbreviation: "RMA",
      logoUrl: "",
      divisionId: "div-a",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 150_000_000,
      currencySymbol: "€",
      averageOvr: 84.5,
      squadCount: 20,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: false,
      managerId: null,
      managerName: null,
      managerUsername: null,
      version: 1,
    },
    {
      id: "bar",
      name: "Barcelona",
      abbreviation: "BAR",
      logoUrl: "",
      divisionId: "div-a",
      divisionName: "Série A Elite",
      divisionLevel: 1,
      budget: 145_000_000,
      currencySymbol: "€",
      averageOvr: 84.2,
      squadCount: 20,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: false,
      managerId: "mgr-1",
      managerName: "Carlos Silva",
      managerUsername: "carlossilva",
      version: 2,
    },
    {
      id: "mil",
      name: "AC Milan",
      abbreviation: "MIL",
      logoUrl: "",
      divisionId: "div-b",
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
      id: "juv",
      name: "Juventus",
      abbreviation: "JUV",
      logoUrl: "",
      divisionId: "div-b",
      divisionName: "Série B Acesso",
      divisionLevel: 2,
      budget: 108_000_000,
      currencySymbol: "€",
      averageOvr: 82.5,
      squadCount: 20,
      highlightPlayers: [],
      standing: null,
      isEconomyFrozen: false,
      managerId: null,
      managerName: null,
      managerUsername: null,
      version: 1,
    },
  ];
}

describe("evaluateClubEligibility & shouldMaskClubRoster", () => {
  it("FED-MEM-12 (ADR 0004): permite escolher qualquer clube vago em qualquer divisão e bloqueia ocupados ou quem já possui clube", () => {
    const clubs = createSampleClubs();

    const topDivVacant = evaluateClubEligibility({
      club: clubs[0]!,
      currentMemberClubId: null,
    });
    assert.equal(topDivVacant.eligible, true);

    const lowestDivVacant = evaluateClubEligibility({
      club: clubs[2]!,
      currentMemberClubId: null,
    });
    assert.equal(lowestDivVacant.eligible, true);

    const occupied = evaluateClubEligibility({
      club: clubs[1]!,
      currentMemberClubId: null,
    });
    assert.equal(occupied.eligible, false);
    assert.equal(occupied.reasonCode, "CLUB_OCCUPIED");

    const alreadyHasClub = evaluateClubEligibility({
      club: clubs[0]!,
      currentMemberClubId: "mil",
    });
    assert.equal(alreadyHasClub.eligible, false);
    assert.equal(alreadyHasClub.reasonCode, "ALREADY_HAS_CLUB");

    const reservedByInvite = evaluateClubEligibility({
      club: { ...clubs[0]!, isReservedByInvite: true },
      currentMemberClubId: null,
    });
    assert.equal(reservedByInvite.eligible, false);
    assert.equal(reservedByInvite.reasonCode, "CLUB_RESERVED_BY_INVITE");
  });

  it("FED-MEM-02 (A12-02): mascara apenas clubes vagos em self_pick pre_deploy e revela automaticamente clubes ocupados", () => {
    const blindPolicy = createDefaultClubAssignmentPolicy({
      mode: "self_pick",
      hidePreDrawnRoster: true,
    });

    assert.equal(
      shouldMaskClubRoster({
        policy: blindPolicy,
        isPreDrawnRoster: true,
        isAssignedToCurrentUser: false,
        isAdminViewer: false,
        isOccupied: false,
      }),
      true,
    );
    assert.equal(
      shouldMaskClubRoster({
        policy: blindPolicy,
        isPreDrawnRoster: true,
        isAssignedToCurrentUser: false,
        isAdminViewer: false,
        isOccupied: true,
      }),
      false,
    );
    assert.equal(
      shouldMaskClubRoster({
        policy: blindPolicy,
        isPreDrawnRoster: true,
        isAssignedToCurrentUser: true,
        isAdminViewer: false,
      }),
      false,
    );
    assert.equal(
      shouldMaskClubRoster({
        policy: blindPolicy,
        isPreDrawnRoster: true,
        isAssignedToCurrentUser: false,
        isAdminViewer: true,
      }),
      false,
    );
    assert.equal(
      shouldMaskClubRoster({
        policy: { ...blindPolicy, hidePreDrawnRoster: false },
        isPreDrawnRoster: true,
        isAssignedToCurrentUser: false,
        isAdminViewer: false,
      }),
      false,
    );
  });
});

describe("tryClaimClub (atomic self-pick)", () => {
  it("claims an eligible vacant club, unfreezes economy, increments version, and produces audit entry", () => {
    const clubs = createSampleClubs();
    const policy = createDefaultClubAssignmentPolicy({ mode: "self_pick" });

    const result = tryClaimClub({
      clubs,
      policy,
      clubId: "mil",
      expectedVersion: 1,
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        currentClubId: null,
      },
      nowIso: "2026-11-28T15:30:00.000Z",
    });

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.claimedClub.managerId, "user-current");
      assert.equal(result.claimedClub.isEconomyFrozen, false);
      assert.equal(result.claimedClub.version, 2);
      assert.equal(result.auditEntry.action, "self_pick_claimed");
      assert.equal(result.auditEntry.clubId, "mil");
    }
  });

  it("rejects stale optimistic concurrency versions and already claimed clubs", () => {
    const clubs = createSampleClubs();
    const policy = createDefaultClubAssignmentPolicy({ mode: "self_pick" });

    const staleAttempt = tryClaimClub({
      clubs,
      policy,
      clubId: "mil",
      expectedVersion: 99,
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        currentClubId: null,
      },
      nowIso: "2026-11-28T15:30:00.000Z",
    });
    assert.equal(staleAttempt.ok, false);
    if (!staleAttempt.ok) {
      assert.equal(staleAttempt.code, "VERSION_CONFLICT");
    }

    const occupiedAttempt = tryClaimClub({
      clubs,
      policy,
      clubId: "bar",
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        currentClubId: null,
      },
      nowIso: "2026-11-28T15:30:00.000Z",
    });
    assert.equal(occupiedAttempt.ok, false);
    if (!occupiedAttempt.ok) {
      assert.equal(occupiedAttempt.code, "CLUB_ALREADY_CLAIMED");
    }
  });
});

describe("validatePreferenceRequest & assignClubByAdmin", () => {
  it("returns all violations for duplicate, occupied, and over-limit preferences", () => {
    const clubs = createSampleClubs();
    const policy = createDefaultClubAssignmentPolicy({
      mode: "admin_assign",
      allowPreferenceList: true,
    });

    const invalid = validatePreferenceRequest({
      policy,
      clubs,
      preferredClubIds: ["rma", "bar", "mil", "mil"],
      anyAvailableClub: false,
      note: "x".repeat(250),
      currentMemberClubId: null,
    });

    assert.equal(invalid.isValid, false);
    const codes = new Set(invalid.violations.map((v) => v.code));
    assert.equal(codes.has("TOO_MANY_PREFERENCES"), true);
    assert.equal(codes.has("DUPLICATE_PREFERENCE"), true);
    assert.equal(codes.has("PREFERENCE_CLUB_INELIGIBLE"), true);
    assert.equal(codes.has("NOTE_TOO_LONG"), true);

    const validAny = validatePreferenceRequest({
      policy,
      clubs,
      preferredClubIds: [],
      anyAvailableClub: true,
      note: "Posso jogar à noite",
      currentMemberClubId: null,
    });
    assert.equal(validAny.isValid, true);
  });

  it("prevents admin from assigning an occupied club or double-assigning a member", () => {
    const clubs = createSampleClubs();

    const first = assignClubByAdmin({
      clubs,
      clubId: "mil",
      targetMember: { id: "u-9", name: "Lucas", username: "lucas" },
      adminName: "Comissão",
      nowIso: "2026-11-28T16:00:00.000Z",
    });
    assert.equal(first.ok, true);
    if (!first.ok) return;

    const duplicateMember = assignClubByAdmin({
      clubs: first.updatedClubs,
      clubId: "juv",
      targetMember: { id: "u-9", name: "Lucas", username: "lucas" },
      adminName: "Comissão",
      nowIso: "2026-11-28T16:01:00.000Z",
    });
    assert.equal(duplicateMember.ok, false);
    if (!duplicateMember.ok) {
      assert.equal(duplicateMember.code, "MEMBER_ALREADY_HAS_CLUB");
    }
  });
});

describe("club_draw contracts re-exports (A13-10 — sem dry-run client-side)", () => {
  const participants: ClubDrawParticipant[] = [
    {
      memberId: "m-3",
      memberName: "Bruno",
      memberUsername: "bruno",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:00:00.000Z",
      potDivisionId: "div-a",
    },
    {
      memberId: "m-1",
      memberName: "Ana",
      memberUsername: "ana",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:01:00.000Z",
      potDivisionId: null,
    },
    {
      memberId: "m-2",
      memberName: "Diego",
      memberUsername: "diego",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:02:00.000Z",
      potDivisionId: "div-b",
    },
    {
      memberId: "m-4",
      memberName: "Não Confirmado",
      memberUsername: "pending",
      checkedIn: false,
      checkedInAtIso: null,
      potDivisionId: null,
    },
  ];

  it("FED-MEM-05 (A13-03, A13-10): valida potes parciais e detecta excesso em divisão por divisionId", () => {
    const clubs = createSampleClubs();

    const validResult = validateClubDrawPots({
      clubs,
      participants,
      drawMode: "division_pots",
    });
    assert.equal(validResult.valid, true);
    assert.equal(validResult.unassignedPotParticipantsCount, 1);

    const overflowResult = validateClubDrawPots({
      clubs,
      participants: [
        ...participants.slice(0, 2).map((p) => ({ ...p, potDivisionId: "div-a" })),
      ],
      drawMode: "division_pots",
    });
    assert.equal(overflowResult.valid, false);
    assert.equal(overflowResult.violations[0]?.code, "POT_OVERFLOW");
    assert.equal(overflowResult.violations[0]?.divisionId, "div-a");
  });

  it("FED-MEM-05 (A13-02, A13-10): verifica seed SHA-256 (adminTag + serverNonce) e fingerprint pós-lock", () => {
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-01", 1), "CLUBS-2026-02");
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-99", 2), "CLUBS-2026-100");

    const clubs = createSampleClubs();
    const serverNonce = "0123456789abcdef0123456789abcdef";
    const adminTag = "TEMPORADA-01";
    const seed = deriveClubDrawEffectiveSeed({ serverNonce, adminTag });

    const draw = runDeterministicClubDraw({
      clubs,
      participants,
      seed,
      drawMode: "division_pots",
    });
    const expectedFp = computeClubDrawFingerprint({
      seed,
      drawMode: "division_pots",
      respectDivisions: true,
      pairs: draw.pairs,
    });
    assert.equal(draw.fingerprint, expectedFp);

    const verified = verifyClubDrawFingerprint({
      seed,
      fingerprint: draw.fingerprint,
      drawMode: "division_pots",
      respectDivisions: true,
      pairs: draw.pairs,
      serverNonce,
      adminTag,
    });
    assert.equal(verified.valid, true);
    assert.equal(verified.seedVerified, true);
    assert.equal(verified.reason, "OK");
  });
});

describe("waitlist queue transitions", () => {
  it("appends unique entries in FIFO order and re-indexes after leaving", () => {
    const q1 = joinWaitlistQueue([], {
      memberId: "u1",
      memberName: "A",
      memberUsername: "a",
      joinedAtIso: "2026-11-28T12:00:00.000Z",
    });
    const q2 = joinWaitlistQueue(q1, {
      memberId: "u2",
      memberName: "B",
      memberUsername: "b",
      joinedAtIso: "2026-11-28T12:05:00.000Z",
    });
    const qDup = joinWaitlistQueue(q2, {
      memberId: "u1",
      memberName: "A",
      memberUsername: "a",
      joinedAtIso: "2026-11-28T12:06:00.000Z",
    });

    assert.equal(qDup.length, 2);
    assert.equal(qDup[1]?.position, 2);

    const afterLeave = leaveWaitlistQueue(qDup, "u1");
    assert.equal(afterLeave.length, 1);
    assert.equal(afterLeave[0]?.memberId, "u2");
    assert.equal(afterLeave[0]?.position, 1);
  });
});
