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
});
