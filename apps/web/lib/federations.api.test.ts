import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { AxiosError, type AxiosResponse } from "axios";
import { api } from "./api";
import {
  buildDeployFederationApiPayload,
  deployFederationClient,
  extractDeployApiError,
  extractOnboardingApiError,
  fetchPublicFederationsServer,
  getMyFederationsClient,
  lockClubDrawClient,
  mapDashboardApiToScenarioAndMetadata,
  mapOnboardingApiErrorMessage,
  mapOnboardingApiToScenario,
  openClubDrawRoundClient,
  resolveFederationBySlugClient,
  setClubDrawParticipantCheckinClient,
  setClubDrawParticipantPotClient,
  updateClubDrawModeClient,
  type FederationDashboardApiResponse,
  type FederationOnboardingApiResponse,
} from "./federations.api";
import {
  buildDeployManifest,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
  type DeployedFederationReceipt,
} from "../app/app/federations/new/review/_components/review-types";

describe("federations.api mappers", () => {
  it("FED-MEM-02 / T05-08 / A02-03 / A02-04: mapeia GET /federations/:federationId/dashboard usando memberId canônico, isPreDrawnRoster real e sem draftSeed", () => {
    const dashboard: FederationDashboardApiResponse = {
      federation: {
        id: "fed-uuid-1",
        name: "Master Liga Real",
        slug: "master-liga-real",
        description: "Descrição oficial.",
        timezone: "America/Sao_Paulo",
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
        isPreDrawnRoster: true,
        isLiveDraftPending: true,
        marketStatus: "closed",
      },
      membership: {
        memberId: "mem-1",
        role: "owner",
        status: "staff",
        clubId: null,
        bindingOrigin: null,
        waitlistPosition: null,
        adminPendingActionsCount: 3,
      },
      viewerClubFinance: null,
      divisions: [
        {
          id: "div-1",
          name: "Série A",
          acronym: "SRA",
          divisionLevel: 1,
          color: "#9cff93",
          clubsCount: 16,
          format: "points",
          matchFormat: "round_trip",
          totalRounds: 30,
          promotionSlots: 0,
          relegationSlots: 2,
          knockoutQualifiers: null,
          stages: [],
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
    assert.equal(mapped.scenario.currentUser.id, "mem-1");
    assert.equal(mapped.scenario.isPreDrawnRoster, true);
    assert.equal(mapped.scenario.isLiveDraftPending, true);
    assert.equal(mapped.scenario.drawSeed, "");
    assert.equal(mapped.scenario.initialUserRole, "owner");
    assert.equal(mapped.metadata.competitions.length, 2);
    assert.equal(mapped.auditLog.length, 1);
    assert.equal(mapped.auditLog[0]?.actorName, "Comissão");
  });

  it("A02-08 / A02-10: fetchPublicFederationsServer envia filtros server-side e retorna erro explícito em falha HTTP/rede sem silenciar", async () => {
    const originalFetch = globalThis.fetch;
    const requestedUrls: string[] = [];

    try {
      globalThis.fetch = (async (input: string | URL | Request) => {
        requestedUrls.push(String(input));
        return new Response(
          JSON.stringify({
            federations: [],
            pagination: {
              page: 2,
              limit: 12,
              totalItems: 0,
              totalPages: 1,
              startItem: 0,
              endItem: 0,
              hasPreviousPage: true,
              hasNextPage: false,
            },
            totalCatalogCount: 5,
            filterOptions: { formats: ["Master Liga"], patches: ["MLB Patch"] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      const okResult = await fetchPublicFederationsServer({
        search: "Master",
        status: "full",
        onlyWithSlots: true,
        onlyVerified: true,
        sortBy: "most_slots",
        page: 2,
        limit: 12,
      });
      assert.equal(okResult.ok, true);
      if (okResult.ok) {
        assert.equal(okResult.data.totalCatalogCount, 5);
        assert.deepEqual(okResult.data.filterOptions.patches, ["MLB Patch"]);
      }
      assert.match(requestedUrls[0] ?? "", /search=Master/);
      assert.match(requestedUrls[0] ?? "", /status=full/);
      assert.match(requestedUrls[0] ?? "", /onlyWithSlots=true/);
      assert.match(requestedUrls[0] ?? "", /sortBy=most_slots/);
      assert.match(requestedUrls[0] ?? "", /page=2/);
      assert.match(requestedUrls[0] ?? "", /limit=12/);

      // Falha HTTP 429 retorna ok: false com code TOO_MANY_REQUESTS
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ code: "TOO_MANY_REQUESTS" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        })) as typeof fetch;
      const rateLimited = await fetchPublicFederationsServer();
      assert.equal(rateLimited.ok, false);
      if (!rateLimited.ok) {
        assert.equal(rateLimited.errorCode, "TOO_MANY_REQUESTS");
        assert.match(rateLimited.errorMessage, /Muitas consultas/i);
      }

      // Falha de rede retorna ok: false com NETWORK_ERROR
      globalThis.fetch = (async () => {
        throw new Error("ECONNREFUSED");
      }) as typeof fetch;
      const networkErr = await fetchPublicFederationsServer();
      assert.equal(networkErr.ok, false);
      if (!networkErr.ok) {
        assert.equal(networkErr.errorCode, "NETWORK_ERROR");
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("A02-09 / A02-14: getMyFederationsClient retorna memberships e pendingJoinRequests juntos", async () => {
    const getMock = mock.method(api, "get", async () => ({
      data: {
        memberships: [],
        pendingJoinRequests: [
          {
            requestId: "jr-1",
            federationId: "fed-req-1",
            federationName: "Liga Fechada",
            federationSlug: "liga-fechada",
            patchLabel: "PES 6 Vanilla",
            organizerName: "Admin",
            message: "Quero jogar",
            createdAtIso: "2026-12-20T12:00:00.000Z",
          },
        ],
      },
    }));

    try {
      const result = await getMyFederationsClient();
      assert.equal(result.memberships.length, 0);
      assert.equal(result.pendingJoinRequests.length, 1);
      assert.equal(result.pendingJoinRequests[0]?.federationId, "fed-req-1");
    } finally {
      getMock.mock.restore();
    }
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

  it("T01-06 / A11-05 / A11-10: preserva preAllocatedPlayers sem descarte silencioso, envia DTOs planos sem rawConfig, normaliza clubAssignment e limita patchLabel em 48 chars", () => {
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
        id: "a2-orphan-club",
        playerId: "2",
        name: "Player 2",
        positions: ["GK"],
        allocatedClubId: "999",
        allocatedAt: "Inactive",
        overall: 80,
      },
    ];
    snapshot.step5.draftMode = "opening_auction";
    snapshot.step5.executionTiming = "post_deploy";
    snapshot.step5.openingBidMode = "fixed";
    snapshot.step5.fixedOpeningBid = 2_000_000;
    snapshot.step5.minBidIncrement = 250_000;
    snapshot.step5.auctionLotTimerSeconds = 60;
    snapshot.step5.auctionAntiSnipingWindowSec = 15;
    snapshot.step5.auctionAntiSnipingExtensionSec = 20;

    const identity = {
      ...createInitialReviewIdentity("X".repeat(80), "ps2_max"),
      patchLabel: "PATCH-MUITO-LONGO-QUE-ULTRAPASSA-QUARENTA-E-OITO-CARACTERES.opt",
      clubAssignment: {
        mode: "club_draw" as const,
        drawMode: "division_pots" as const,
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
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

    // T01-06: mantém exatamente as pré-alocações sem descarte silencioso
    assert.deepEqual(payload.setup.preAllocatedPlayers, [
      { playerId: "1", allocatedClubId: "20" },
      { playerId: "2", allocatedClubId: "999" },
    ]);
    assert.equal(payload.identity.patchLabel.length, 48);
    assert.equal(payload.identity.connectionType, "PS2 / Parsec");

    // DTOs planos (sem rawConfig opaco)
    assert.equal("rawConfig" in payload.finances, false);
    assert.equal("rawConfig" in payload.operations, false);
    assert.equal("rawConfig" in payload.draft, false);

    // Parâmetros opening_auction propagados
    assert.equal(payload.draft.openingBidMode, "fixed");
    assert.equal(payload.draft.fixedOpeningBid, 2_000_000);
    assert.equal(payload.draft.minBidIncrement, 250_000);
    assert.equal(payload.draft.auctionLotTimerSeconds, 60);
    assert.equal(payload.draft.auctionAntiSnipingWindowSec, 15);
    assert.equal(payload.draft.auctionAntiSnipingExtensionSec, 20);
    assert.equal(payload.draft.rosterSnapshot, null);

    // A11-10: 1 divisão normaliza club_draw para random_all + respectDivisionsOnDraw = false
    assert.equal(payload.clubAssignment.drawMode, "random_all");
    assert.equal(payload.clubAssignment.respectDivisionsOnDraw, false);
    assert.equal(payload.clubAssignment.hidePreDrawnRoster, false);
    assert.equal(payload.clubAssignment.allowPreferenceList, false);
  });

  it("A11-11: extractDeployApiError mapeia erros estritamente por code e trata timeout ECONNABORTED sem expor message crua", () => {
    const slugConflict = new AxiosError(
      "Conflict",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 409,
          code: "FEDERATION_SLUG_ALREADY_EXISTS",
          message: "raw english debug string that must never leak",
        },
      } as AxiosResponse,
    );
    const extractedConflict = extractDeployApiError(slugConflict);
    assert.equal(extractedConflict.code, "FEDERATION_SLUG_ALREADY_EXISTS");
    assert.match(extractedConflict.message, /slug/i);
    assert.equal(extractedConflict.message.includes("raw english"), false);

    const validationError = new AxiosError(
      "Bad Request",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "setup.overallRules[0].range.max must not be greater than 99",
        },
      } as AxiosResponse,
    );
    const extractedVal = extractDeployApiError(validationError);
    assert.equal(extractedVal.code, "VALIDATION_ERROR");
    assert.equal(extractedVal.message.includes("overallRules"), false);

    const timeoutError = new AxiosError("timeout of 30000ms exceeded", "ECONNABORTED");
    const extractedTimeout = extractDeployApiError(timeoutError);
    assert.equal(extractedTimeout.code, "REQUEST_TIMEOUT");
    assert.match(extractedTimeout.message, /idempotente/i);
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
    assert.equal(rules[0]!.priority, 0);
    assert.equal(rules[1]!.priority, 1);
    assert.equal(rules[2]!.priority, 2);
  });

  it("PLT-TIM-01 / CMP-FMT-01 / CMP-QLF-01 / CMP-CAL-02: envia identity.timezone, clubIds, priority, slotsCount dinâmico e omite campos inativos em copas knockout", () => {
    const samplePlayers = Array.from({ length: 30 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const snapshot = createDefaultReviewSnapshot(samplePlayers);
    snapshot.step2.timezone = "Europe/Lisbon";
    snapshot.step2.leagues[0] = {
      ...snapshot.step2.leagues[0]!,
      clubsCount: 8,
      clubIds: ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"],
      leagueFormat: "points_knockout",
      knockoutQualifiers: 4,
      knockoutLegs: "two_legs",
      knockoutFinalLegs: "single_leg",
      knockoutTiebreak: "penalties_direct",
      knockoutAwayGoalsRule: true,
      knockoutThirdPlaceMatch: true,
      startTrigger: "after_competition",
      startReferenceCompetitionIds: ["", "none", "cup-nacional", "cup-nacional"],
    };
    snapshot.step2.cups[0] = {
      ...snapshot.step2.cups[0]!,
      totalSlots: 8,
      cupFormat: "knockout",
      groupsCount: 1, // valor inativo que quebraria DeployCupDto se enviado
      leagueStageQualifiers: 0, // valor inativo que quebraria DeployCupDto se enviado
      missingOriginContingency: "SKIP",
      startTrigger: "after_competition",
      startReferenceCompetitionIds: ["none", "league-serie-a", ""],
      qualificationRules: [
        {
          id: "r-all-stale",
          sourceType: "all_federation",
          sourceCompetitionId: "all",
          positionFrom: 3,
          slotsCount: 99, // defasado -> deve resolver dinamicamente para 8
          entryStage: "knockout_bye", // em knockout direto -> deve virar initial
        },
      ],
    };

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
      optSnapshotId: "snap-tz",
    });

    assert.equal(payload.identity.timezone, "Europe/Lisbon");
    const leaguePayload = payload.competitions.leagues[0]!;
    assert.deepEqual(leaguePayload.clubIds, [
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "c6",
      "c7",
      "c8",
    ]);
    assert.equal(leaguePayload.knockoutQualifiers, 4);
    assert.equal(leaguePayload.knockoutTiebreak, "penalties_direct");
    assert.deepEqual(leaguePayload.scheduleConfig.startReferenceCompetitionIds, [
      "cup-nacional",
    ]);

    const cupPayload = payload.competitions.cups[0]!;
    assert.equal("groupsCount" in cupPayload, false);
    assert.equal("advancePerGroup" in cupPayload, false);
    assert.equal("groupStageMatchFormat" in cupPayload, false);
    assert.equal("leagueStageQualifiers" in cupPayload, false);
    assert.equal("pointsWin" in cupPayload, false);
    assert.equal("tiebreakers" in cupPayload, false);
    // Regra: CMP-QLF-02 (7C-2) — all_federation não possui origens pendentes -> missingOriginContingency omitido
    assert.equal("missingOriginContingency" in cupPayload, false);
    assert.deepEqual(cupPayload.scheduleConfig.startReferenceCompetitionIds, [
      "league-serie-a",
    ]);
    assert.deepEqual(cupPayload.qualificationRules, [
      {
        sourceType: "all_federation",
        positionFrom: 1,
        slotsCount: 8,
        entryStage: "initial",
        priority: 0,
      },
    ]);

    // Copa league_knockout com origens pendentes (league_positions + manual) envia missingOriginContingency explícito
    // e Supercopa de 2 clubes em final única (totalCycles === 1) força autoOpenNextRound = false (CMP-QLF-02 / CMP-CAL-02)
    snapshot.step2.cups.push({
      ...snapshot.step2.cups[0]!,
      id: "cup-league-ko",
      name: "Copa Liga",
      acronym: "CPL",
      cupFormat: "league_knockout",
      groupStageMatchFormat: "single",
      leagueStageQualifiers: 4,
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      startTrigger: "manual",
      startReferenceCompetitionIds: [],
      missingOriginContingency: "SKIP",
      qualificationRules: [
        {
          id: "r-lpos",
          sourceType: "league_positions",
          sourceCompetitionId: "league-serie-a",
          positionFrom: 1,
          slotsCount: 8,
          entryStage: "initial",
        },
      ],
    });
    snapshot.step2.cups.push({
      ...snapshot.step2.cups[0]!,
      id: "cup-super-single",
      name: "Supercopa Única",
      acronym: "SPU",
      category: "supercup",
      totalSlots: 2,
      cupFormat: "knockout",
      finalLegs: "single_leg",
      startTrigger: "manual",
      startReferenceCompetitionIds: [],
      roundDateModel: "fixed",
      roundDurationDays: 5,
      autoOpenNextRound: true,
      missingOriginContingency: "RANDOM",
      qualificationRules: [
        {
          id: "r-man",
          sourceType: "manual_invite",
          sourceCompetitionId: "manual",
          positionFrom: 1,
          slotsCount: 2,
          entryStage: "initial",
        },
      ],
    });
    const payloadWithLeagueCup = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: "snap-tz",
    });
    const leagueCupPayload = payloadWithLeagueCup.competitions.cups[1]!;
    assert.equal(leagueCupPayload.groupStageMatchFormat, "single");
    assert.equal(leagueCupPayload.missingOriginContingency, "SKIP");
    const singleMatchCupPayload = payloadWithLeagueCup.competitions.cups[2]!;
    assert.equal(singleMatchCupPayload.scheduleConfig.autoOpenNextRound, false);
    assert.equal("missingOriginContingency" in singleMatchCupPayload, false);
    assert.equal(leagueCupPayload.leagueStageQualifiers, 4);
    assert.equal(leagueCupPayload.pointsWin, 3);
    assert.ok(Array.isArray(leagueCupPayload.tiebreakers));
    assert.equal("groupsCount" in leagueCupPayload, false);
    assert.equal("advancePerGroup" in leagueCupPayload, false);
  });

  it("maps known onboarding/invite API error codes in pt-BR and falls back for unknown codes", () => {
    assert.match(
      mapOnboardingApiErrorMessage("CLUB_ALREADY_OCCUPIED"),
      /técnico vinculado/i,
    );
    assert.match(
      mapOnboardingApiErrorMessage("CLUB_ALREADY_CLAIMED"),
      /outro técnico/i,
    );
    assert.match(
      mapOnboardingApiErrorMessage("CLUB_VERSION_CONFLICT"),
      /estado deste clube mudou/i,
    );
    assert.match(
      mapOnboardingApiErrorMessage("CLUB_DRAW_FINGERPRINT_MISMATCH"),
      /check-ins|clubes vagos/i,
    );
    assert.match(
      mapOnboardingApiErrorMessage("JOIN_REQUEST_NOT_PENDING"),
      /analisado/i,
    );
    assert.match(
      mapOnboardingApiErrorMessage("INVALID_CLUB_DRAW_SEED"),
      /tag.*sorteio/i,
    );
    assert.equal(
      mapOnboardingApiErrorMessage("UNKNOWN_CODE", "Fallback customizado"),
      "Fallback customizado",
    );
    assert.deepEqual(
      extractOnboardingApiError(new Error("network"), "Erro genérico"),
      {
        statusCode: null,
        code: null,
        message: "Erro genérico",
      },
    );

    const axiosConflict = new AxiosError(
      "Conflict",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: {},
        config: {} as never,
        data: {
          statusCode: 409,
          code: "CLUB_ALREADY_CLAIMED",
          message: "raw backend message",
        },
      } as AxiosResponse,
    );
    const extracted = extractOnboardingApiError(axiosConflict);
    assert.equal(extracted.statusCode, 409);
    assert.equal(extracted.code, "CLUB_ALREADY_CLAIMED");
    assert.match(extracted.message, /outro técnico/i);
  });

  it("maps GET /federations/:id/onboarding using canonical memberId for currentUser and preserving draw/policy", () => {
    const onboarding: FederationOnboardingApiResponse = {
      accessState: "member",
      federation: {
        id: "fed-1",
        name: "Liga Clássica",
        slug: "liga-classica",
        formatLabel: "Master Liga",
        patchLabel: "PES 6 Vanilla",
        organizerName: "Admin",
        visibility: "public",
        status: "open",
        currencySymbol: "€",
        policy: {
          mode: "club_draw",
          allowPreferenceList: false,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
      },
      season: {
        id: "season-1",
        name: "Temporada 01",
        status: "draft",
        isMidSeason: false,
        isPreDrawnRoster: true,
        isLiveDraftPending: false,
      },
      membership: {
        memberId: "member-42",
        role: "admin",
        status: "staff",
        clubId: null,
        bindingOrigin: null,
        waitlistPosition: null,
      },
      pendingJoinRequest: null,
      divisions: [
        {
          id: "div-1",
          name: "Série A",
          acronym: "SA",
          divisionLevel: 1,
          color: "#22C55E",
          clubsCount: 1,
        },
      ],
      clubs: [
        {
          id: "club-1",
          name: "Real Madrid",
          abbreviation: "RMA",
          logoUrl: "",
          divisionId: "div-1",
          divisionName: "Série A",
          divisionLevel: 1,
          budget: 50000000,
          currencySymbol: "€",
          averageOvr: null,
          squadCount: 23,
          highlightPlayers: [],
          standing: null,
          isEconomyFrozen: true,
          managerId: null,
          managerName: null,
          managerUsername: null,
          version: 1,
        },
      ],
      preferenceRequests: [],
      clubChangeRequests: [],
      joinRequests: [],
      drawSession: {
        id: "draw-1",
        roundNumber: 1,
        drawMode: "top_down_divisions",
        seed: null,
        serverNonce: null,
        adminTag: null,
        fingerprint: null,
        respectDivisions: true,
        status: "lobby",
        pairs: [],
        unassignedClubIds: [],
        unassignedMemberIds: [],
        executedAtIso: null,
        participants: [
          {
            memberId: "member-42",
            memberName: "Arthur",
            memberUsername: "arthur",
            role: "admin",
            memberStatus: "staff",
            checkedIn: true,
            checkedInAtIso: "2026-12-14T00:00:00.000Z",
            potDivisionId: null,
          },
        ],
        potValidation: null,
      },
      drawRounds: [],
      waitlist: [],
      auditLog: [],
      nowIso: "2026-12-14T00:00:00.000Z",
    };

    const scenario = mapOnboardingApiToScenario(onboarding, {
      id: "user-99",
      name: "Arthur",
      username: "arthur",
    });

    assert.equal(scenario.currentUser.id, "member-42");
    assert.equal(scenario.initialUserRole, "admin");
    assert.equal(scenario.initialEnteredWithoutClub, true);
    assert.equal(scenario.drawSeed, "");
    assert.equal(scenario.drawParticipants.length, 1);
    assert.equal(scenario.clubs[0]?.averageOvr, null);

    // A12-07: status 'spectator' também persiste initialEnteredWithoutClub = true
    const spectatorScenario = mapOnboardingApiToScenario(
      {
        ...onboarding,
        membership: {
          memberId: "member-43",
          role: "member",
          status: "spectator",
          clubId: null,
          bindingOrigin: null,
          waitlistPosition: null,
        },
      },
      { id: "user-100", name: "Maria", username: "maria" },
    );
    assert.equal(spectatorScenario.initialEnteredWithoutClub, true);
  });

  it("A12-05 / A12-08 / A12-17 / FED-MEM-05: mapeia todos os novos códigos de erro de onboarding, convites e club_draw e envia payloads corretos", async () => {
    const expectedCodes = [
      "ALREADY_FEDERATION_MEMBER",
      "ALREADY_HAS_STAFF_ROLE",
      "FEDERATION_FULL",
      "CLUB_MANAGER_TENURE_CONFLICT",
      "CLUB_RESERVED_BY_INVITE",
      "REQUEST_SEASON_MISMATCH",
      "NO_VACANT_CLUBS_FOR_PREFERENCE",
      "DRAFT_IN_PROGRESS",
      "CANNOT_UNASSIGN_OWNER_CLUB",
      "WAITLIST_PRIORITY_BLOCKED",
      "WAITLIST_CONFLICTS_WITH_PREFERENCE",
      "CLUB_DRAW_POT_OVERFLOW",
      "CLUB_DRAW_LOBBY_ALREADY_OPEN",
    ];
    for (const code of expectedCodes) {
      const msg = mapOnboardingApiErrorMessage(code, "__FALLBACK__");
      assert.notEqual(msg, "__FALLBACK__", `Código ${code} não mapeado`);
      assert.ok(msg.length > 10);
    }

    const postMock = mock.method(api, "post", async (url: string, body?: unknown) => ({
      data: {
        sessionId: "s1",
        roundNumber: 2,
        drawMode: "division_pots",
        respectDivisions: true,
        status: "lobby",
        seed: "a".repeat(64),
        serverNonce: "0123456789abcdef0123456789abcdef",
        adminTag: "TAG-01",
        fingerprint: "AAAA-BBBB-CCCC",
        pairs: [],
        unassignedClubIds: [],
        unassignedMemberIds: [],
        migratedToWaitlist: [],
      },
      url,
      body,
    }));
    const patchMock = mock.method(api, "patch", async (url: string, body?: unknown) => ({
      data: {
        sessionId: "s1",
        roundNumber: 1,
        drawMode: "division_pots",
        respectDivisions: true,
        memberId: "m1",
        checkedIn: true,
        potDivisionId: "div-1",
      },
      url,
      body,
    }));

    try {
      await openClubDrawRoundClient("fed-1", "division_pots");
      assert.equal(postMock.mock.calls[0]?.arguments[0], "/federations/fed-1/club-draw/rounds");
      assert.deepEqual(postMock.mock.calls[0]?.arguments[1], { drawMode: "division_pots" });

      await lockClubDrawClient("fed-1", "  TAG-01  ");
      assert.equal(postMock.mock.calls[1]?.arguments[0], "/federations/fed-1/club-draw/lock");
      assert.deepEqual(postMock.mock.calls[1]?.arguments[1], { adminTag: "TAG-01" });

      await updateClubDrawModeClient("fed-1", "division_pots");
      assert.equal(patchMock.mock.calls[0]?.arguments[0], "/federations/fed-1/club-draw/mode");
      assert.deepEqual(patchMock.mock.calls[0]?.arguments[1], { drawMode: "division_pots" });

      await setClubDrawParticipantCheckinClient("fed-1", "m1", {
        checkedIn: true,
        potDivisionId: "div-1",
      });
      assert.equal(
        patchMock.mock.calls[1]?.arguments[0],
        "/federations/fed-1/club-draw/participants/m1/check-in",
      );
      assert.deepEqual(patchMock.mock.calls[1]?.arguments[1], {
        checkedIn: true,
        potDivisionId: "div-1",
      });

      await setClubDrawParticipantPotClient("fed-1", "m1", null);
      assert.equal(
        patchMock.mock.calls[2]?.arguments[0],
        "/federations/fed-1/club-draw/participants/m1/pot",
      );
      assert.deepEqual(patchMock.mock.calls[2]?.arguments[1], {
        potDivisionId: null,
      });
    } finally {
      postMock.mock.restore();
      patchMock.mock.restore();
    }
  });

  it("A11-06 / FED-CAD-01: deployFederationClient envia header Idempotency-Key e resolveFederationBySlugClient normaliza slug", async () => {
    const mockReceipt: DeployedFederationReceipt = {
      federationId: "fed-1",
      seasonId: "season-1",
      slug: "liga-teste",
      federationName: "Liga Teste",
      seasonName: "Temporada 1",
      patchLabel: "PES 6 Vanilla",
      inviteCode: "LIGA-TEST",
      deployedAtIso: "2026-12-20T12:00:00.000Z",
      manifestHash: "a".repeat(64),
      visibility: "public",
      launchMode: "open_registrations",
      draftMode: "balanced_auto",
      executionTiming: "pre_deploy",
      clubAssignmentMode: "self_pick",
      clubsCount: 8,
      playersPoolCount: 160,
      leaguesCount: 1,
      cupsCount: 0,
      draftSeed: "SEED-2026",
      isDrawLocked: true,
      timezone: "America/Sao_Paulo",
      connectionType: "PES6J",
    };
    const postMock = mock.method(
      api,
      "post",
      async (url: string, _body: unknown, config?: { headers?: Record<string, string> }) => ({
        data: { receipt: mockReceipt },
        url,
        headers: config?.headers,
      }),
    );

    const getMock = mock.method(api, "get", async (url: string) => ({
      data: {
        federationId: "fed-1",
        slug: "liga-teste",
        name: "Liga Teste",
        visibility: "public",
        status: "open",
        isMember: true,
        targetPath: "/app",
      },
      url,
    }));

    try {
      const samplePlayers = Array.from({ length: 24 }, (_, idx) => ({
        id: String(idx + 1),
        name: `Player ${idx + 1}`,
        nationality: "Brazil",
        originalClub: "Arsenal",
        overall: 80,
        position: idx < 4 ? "GK" : "CF",
      }));
      const snapshot = createDefaultReviewSnapshot(samplePlayers);
      const identity = createInitialReviewIdentity("patch.opt");
      const manifest = buildDeployManifest({
        snapshot,
        identity,
        simulation: null,
      });
      const payload = buildDeployFederationApiPayload({
        snapshot,
        identity,
        manifest,
        optSnapshotId: null,
      });

      const receipt = await deployFederationClient(payload, {
        idempotencyKey: "  idem-key-123  ",
      });
      assert.equal(receipt.federationId, "fed-1");
      assert.equal(postMock.mock.callCount(), 1);
      const postArgs = postMock.mock.calls[0]!.arguments as [
        string,
        unknown,
        { headers?: Record<string, string> },
      ];
      assert.equal(postArgs[0], "/federations/deploy");
      assert.equal(postArgs[2]?.headers?.["Idempotency-Key"], "idem-key-123");

      const resolved = await resolveFederationBySlugClient("  Liga-Teste  ");
      assert.equal(resolved.federationId, "fed-1");
      assert.equal(getMock.mock.callCount(), 1);
      assert.equal(
        getMock.mock.calls[0]!.arguments[0],
        "/federations/by-slug/liga-teste",
      );
    } finally {
      postMock.mock.restore();
      getMock.mock.restore();
    }
  });

  it("FIN-VAL-01 / FIN-PRZ-01: buildDeployFederationApiPayload limpa coleções financeiras desabilitadas e orçamentos de modos inativos", () => {
    const samplePlayers = Array.from({ length: 24 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const snapshot = createDefaultReviewSnapshot(samplePlayers);
    snapshot.step3.budgetMode = "by_division";
    snapshot.step3.singleBudget = 0;
    snapshot.step3.clubBudgets = { "club-stale": 0 };
    snapshot.step3.ovrReferenceValueEnabled = false;
    snapshot.step3.ovrReferenceValueTiers = [
      { id: "t1", minOverall: 1, maxOverall: 99, referenceValue: 0 },
    ];
    snapshot.step3.positionPrizesEnabled = false;
    snapshot.step3.cupPrizesEnabled = false;

    const identity = createInitialReviewIdentity("patch.opt");
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const payload = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: null,
    });

    assert.equal(payload.finances.singleBudget, 1);
    assert.deepEqual(payload.finances.clubBudgets, {});
    assert.deepEqual(payload.finances.ovrReferenceValueTiers, []);
    assert.deepEqual(payload.finances.positionPrizesByDivision, {});
    assert.deepEqual(payload.finances.cupPrizesByCup, {});
    assert.equal("manifestSnapshot" in payload, false);
  });

  it("DRF-CFG-01 / DRF-FIN-01: buildDeployFederationApiPayload discrimina fixedOpeningBid vs openingBidOvrPercent e zera allowPostDeployReroll fora de balanced_auto + post_deploy", () => {
    const samplePlayers = Array.from({ length: 24 }, (_, idx) => ({
      id: String(idx + 1),
      name: `Player ${idx + 1}`,
      nationality: "Brazil",
      originalClub: "Arsenal",
      overall: 80,
      position: idx < 4 ? "GK" : "CF",
    }));
    const snapshot = createDefaultReviewSnapshot(samplePlayers);

    // Caso 1: opening_auction com ovr_reference_pct e fixedOpeningBid=0 residual NÃO envia fixedOpeningBid
    snapshot.step5.draftMode = "opening_auction";
    snapshot.step5.executionTiming = "post_deploy";
    snapshot.step5.openingBidMode = "ovr_reference_pct";
    snapshot.step5.fixedOpeningBid = 0;
    snapshot.step5.openingBidOvrPercent = 60;
    snapshot.step5.allowPostDeployReroll = true;
    snapshot.step5.maxPostDeployRerolls = 0;

    const identity = createInitialReviewIdentity("patch.opt");
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const payloadAuction = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest,
      optSnapshotId: null,
    });
    assert.equal(payloadAuction.draft.openingBidMode, "ovr_reference_pct");
    assert.equal(payloadAuction.draft.openingBidOvrPercent, 60);
    assert.equal("fixedOpeningBid" in payloadAuction.draft, false);
    assert.equal(payloadAuction.draft.allowPostDeployReroll, false);
    assert.equal(payloadAuction.draft.maxPostDeployRerolls, 0);

    // Caso 2: pre_deploy com allowPostDeployReroll=true e maxPostDeployRerolls=0 normaliza para false/0
    snapshot.step5.draftMode = "balanced_auto";
    snapshot.step5.executionTiming = "pre_deploy";
    snapshot.step5.allowPostDeployReroll = true;
    snapshot.step5.maxPostDeployRerolls = 0;
    const manifestPre = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const payloadPre = buildDeployFederationApiPayload({
      snapshot,
      identity,
      manifest: manifestPre,
      optSnapshotId: null,
    });
    assert.equal(payloadPre.draft.allowPostDeployReroll, false);
    assert.equal(payloadPre.draft.maxPostDeployRerolls, 0);
  });

  it("A11-11: extractDeployApiError não fabrica colisão de slug em 409 genérico, preserva rawCode em 422 e trata 413/5xx", () => {
    const unknown409 = new AxiosError(
      "Conflict",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: {},
        config: {} as never,
        data: { statusCode: 409, code: "SEASON_ALREADY_ACTIVE", message: "raw" },
      } as AxiosResponse,
    );
    const extracted409 = extractDeployApiError(unknown409);
    assert.equal(extracted409.code, "SEASON_ALREADY_ACTIVE");
    assert.notEqual(extracted409.code, "FEDERATION_SLUG_ALREADY_EXISTS");

    const domain422 = new AxiosError(
      "Unprocessable",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 422,
        statusText: "Unprocessable Entity",
        headers: {},
        config: {} as never,
        data: { statusCode: 422, code: "COMPETITION_DEPENDENCY_CYCLE", message: "raw" },
      } as AxiosResponse,
    );
    const extracted422 = extractDeployApiError(domain422);
    assert.equal(extracted422.code, "COMPETITION_DEPENDENCY_CYCLE");

    const payloadTooLarge = new AxiosError(
      "Payload Too Large",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 413,
        statusText: "Payload Too Large",
        headers: {},
        config: {} as never,
        data: {},
      } as AxiosResponse,
    );
    assert.equal(extractDeployApiError(payloadTooLarge).code, "PAYLOAD_TOO_LARGE");

    const server500 = new AxiosError(
      "Internal",
      "ERR_BAD_RESPONSE",
      undefined,
      undefined,
      {
        status: 500,
        statusText: "Internal Server Error",
        headers: {},
        config: {} as never,
        data: {},
      } as AxiosResponse,
    );
    assert.equal(extractDeployApiError(server500).code, "INTERNAL_SERVER_ERROR");
  });
});
