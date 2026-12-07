import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDeployFederationApiPayload,
  mapDashboardApiToScenarioAndMetadata,
  type FederationDashboardApiResponse,
} from "./federations.api";
import {
  buildDeployManifest,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
} from "../app/app/federations/new/review/_components/review-types";

describe("federations.api mappers", () => {
  it("maps GET /federations/:federationId/dashboard into scenario, metadata and auditLog", () => {
    const dashboard: FederationDashboardApiResponse = {
      federation: {
        id: "fed-uuid-1",
        name: "Master Liga Real",
        slug: "master-liga-real",
        description: "Descrição oficial.",
        established: "2026",
        status: "open",
        verified: true,
        formatLabel: "Master Liga (2 Div.)",
        connectionType: "PES6J / Online",
        economyModel: "Ledger + Salários",
        scheduleCadence: "Semanal",
        organizerName: "Comissão",
        policy: {
          mode: "self_pick",
          allowPreferenceList: true,
          restrictNewcomersToLowestDivision: false,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      season: {
        id: "season-1",
        number: 1,
        name: "Temporada 01 — 2026",
        status: "draft",
        patchLabel: "PES 6 Original (Vanilla)",
        currencySymbol: "€",
        isLiveDraftPending: true,
        marketStatus: "closed",
        draftSeed: "SEED-2026",
      },
      membership: {
        memberId: "mem-1",
        role: "owner",
        status: "staff",
        clubId: null,
        bindingOrigin: null,
        waitlistPosition: null,
      },
      divisions: [
        {
          id: "div-1",
          name: "Série A",
          acronym: "SRA",
          divisionLevel: 1,
          color: "#9cff93",
          clubsCount: 16,
        },
      ],
      cups: [
        {
          id: "cup-1",
          name: "Copa Nacional",
          acronym: "CPN",
          category: "main",
          format: "knockout",
          clubsCount: 16,
        },
      ],
      clubs: [],
      occupancy: {
        totalClubs: 16,
        occupiedClubs: 1,
        vacantClubs: 15,
        occupancyPercent: 6,
      },
      recentAuditLogs: [
        {
          id: "aud-1",
          action: "FEDERATION_DEPLOYED",
          actorName: "Comissão",
          summary: "Federação provisionada.",
          timestampIso: "2026-12-07T03:00:00.000Z",
        },
      ],
    };

    const mapped = mapDashboardApiToScenarioAndMetadata(dashboard, {
      id: "user-1",
      name: "Alex",
      username: "alex",
    });

    assert.equal(mapped.scenario.federationId, "fed-uuid-1");
    assert.equal(mapped.scenario.isLiveDraftPending, true);
    assert.equal(mapped.scenario.initialUserRole, "owner");
    assert.equal(mapped.metadata.competitions.length, 2);
    assert.equal(mapped.auditLog.length, 1);
    assert.equal(mapped.auditLog[0]?.actorName, "Comissão");
  });

  it("builds full deploy API payload including optSnapshotId, full leagues/cups, finances and manifestFingerprint", () => {
    const samplePlayers = Array.from({ length: 30 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const snapshot = createDefaultReviewSnapshot(samplePlayers);
    const identity = createInitialReviewIdentity("KONAMI-WIN32PES6OPT");
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });

    const payload = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: "snap-uuid-123",
    });

    assert.equal(payload.setup.optSnapshotId, "snap-uuid-123");
    assert.equal(payload.manifestFingerprint, manifest.fingerprint);
    assert.equal(payload.competitions.leagues.length, snapshot.step2.leagues.length);
    assert.equal(payload.competitions.cups.length, snapshot.step2.cups.length);
    assert.equal(payload.finances.currencySymbol, snapshot.step3.currencySymbol);
  });

  it("filters orphaned, unpooled and duplicate preAllocatedPlayers and caps patchLabel to 48 chars", () => {
    const samplePlayers = Array.from({ length: 30 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const sampleClubs = [
      { id: "20", name: "Arsenal", abbreviation: "ARS", logoUrl: "" },
      { id: "21", name: "Chelsea", abbreviation: "CHE", logoUrl: "" },
    ];
    const snapshot = createDefaultReviewSnapshot(samplePlayers, sampleClubs, "snap-1");
    snapshot.step1.selectedClubIds = ["20", "21"];
    snapshot.step1.selectedPlayerIds = samplePlayers.slice(0, 24).map((p) => p.id);
    snapshot.step1.preAllocatedPlayers = [
      {
        id: "a1",
        playerId: "1",
        name: "Player 1",
        positions: ["GK"],
        allocatedClubId: "20",
        allocatedAt: "Arsenal",
        overall: 80,
      },
      {
        id: "a2-dup",
        playerId: "1",
        name: "Player 1",
        positions: ["GK"],
        allocatedClubId: "21",
        allocatedAt: "Chelsea",
        overall: 80,
      },
      {
        id: "a3-orphan-club",
        playerId: "2",
        name: "Player 2",
        positions: ["GK"],
        allocatedClubId: "999",
        allocatedAt: "Inactive",
        overall: 80,
      },
      {
        id: "a4-outside-pool",
        playerId: "29",
        name: "Player 29",
        positions: ["CF"],
        allocatedClubId: "21",
        allocatedAt: "Chelsea",
        overall: 80,
      },
    ];

    const identity = {
      ...createInitialReviewIdentity("X".repeat(80)),
      patchLabel: "PATCH-MUITO-LONGO-QUE-ULTRAPASSA-QUARENTA-E-OITO-CARACTERES.opt",
    };
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const payload = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: "snap-1",
    });

    assert.deepEqual(payload.setup.preAllocatedPlayers, [
      { playerId: "1", allocatedClubId: "20" },
    ]);
    assert.equal(payload.identity.patchLabel.length, 48);
  });

  it("omits sourceCompetitionId for all_federation and manual_invite cup qualification rules while keeping league refs", () => {
    const samplePlayers = Array.from({ length: 30 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const snapshot = createDefaultReviewSnapshot(samplePlayers);
    snapshot.step2.cups[0]!.qualificationRules = [
      {
        id: "r-all",
        sourceType: "all_federation",
        sourceCompetitionId: "all",
        positionFrom: 1,
        slotsCount: 8,
        entryStage: "initial",
      },
      {
        id: "r-manual",
        sourceType: "manual_invite",
        sourceCompetitionId: "manual",
        positionFrom: 1,
        slotsCount: 4,
        entryStage: "initial",
      },
      {
        id: "r-league",
        sourceType: "league_positions",
        sourceCompetitionId: "league-serie-a",
        positionFrom: 1,
        slotsCount: 4,
        entryStage: "knockout_bye",
      },
    ];
    const identity = createInitialReviewIdentity("KONAMI-WIN32PES6OPT");
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const payload = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: "snap-1",
    });

    const rules = payload.competitions.cups[0]!.qualificationRules;
    assert.equal("sourceCompetitionId" in rules[0]!, false);
    assert.equal("sourceCompetitionId" in rules[1]!, false);
    assert.equal(rules[2]!.sourceCompetitionId, "league-serie-a");
  });
});
