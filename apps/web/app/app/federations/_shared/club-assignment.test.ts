import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assignClubByAdmin,
  createDefaultClubAssignmentPolicy,
  deriveNextClubDrawSeed,
  evaluateClubEligibility,
  joinWaitlistQueue,
  leaveWaitlistQueue,
  shouldMaskClubRoster,
  simulateClubDraw,
  tryClaimClub,
  validatePreferenceRequest,
  type ClubDrawParticipant,
  type OnboardingClub,
  type OnboardingDivision,
} from "./club-assignment";

const SAMPLE_DIVISIONS: OnboardingDivision[] = [
  {
    id: "div-a",
    name: "Série A Elite",
    acronym: "SAE",
    divisionLevel: 1,
    color: "#9cff93",
    clubsCount: 4,
  },
  {
    id: "div-b",
    name: "Série B Acesso",
    acronym: "SRB",
    divisionLevel: 2,
    color: "#00e3fd",
    clubsCount: 4,
  },
];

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
  it("restricts newcomers to lowest division when multi-division restriction is enabled", () => {
    const clubs = createSampleClubs();
    const policy = createDefaultClubAssignmentPolicy({
      restrictNewcomersToLowestDivision: true,
    });

    const topDivForNewcomer = evaluateClubEligibility({
      club: clubs[0]!,
      policy,
      divisions: SAMPLE_DIVISIONS,
      isNewcomer: true,
      currentMemberClubId: null,
    });
    assert.equal(topDivForNewcomer.eligible, false);
    assert.equal(
      topDivForNewcomer.reasonCode,
      "RESTRICTED_TO_LOWEST_DIVISION",
    );

    const lowestDivForNewcomer = evaluateClubEligibility({
      club: clubs[2]!,
      policy,
      divisions: SAMPLE_DIVISIONS,
      isNewcomer: true,
      currentMemberClubId: null,
    });
    assert.equal(lowestDivForNewcomer.eligible, true);

    const topDivForVeteran = evaluateClubEligibility({
      club: clubs[0]!,
      policy,
      divisions: SAMPLE_DIVISIONS,
      isNewcomer: false,
      currentMemberClubId: null,
    });
    assert.equal(topDivForVeteran.eligible, true);
  });

  it("masks pre-drawn rosters in blind self_pick mode until assigned or viewed by admin", () => {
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
      }),
      true,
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
      divisions: SAMPLE_DIVISIONS,
      policy,
      clubId: "mil",
      expectedVersion: 1,
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        isNewcomer: true,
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
      divisions: SAMPLE_DIVISIONS,
      policy,
      clubId: "mil",
      expectedVersion: 99,
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        isNewcomer: true,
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
      divisions: SAMPLE_DIVISIONS,
      policy,
      clubId: "bar",
      member: {
        id: "user-current",
        name: "Rafael Costa",
        username: "rafacosta",
        isNewcomer: false,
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
  it("returns all violations for duplicate, occupied, restricted, and over-limit preferences", () => {
    const clubs = createSampleClubs();
    const policy = createDefaultClubAssignmentPolicy({
      mode: "admin_assign",
      allowPreferenceList: true,
      restrictNewcomersToLowestDivision: true,
    });

    const invalid = validatePreferenceRequest({
      policy,
      clubs,
      divisions: SAMPLE_DIVISIONS,
      preferredClubIds: ["rma", "bar", "mil", "mil"],
      anyAvailableClub: false,
      note: "x".repeat(250),
      isNewcomer: true,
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
      divisions: SAMPLE_DIVISIONS,
      preferredClubIds: [],
      anyAvailableClub: true,
      note: "Posso jogar à noite",
      isNewcomer: true,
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

describe("simulateClubDraw (deterministic seeded draw)", () => {
  const participants: ClubDrawParticipant[] = [
    {
      memberId: "m-3",
      memberName: "Bruno",
      memberUsername: "bruno",
      isNewcomer: false,
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:00:00.000Z",
    },
    {
      memberId: "m-1",
      memberName: "Ana",
      memberUsername: "ana",
      isNewcomer: true,
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:01:00.000Z",
    },
    {
      memberId: "m-2",
      memberName: "Diego",
      memberUsername: "diego",
      isNewcomer: false,
      checkedIn: true,
      checkedInAtIso: "2026-11-28T10:02:00.000Z",
    },
    {
      memberId: "m-4",
      memberName: "Não Confirmado",
      memberUsername: "pending",
      isNewcomer: true,
      checkedIn: false,
      checkedInAtIso: null,
    },
  ];

  it("is strictly deterministic and invariant to input array ordering", () => {
    const clubs = createSampleClubs();
    const reversedClubs = [...clubs].reverse();
    const reversedParticipants = [...participants].reverse();

    const drawA = simulateClubDraw({
      clubs,
      participants,
      seed: "CLUBS-2026-01",
      respectDivisions: true,
    });
    const drawB = simulateClubDraw({
      clubs: reversedClubs,
      participants: reversedParticipants,
      seed: "CLUBS-2026-01",
      respectDivisions: true,
    });

    assert.equal(drawA.fingerprint, drawB.fingerprint);
    assert.deepEqual(drawA.pairs, drawB.pairs);
    assert.equal(drawA.pairs.length, 3);
    assert.equal(drawA.isCompleteForParticipants, true);
    // Occupied club ("bar") must never appear in draw
    assert.equal(
      drawA.pairs.some((pair) => pair.clubId === "bar"),
      false,
    );
    // First pot (Série A) should come before second pot (Série B) when respecting divisions
    assert.equal(drawA.pairs[0]?.divisionLevel, 1);
    assert.equal(drawA.pairs[1]?.divisionLevel, 2);
    assert.equal(drawA.pairs[2]?.divisionLevel, 2);
  });

  it("increments sequential seeds cleanly", () => {
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-01", 1), "CLUBS-2026-02");
    assert.equal(deriveNextClubDrawSeed("CLUBS-2026-99", 2), "CLUBS-2026-100");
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
