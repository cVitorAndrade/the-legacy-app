import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import {
  buildDraftTurnSchedule,
  type DraftOpeningAuctionLot,
  type DraftPlayer,
  type DraftRoomClub,
  type DraftRoomState,
} from "@repo/draft-core";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import type {
  DraftRoomSocketHandle,
  DraftSocketHandlers,
} from "../../../../../../lib/draft-socket";
import { useAuthStore } from "../../../../../../store/auth.store";
import type {
  DraftRoomApiResponse,
  DraftSocketSyncResponse,
} from "../../../../../../types/draft";

let currentSearchParams = new URLSearchParams();
let replacedUrls: string[] = [];
let capturedSocketHandlers: DraftSocketHandlers | null = null;
let syncEventsResponder:
  | ((afterSequence?: number) => Promise<DraftSocketSyncResponse | null>)
  | null = null;
let syncEventsCalls: Array<number | undefined> = [];

const mockRouter = {
  push: (url: string) => {
    replacedUrls.push(url);
  },
  replace: (url: string) => {
    replacedUrls.push(url);
    const idx = url.indexOf("?");
    currentSearchParams = new URLSearchParams(
      idx >= 0 ? url.slice(idx + 1) : "",
    );
  },
  refresh: () => {},
};

const mockActiveFederation = {
  isHydrated: true,
  memberships: [
    {
      federationId: "fed-1",
      role: "owner",
      clubId: "club-1",
    },
  ],
  membershipsError: null,
  activeMembership: null,
  selectFederation: () => {},
  refreshMemberships: async () => {},
  openJoinInviteModal: () => {},
};

mock.module("next/navigation", {
  namedExports: {
    usePathname: () => "/app/federations/fed-1/draft",
    useRouter: () => mockRouter,
    useSearchParams: () => currentSearchParams,
  },
});

mock.module("../../../../../../components/active-federation-provider", {
  namedExports: {
    useActiveFederation: () => mockActiveFederation,
  },
});

mock.module("../../../../../../lib/draft-socket", {
  namedExports: {
    createDraftRoomSocket: (params: {
      handlers: DraftSocketHandlers;
    }): DraftRoomSocketHandle => {
      capturedSocketHandlers = params.handlers;
      return {
        disconnect: () => {},
        reconnect: () => {},
        syncEvents: async (afterSequence?: number) => {
          syncEventsCalls.push(afterSequence);
          if (syncEventsResponder) {
            return syncEventsResponder(afterSequence);
          }
          return null;
        },
      };
    },
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let renderHook: typeof import("@testing-library/react").renderHook;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let useFederationDraftRoom: typeof import("./use-federation-draft-room").useFederationDraftRoom;

const originalGet = api.get.bind(api);
const originalPost = api.post.bind(api);
const originalPatch = api.patch.bind(api);
const originalPut = api.put.bind(api);

function makePool(): DraftPlayer[] {
  const players: DraftPlayer[] = [];
  const specs = [
    { pos: "GK", count: 4, baseOvr: 84 },
    { pos: "CB", count: 10, baseOvr: 85 },
    { pos: "CM", count: 10, baseOvr: 86 },
    { pos: "CF", count: 6, baseOvr: 92 },
  ];
  let seq = 1;
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i += 1) {
      players.push({
        id: `p-${seq}`,
        name: `Atleta ${spec.pos} ${seq}`,
        position: spec.pos,
        overall: Math.max(70, spec.baseOvr - i),
        nationality: "Brazil",
        originalClub: "PES FC",
        growthType: 51,
      });
      seq += 1;
    }
  }
  return players;
}

function makeDraftResponse(
  overrides: {
    status?: DraftRoomState["status"];
    mode?: DraftRoomState["config"]["draftMode"];
    activeAuction?: DraftOpeningAuctionLot | null;
    sequence?: number;
    timezone?: string;
    clubDrawPending?: boolean;
    serverNonce?: string | null;
    openingAuctionFeasibility?: DraftRoomApiResponse["openingAuctionFeasibility"];
  } = {},
): DraftRoomApiResponse {
  const mode = overrides.mode ?? "opening_auction";
  const status = overrides.status ?? "live";
  const pool = makePool();
  const clubs: DraftRoomClub[] = [
    {
      id: "club-1",
      name: "Arsenal",
      abbreviation: "ARS",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 0,
      managerId: "m-1",
      managerName: "Tec 1",
      initialBudget: 50_000_000,
      remainingBudget: 50_000_000,
      availableBalance: 50_000_000,
      escrowReserved: 0,
      isUserClub: true,
    },
    {
      id: "club-2",
      name: "Chelsea",
      abbreviation: "CHE",
      logoUrl: "",
      divisionId: "div-1",
      divisionName: "Série A",
      divisionLevel: 1,
      orderIndex: 1,
      managerId: "m-2",
      managerName: "Tec 2",
      initialBudget: 50_000_000,
      remainingBudget: 50_000_000,
      availableBalance: 50_000_000,
      escrowReserved: 0,
      isUserClub: false,
    },
  ];
  const positionCounts = {
    goalkeepers: 1,
    defenders: 4,
    midfielders: 4,
    forwards: 2,
  };
  const schedule = buildDraftTurnSchedule({
    clubs,
    draftMode: mode,
    positionCounts,
    preAllocations: [],
  });
  if (status === "live" && schedule[0]) {
    schedule[0] = { ...schedule[0], status: "active" };
  }

  return {
    sessionId: "sess-1",
    federationId: "fed-1",
    seasonId: "season-1",
    seasonStatus: "draft",
    timezone: overrides.timezone ?? "America/Sao_Paulo",
    allowVacantClubs: false,
    vacantClubs: [],
    clubAssignmentMode: "self_pick",
    clubDrawPending: overrides.clubDrawPending ?? false,
    serverNonce: overrides.serverNonce ?? null,
    openingAuctionFeasibility: overrides.openingAuctionFeasibility ?? null,
    serverNowMs: 1_765_000_000_000,
    viewer: {
      userId: "user-1",
      role: "owner",
      clubId: "club-1",
      canControlRoom: true,
    },
    roomState: {
      federationId: "fed-1",
      federationName: "Liga PES 6",
      seasonLabel: "Temporada 1",
      patchLabel: "PES 6 Vanilla",
      status,
      config: {
        configVersion: 1,
        engineVersion: "1.0.0",
        federationId: "fed-1",
        draftMode: mode,
        seed: "SEED-HOOK-1",
        clubOrderMode: "manual",
        divisionPriority: "lower_first",
        positionCounts,
        overallRules: [],
        balanceOvrEnabled: true,
        maxOvrSpreadTenths: 15,
        pickTimerSeconds: 60,
        timeoutPolicy: "auto_pick_best_fit",
        surplusPolicy: "free_agents",
        allowPostDeployReroll: true,
        maxPostDeployRerolls: 2,
        currencySymbol: "€",
        openingBidByOvrReference: false,
        openingBidMode: "fixed",
        fixedOpeningBid: 1_000_000,
        minBidIncrement: 500_000,
        minReservePerRemainingSlot: 1_000_000,
        auctionLotTimerSeconds: 45,
        auctionAntiSnipingWindowSec: 10,
        auctionAntiSnipingExtensionSec: 15,
        snapshotFingerprint: "fp-hook",
      },
      clubs,
      pool,
      preAllocations: [],
      schedule,
      currentSlotIndex: 0,
      turnStartedAtMs: 1_765_000_000_000,
      turnEndsAtMs: 1_765_000_060_000,
      pausedRemainingMs: null,
      picks: [],
      activeAuction: overrides.activeAuction ?? null,
      balancedSimulation: null,
      rerollsUsed: 0,
      shortlistsByClubId: {},
      auditLog: [
        {
          id: "ev-1",
          sequence: overrides.sequence ?? 1,
          action: "room_started",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Sala iniciada",
          configVersion: 1,
          timestampMs: 1_765_000_000_000,
          ruleWarningsCount: 0,
        },
      ],
      sequence: overrides.sequence ?? 1,
      version: overrides.sequence ?? 1,
    },
  };
}

function makeAxiosError(status: number, code: string): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    "Error",
    "ERR_BAD_REQUEST",
    { headers },
    undefined,
    {
      status,
      statusText: "ERR",
      headers,
      config: { headers },
      data: { code },
    },
  );
}

before(async () => {
  installedDom = installTestDom("https://thelegacy.local/app/federations/fed-1/draft");
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  renderHook = rtl.renderHook;
  act = rtl.act;
  waitFor = rtl.waitFor;
  const mod = await import("./use-federation-draft-room");
  useFederationDraftRoom = mod.useFederationDraftRoom;
});

afterEach(() => {
  cleanup();
  api.get = originalGet;
  api.post = originalPost;
  api.patch = originalPatch;
  api.put = originalPut;
  currentSearchParams = new URLSearchParams();
  replacedUrls = [];
  capturedSocketHandlers = null;
  syncEventsResponder = null;
  syncEventsCalls = [];
  useAuthStore.setState({
    accessToken: "jwt-valid",
    isHydrated: true,
    user: null,
  });
});

after(async () => {
  if (installedDom) {
    await installedDom.teardown();
  }
});

describe("useFederationDraftRoom (AUC-RT-01, DRF-FIN-01, A14-02/05/13/15)", () => {
  it("AUC-RT-01 (A14-13): aplica delta WS de lance sem disparar novo GET /draft e pausa dry-run da pool enquanto lote está aberto", async () => {
    let getCalls = 0;
    const initial = makeDraftResponse({ mode: "opening_auction", status: "live" });

    api.get = (async () => {
      getCalls += 1;
      return { data: initial };
    }) as typeof api.get;

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });

    const { result } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
      assert.ok(result.current.roomState !== null);
    });

    assert.equal(getCalls, 1);
    assert.equal(result.current.federationTimezone, "America/Sao_Paulo");
    // Sem lote aberto: pool avaliada com dryRun
    assert.ok(result.current.filteredPool[0]?.dryRun !== null);
    const originalPoolRef = result.current.roomState!.pool;

    const lot: DraftOpeningAuctionLot = {
      id: "lot-1",
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      nominatedByClubId: "club-1",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      openingBid: 1_500_000,
      currentBid: 1_500_000,
      leadingClubId: "club-1",
      minIncrement: 500_000,
      endsAtMs: 1_765_000_045_000,
      bids: [
        {
          id: "b-1",
          clubId: "club-1",
          clubName: "Arsenal",
          clubAbbreviation: "ARS",
          bidderName: "Tec 1",
          amount: 1_500_000,
          createdAtMs: 1_765_000_001_000,
          isInitialNomination: true,
        },
      ],
    };

    // Emite delta contíguo via WS (seq 2)
    act(() => {
      capturedSocketHandlers?.onStateChanged({
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        sequence: 2,
        action: "auction_nominated",
        status: "live",
        serverNowMs: 1_765_000_001_000,
        delta: {
          status: "live",
          sequence: 2,
          version: 2,
          configVersion: 1,
          currentSlotIndex: 0,
          turnStartedAtMs: 1_765_000_000_000,
          turnEndsAtMs: 1_765_000_045_000,
          pausedRemainingMs: null,
          auditEntry: {
            id: "ev-2",
            sequence: 2,
            action: "auction_nominated",
            actorName: "Tec 1",
            actorRole: "owner",
            summary: "Arsenal nomeou Atleta CF 25",
            configVersion: 1,
            timestampMs: 1_765_000_001_000,
            ruleWarningsCount: 0,
          },
          activeAuction: lot,
          clubBudgetUpdates: [
            {
              clubId: "club-1",
              remainingBudget: 50_000_000,
              availableBalance: 48_500_000,
              escrowReserved: 1_500_000,
            },
          ],
        },
      });
    });

    // Zero GET extra disparado; pool intacta; dry-run pausado enquanto lote aberto
    assert.equal(getCalls, 1);
    assert.equal(result.current.roomState!.sequence, 2);
    assert.equal(result.current.roomState!.pool, originalPoolRef);
    assert.equal(result.current.roomState!.activeAuction?.id, "lot-1");
    assert.equal(result.current.roomState!.clubs[0]?.escrowReserved, 1_500_000);
    assert.equal(result.current.filteredPool[0]?.dryRun, null);
  });

  it("AUC-RT-01 (A14-13): em gap de sequence usa draft:sync para aplicar deltas sem refetch completo", async () => {
    let getCalls = 0;
    const initial = makeDraftResponse({ mode: "snake", status: "live", sequence: 1 });
    api.get = (async () => {
      getCalls += 1;
      return { data: initial };
    }) as typeof api.get;

    syncEventsResponder = async () => ({
      ok: true,
      sessionId: "sess-1",
      currentSequence: 3,
      serverNowMs: 1_765_000_010_000,
      events: [
        {
          id: "ev-2",
          sequence: 2,
          action: "room_paused",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Pausado",
          configVersion: 1,
          timestampMs: 1_765_000_005_000,
          ruleWarningsCount: 0,
          delta: {
            status: "paused",
            sequence: 2,
            version: 2,
            configVersion: 1,
            currentSlotIndex: 0,
            turnStartedAtMs: 1_765_000_000_000,
            turnEndsAtMs: null,
            pausedRemainingMs: 55_000,
            auditEntry: {
              id: "ev-2",
              sequence: 2,
              action: "room_paused",
              actorName: "Owner",
              actorRole: "owner",
              summary: "Pausado",
              configVersion: 1,
              timestampMs: 1_765_000_005_000,
              ruleWarningsCount: 0,
            },
          },
        },
        {
          id: "ev-3",
          sequence: 3,
          action: "room_resumed",
          actorName: "Owner",
          actorRole: "owner",
          summary: "Retomado",
          configVersion: 1,
          timestampMs: 1_765_000_010_000,
          ruleWarningsCount: 0,
          delta: {
            status: "live",
            sequence: 3,
            version: 3,
            configVersion: 1,
            currentSlotIndex: 0,
            turnStartedAtMs: 1_765_000_010_000,
            turnEndsAtMs: 1_765_000_065_000,
            pausedRemainingMs: null,
            auditEntry: {
              id: "ev-3",
              sequence: 3,
              action: "room_resumed",
              actorName: "Owner",
              actorRole: "owner",
              summary: "Retomado",
              configVersion: 1,
              timestampMs: 1_765_000_010_000,
              ruleWarningsCount: 0,
            },
          },
        },
      ],
    });

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });
    const { result } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
    });

    // Chega seq 3 direto (gap sobre seq 1) -> chama draft:sync e atualiza sem GET /draft
    act(() => {
      capturedSocketHandlers?.onStateChanged({
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        sequence: 3,
        action: "room_resumed",
        status: "live",
        serverNowMs: 1_765_000_010_000,
        delta: {
          status: "live",
          sequence: 3,
          version: 3,
          configVersion: 1,
          currentSlotIndex: 0,
          turnStartedAtMs: 1_765_000_010_000,
          turnEndsAtMs: 1_765_000_065_000,
          pausedRemainingMs: null,
          auditEntry: {
            id: "ev-3",
            sequence: 3,
            action: "room_resumed",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Retomado",
            configVersion: 1,
            timestampMs: 1_765_000_010_000,
            ruleWarningsCount: 0,
          },
        },
      });
    });

    await waitFor(() => {
      assert.equal(result.current.roomState?.sequence, 3);
    });
    assert.deepEqual(syncEventsCalls, [1]);
    assert.equal(getCalls, 1);
  });

  it("DRF-FIN-01 / DRF-CFG-01 (A14-02, A14-05, A14-15): envia PATCH lobby/auction-config, openingBidOverride na nomeação e seedTag no reroll", async () => {
    const initial = makeDraftResponse({
      mode: "opening_auction",
      status: "live",
      timezone: "Europe/Lisbon",
    });
    const patchCalls: Array<{ url: string; body: unknown }> = [];
    const postCalls: Array<{ url: string; body: unknown }> = [];

    api.get = (async () => ({ data: initial })) as typeof api.get;
    api.patch = (async (url: string, body?: unknown) => {
      patchCalls.push({ url, body });
      return {
        data: {
          ...initial,
          openingAuctionFeasibility: {
            feasible: true,
            roomFeasible: true,
            blockingReason: null,
            effectiveFloorPerSlot: 1_000_000,
            clubDeficits: [],
            minRequiredBudgetByClubId: { "club-1": 11_000_000 },
          },
        },
      };
    }) as typeof api.patch;
    api.post = (async (url: string, body?: unknown) => {
      postCalls.push({ url, body });
      return { data: initial };
    }) as typeof api.post;

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });
    const { result } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
    });

    // 1. Ajuste no Lobby
    act(() => {
      result.current.handleUpdateLobbyAuctionConfig({
        fixedOpeningBid: 1_000_000,
        clubBudgetAdjustments: [{ clubId: "club-1", targetBudget: 60_000_000 }],
      });
    });
    await waitFor(() => {
      assert.equal(patchCalls.length, 1);
      assert.equal(result.current.pendingAction, null);
    });
    assert.equal(patchCalls[0]?.url, "/federations/fed-1/draft/lobby/auction-config");

    // 2. Nomeação com openingBidOverride
    const player = initial.roomState.pool[0]!;
    act(() => {
      result.current.openPickConfirm(player);
    });
    act(() => {
      result.current.handleConfirmPick(3_500_000);
    });
    await waitFor(() => {
      assert.equal(postCalls.length, 1);
      assert.equal(result.current.pendingAction, null);
    });
    assert.equal(postCalls[0]?.url, "/federations/fed-1/draft/auction/nominate");
    assert.deepEqual(postCalls[0]?.body, {
      playerId: player.id,
      clubId: "club-1",
      openingBidOverride: 3_500_000,
    });

    // 3. Re-sorteio com seedTag (sem customSeed livre)
    act(() => {
      result.current.handleRerollBalanced("oficial-1");
    });
    await waitFor(() => {
      assert.equal(postCalls.length, 2);
      assert.equal(result.current.pendingAction, null);
    });
    assert.equal(postCalls[1]?.url, "/federations/fed-1/draft/balanced/reroll");
    assert.deepEqual(postCalls[1]?.body, { seedTag: "oficial-1" });
  });

  it("PLT-TEN-02 / estados-de-interface: trata 404 como isNotFound e erro 500 com mensagem neutra + reloadRoom", async () => {
    api.get = (async () => {
      throw makeAxiosError(404, "FEDERATION_NOT_FOUND");
    }) as typeof api.get;

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });
    const { result, unmount } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-other" }),
    );

    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
      assert.equal(result.current.isNotFound, true);
    });
    unmount();

    // Erro 500
    api.get = (async () => {
      throw makeAxiosError(500, "INTERNAL_SERVER_ERROR");
    }) as typeof api.get;
    const { result: errResult } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );
    await waitFor(() => {
      assert.equal(errResult.current.isLoading, false);
      assert.ok(errResult.current.loadError !== null);
    });
  });

  it("AUC-RT-01 [regressão 6C]: rajada de eventos durante draft:sync em voo não perde sequência posterior", async () => {
    let getCalls = 0;
    const initial = makeDraftResponse({ mode: "snake", status: "live", sequence: 1 });
    api.get = (async () => {
      getCalls += 1;
      return { data: initial };
    }) as typeof api.get;

    let resolveFirstSync: ((res: DraftSocketSyncResponse | null) => void) | null =
      null;
    let syncCount = 0;
    syncEventsResponder = (afterSeq) => {
      syncCount += 1;
      if (syncCount === 1) {
        return new Promise((resolve) => {
          resolveFirstSync = resolve;
        });
      }
      assert.equal(afterSeq, 3);
      return Promise.resolve({
        ok: true,
        sessionId: "sess-1",
        currentSequence: 4,
        serverNowMs: 1_765_000_020_000,
        events: [
          {
            id: "ev-4",
            sequence: 4,
            action: "room_paused",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Pausado novamente",
            configVersion: 1,
            timestampMs: 1_765_000_020_000,
            ruleWarningsCount: 0,
            delta: {
              status: "paused",
              sequence: 4,
              version: 4,
              configVersion: 1,
              currentSlotIndex: 0,
              turnStartedAtMs: 1_765_000_010_000,
              turnEndsAtMs: null,
              pausedRemainingMs: 45_000,
              auditEntry: {
                id: "ev-4",
                sequence: 4,
                action: "room_paused",
                actorName: "Owner",
                actorRole: "owner",
                summary: "Pausado novamente",
                configVersion: 1,
                timestampMs: 1_765_000_020_000,
                ruleWarningsCount: 0,
              },
            },
          },
        ],
      });
    };

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });
    const { result } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );
    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
    });

    // Chega seq 3 (gap sobre seq 1) iniciando 1º draft:sync(1)
    act(() => {
      capturedSocketHandlers?.onStateChanged({
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        sequence: 3,
        action: "room_resumed",
        status: "live",
        serverNowMs: 1_765_000_010_000,
        delta: {
          status: "live",
          sequence: 3,
          version: 3,
          configVersion: 1,
          currentSlotIndex: 0,
          turnStartedAtMs: 1_765_000_010_000,
          turnEndsAtMs: 1_765_000_065_000,
          pausedRemainingMs: null,
          auditEntry: {
            id: "ev-3",
            sequence: 3,
            action: "room_resumed",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Retomado",
            configVersion: 1,
            timestampMs: 1_765_000_010_000,
            ruleWarningsCount: 0,
          },
        },
      });
    });

    // Enquanto 1º sync está em voo, chega seq 4
    act(() => {
      capturedSocketHandlers?.onStateChanged({
        federationId: "fed-1",
        seasonId: "season-1",
        sessionId: "sess-1",
        sequence: 4,
        action: "room_paused",
        status: "paused",
        serverNowMs: 1_765_000_020_000,
        delta: {
          status: "paused",
          sequence: 4,
          version: 4,
          configVersion: 1,
          currentSlotIndex: 0,
          turnStartedAtMs: 1_765_000_010_000,
          turnEndsAtMs: null,
          pausedRemainingMs: 45_000,
          auditEntry: {
            id: "ev-4",
            sequence: 4,
            action: "room_paused",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Pausado novamente",
            configVersion: 1,
            timestampMs: 1_765_000_020_000,
            ruleWarningsCount: 0,
          },
        },
      });
    });

    // Resolve 1º sync retornando até seq 3 -> deve disparar automaticamente o 2º sync até seq 4!
    act(() => {
      resolveFirstSync?.({
        ok: true,
        sessionId: "sess-1",
        currentSequence: 3,
        serverNowMs: 1_765_000_010_000,
        events: [
          {
            id: "ev-2",
            sequence: 2,
            action: "room_paused",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Pausado",
            configVersion: 1,
            timestampMs: 1_765_000_005_000,
            ruleWarningsCount: 0,
            delta: {
              status: "paused",
              sequence: 2,
              version: 2,
              configVersion: 1,
              currentSlotIndex: 0,
              turnStartedAtMs: 1_765_000_000_000,
              turnEndsAtMs: null,
              pausedRemainingMs: 55_000,
              auditEntry: {
                id: "ev-2",
                sequence: 2,
                action: "room_paused",
                actorName: "Owner",
                actorRole: "owner",
                summary: "Pausado",
                configVersion: 1,
                timestampMs: 1_765_000_005_000,
                ruleWarningsCount: 0,
              },
            },
          },
          {
            id: "ev-3",
            sequence: 3,
            action: "room_resumed",
            actorName: "Owner",
            actorRole: "owner",
            summary: "Retomado",
            configVersion: 1,
            timestampMs: 1_765_000_010_000,
            ruleWarningsCount: 0,
            delta: {
              status: "live",
              sequence: 3,
              version: 3,
              configVersion: 1,
              currentSlotIndex: 0,
              turnStartedAtMs: 1_765_000_010_000,
              turnEndsAtMs: 1_765_000_065_000,
              pausedRemainingMs: null,
              auditEntry: {
                id: "ev-3",
                sequence: 3,
                action: "room_resumed",
                actorName: "Owner",
                actorRole: "owner",
                summary: "Retomado",
                configVersion: 1,
                timestampMs: 1_765_000_010_000,
                ruleWarningsCount: 0,
              },
            },
          },
        ],
      });
    });

    await waitFor(() => {
      assert.equal(result.current.roomState?.sequence, 4);
      assert.equal(result.current.roomState?.status, "paused");
    });
    assert.deepEqual(syncEventsCalls, [1, 3]);
    assert.equal(getCalls, 1);
  });

  it("FED-MEM-08: desativa isOperatingVacantClub durante lote aberto e handlePlaceAuctionBid envia sempre userClubId do técnico", async () => {
    const activeLot: DraftOpeningAuctionLot = {
      id: "lot-vac",
      slotIndex: 0,
      overallPickNumber: 1,
      roundNumber: 1,
      nominatedByClubId: "club-2",
      playerId: "p-25",
      playerName: "Atleta CF 25",
      playerPosition: "CF",
      category: "FWD",
      overall: 92,
      nationality: "Brazil",
      originalClub: "PES FC",
      openingBid: 2_000_000,
      currentBid: 2_000_000,
      leadingClubId: "club-2",
      minIncrement: 500_000,
      endsAtMs: 1_765_000_045_000,
      bids: [],
    };
    const initial = makeDraftResponse({
      mode: "opening_auction",
      status: "live",
      activeAuction: activeLot,
    });
    initial.allowVacantClubs = true;
    // Slot 0 pertence a clube vago (club-2 sem manager)
    initial.roomState.clubs[1] = {
      ...initial.roomState.clubs[1]!,
      managerId: null,
      managerName: null,
    };
    initial.roomState.schedule[0] = {
      ...initial.roomState.schedule[0]!,
      clubId: "club-2",
      status: "active",
    };

    const bidCalls: Array<{ url: string; body: unknown }> = [];
    api.get = (async () => ({ data: initial })) as typeof api.get;
    api.post = (async (url: string, body?: unknown) => {
      bidCalls.push({ url, body });
      return { data: initial };
    }) as typeof api.post;

    useAuthStore.setState({ accessToken: "jwt-valid", isHydrated: true });
    const { result } = renderHook(() =>
      useFederationDraftRoom({ federationId: "fed-1" }),
    );
    await waitFor(() => {
      assert.equal(result.current.isLoading, false);
    });

    assert.equal(result.current.isOperatingVacantClub, false);
    assert.equal(result.current.viewerOwnClubSummary?.club.id, "club-1");

    act(() => {
      result.current.handlePlaceAuctionBid(2_500_000);
    });
    await waitFor(() => {
      assert.equal(bidCalls.length, 1);
    });
    assert.equal(bidCalls[0]?.url, "/federations/fed-1/draft/auction/bids");
    assert.deepEqual(bidCalls[0]?.body, {
      amount: 2_500_000,
      clubId: "club-1",
    });
  });
});
