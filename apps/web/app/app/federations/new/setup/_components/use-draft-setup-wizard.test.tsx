import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { installTestDom } from "../../../../../../scripts/test-dom";
import { api } from "../../../../../../lib/api";
import { useAuthStore } from "../../../../../../store/auth.store";
import type { OptionFileCatalogResponse } from "../../../../../../lib/option-file.api";
import { WIZARD_STORAGE_KEYS } from "../../_shared/wizard-steps";
import {
  readStep1SetupStorage,
  readWizardStepStatuses,
} from "../../_shared/wizard-storage-schemas";
import { INITIAL_OVERALL_RULES, INITIAL_POSITION_COUNTS } from "./draft-setup-types";

const pushedRoutes: string[] = [];

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: (href: string) => pushedRoutes.push(href),
      replace: () => {},
      refresh: () => {},
    }),
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let draftSetupReducer: typeof import("./use-draft-setup-wizard").draftSetupReducer;
let useDraftSetupWizard: typeof import("./use-draft-setup-wizard").useDraftSetupWizard;

function buildSampleCatalog(snapshotId = "550e8400-e29b-41d4-a716-446655440001"): OptionFileCatalogResponse {
  const clubs = [
    {
      id: "c1",
      optClubIndex: 0,
      name: "Real Madrid",
      abbreviation: "RMA",
      primaryColorHex: "#ffffff",
      secondaryColorHex: "#000000",
    },
    {
      id: "c2",
      optClubIndex: 1,
      name: "Barcelona",
      abbreviation: "BAR",
      primaryColorHex: "#a50044",
      secondaryColorHex: "#004d98",
    },
  ];
  const players = [
    ...Array.from({ length: 6 }, (_, i) => ({
      id: `gk-${i + 1}`,
      optPlayerId: i + 1,
      name: `GK ${i + 1}`,
      nationality: "Brazil",
      originalClubName: "Real Madrid",
      originalClub: "Real Madrid",
      originalClubIndex: 0,
      overall: 80 + i,
      position: "GK",
      playablePositions: ["GK"],
      age: 26,
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
    })),
    ...Array.from({ length: 14 }, (_, i) => ({
      id: `def-${i + 1}`,
      optPlayerId: 100 + i,
      name: `DEF ${i + 1}`,
      nationality: "Brazil",
      originalClubName: "Barcelona",
      originalClub: "Barcelona",
      originalClubIndex: 1,
      overall: i < 2 ? 92 : i < 8 ? 84 : i < 11 ? 77 : 68,
      position: "CB",
      playablePositions: ["CB", "SB"],
      age: 25,
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
    })),
    ...Array.from({ length: 18 }, (_, i) => ({
      id: `mid-${i + 1}`,
      optPlayerId: 200 + i,
      name: `MID ${i + 1}`,
      nationality: "Spain",
      originalClubName: null,
      originalClub: "Sem Clube",
      originalClubIndex: null,
      overall: i < 2 ? 93 : i < 8 ? 85 : i < 13 ? 77 : 66,
      position: "CM",
      playablePositions: ["CM", "DM"],
      age: 24,
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
    })),
    ...Array.from({ length: 10 }, (_, i) => ({
      id: `fwd-${i + 1}`,
      optPlayerId: 300 + i,
      name: `FWD ${i + 1}`,
      nationality: "Argentina",
      originalClubName: "Real Madrid",
      originalClub: "Real Madrid",
      originalClubIndex: 0,
      overall: i < 2 ? 94 : i < 5 ? 83 : i < 7 ? 76 : 65,
      position: "CF",
      playablePositions: ["CF", "SS"],
      age: 23,
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
    })),
  ];

  return {
    snapshot: {
      id: snapshotId,
      name: "PES 6 Base",
      fileName: "KONAMI-WIN32PES6OPT",
      platform: "pc_raw",
      sha256: "a".repeat(64),
      projectionVersion: 2,
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount: clubs.length,
      playersCount: players.length,
      warnings: [],
      createdAt: "2026-12-27T00:00:00.000Z",
    },
    clubs,
    players,
  };
}

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/setup",
  );
  const testingLibrary = await import("@testing-library/react");
  cleanup = testingLibrary.cleanup;
  render = testingLibrary.render;
  act = testingLibrary.act;
  waitFor = testingLibrary.waitFor;

  const mod = await import("./use-draft-setup-wizard");
  draftSetupReducer = mod.draftSetupReducer;
  useDraftSetupWizard = mod.useDraftSetupWizard;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  pushedRoutes.length = 0;
  useAuthStore.setState({
    accessToken: "test-token",
    user: null,
    isHydrated: true,
  });
});

after(async () => {
  await installedDom?.teardown();
});

describe("draftSetupReducer & useDraftSetupWizard (A04-01, A04-02, A04-06, A04-10, A04-15)", () => {
  it("A04-06 / A04-15: deduplica seleções, faz clamp seguro em SET_POSITION_COUNT e suporta quick-fixes e REMOVE_OVERALL_RULES", () => {
    const initialState = {
      hasHydrated: true,
      optSnapshotId: "snap-1",
      optStatus: "idle" as const,
      optFileName: null,
      positionCounts: { ...INITIAL_POSITION_COUNTS },
      selectedClubIds: ["c1", "c2"],
      selectedPlayerIds: ["p1", "p2"],
      overallRules: INITIAL_OVERALL_RULES,
      preAllocatedPlayers: [],
      playerPositionCategoryFilter: "ALL" as const,
      playerOverallFilter: null,
    };

    const dedupClubs = draftSetupReducer(initialState, {
      type: "SET_SELECTED_CLUBS",
      clubIds: ["c1", "c2", "c1", "c3"],
    });
    assert.deepEqual(dedupClubs.selectedClubIds, ["c1", "c2", "c3"]);

    // SET_POSITION_COUNT respeita teto 32 e mínimo 1
    const clampedHigh = draftSetupReducer(initialState, {
      type: "SET_POSITION_COUNT",
      position: "forwards",
      value: 99,
    });
    // Outros setores = 2 + 6 + 8 = 16 -> máx forwards = 32 - 16 = 16
    assert.equal(clampedHigh.positionCounts.forwards, 16);

    const clampedLow = draftSetupReducer(initialState, {
      type: "SET_POSITION_COUNT",
      position: "goalkeepers",
      value: 0,
    });
    assert.equal(clampedLow.positionCounts.goalkeepers, 1);

    const reactivated = draftSetupReducer(initialState, {
      type: "REACTIVATE_CLUB",
      clubId: "c9",
    });
    assert.deepEqual(reactivated.selectedClubIds, ["c1", "c2", "c9"]);

    const reincluded = draftSetupReducer(initialState, {
      type: "REINCLUDE_PLAYER_IN_POOL",
      playerId: "p9",
    });
    assert.deepEqual(reincluded.selectedPlayerIds, ["p1", "p2", "p9"]);

    const trimmedRules = draftSetupReducer(initialState, {
      type: "REMOVE_OVERALL_RULES",
      ruleIds: ["ovr-elite"],
    });
    assert.equal(
      trimmedRules.overallRules.some((r) => r.id === "ovr-elite"),
      false,
    );
  });

  it("A04-01 / T04-07: persiste automaticamente alterações em sessionStorage e publica status para o WizardStepHeader", async () => {
    const catalog = buildSampleCatalog();
    let hookApi: ReturnType<typeof useDraftSetupWizard> | null = null;

    function Harness() {
      const apiRef = useDraftSetupWizard(catalog);
      hookApi = apiRef;
      return <div data-valid={String(apiRef.validation.isValid)} />;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.ok(hookApi);
      assert.equal(hookApi.validation.isValid, true);
    });

    act(() => {
      hookApi!.applySquadPreset({
        goalkeepers: 2,
        defenders: 5,
        midfielders: 6,
        forwards: 3,
      });
    });

    await waitFor(() => {
      const saved = readStep1SetupStorage();
      assert.ok(saved);
      assert.equal(saved.positionCounts?.defenders, 5);
      assert.equal(saved.positionCounts?.forwards, 3);
      assert.equal(readWizardStepStatuses()["1"]?.isValid, true);
    });

    // Força pendência bloqueante (< 2 clubes) e verifica status publicado
    act(() => {
      hookApi!.setSelectedClubIds(["c1"]);
    });

    await waitFor(() => {
      const statuses = readWizardStepStatuses();
      assert.equal(statuses["1"]?.isValid, false);
      assert.ok((statuses["1"]?.blockingErrorsCount ?? 0) >= 1);
    });
  });

  it("A04-02: não corrompe nem sobrescreve rascunho de OPT customizado em sessionStorage quando o fetch do snapshot falha", async () => {
    const customSnapshotId = "550e8400-e29b-41d4-a716-446655449999";
    const originalDraft = {
      schemaVersion: 1,
      optSnapshotId: customSnapshotId,
      optStatus: "completed",
      optFileName: "MEU_PATCH_CUSTOM.opt",
      positionCounts: {
        goalkeepers: 2,
        defenders: 6,
        midfielders: 8,
        forwards: 4,
      },
      selectedClubIds: ["custom-club-1", "custom-club-2"],
      selectedPlayerIds: ["custom-p1", "custom-p2"],
      overallRules: [{ id: "r1", range: { min: 1, max: 60 }, quantity: 5 }],
      preAllocatedPlayers: [],
    };
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify(originalDraft),
    );

    useAuthStore.setState({
      accessToken: "valid-token",
      user: null,
      isHydrated: true,
    });

    const getMock = mock.method(api, "get", async () => {
      throw new AxiosError(
        "Server Error",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status: 500,
          statusText: "Internal Server Error",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "INTERNAL_SERVER_ERROR" },
        },
      );
    });

    let hookApi: ReturnType<typeof useDraftSetupWizard> | null = null;
    function Harness() {
      const apiRef = useDraftSetupWizard();
      hookApi = apiRef;
      return <div />;
    }

    try {
      render(<Harness />);

      await waitFor(() => {
        assert.ok(hookApi?.snapshotLoadError);
      });

      // Rascunho salvo com OPT customizado permanece 100% intacto no sessionStorage!
      const savedAfterError = readStep1SetupStorage();
      assert.equal(savedAfterError?.optSnapshotId, customSnapshotId);
      assert.equal(savedAfterError?.optFileName, "MEU_PATCH_CUSTOM.opt");
      assert.deepEqual(savedAfterError?.selectedClubIds, [
        "custom-club-1",
        "custom-club-2",
      ]);
      assert.equal(hookApi!.validation.isValid, false);
    } finally {
      getMock.mock.restore();
    }
  });

  it("A04-01: hidratação com rascunho pré-existente não sobrescreve sessionStorage com defaults ao desmontar rapidamente", async () => {
    const catalog = buildSampleCatalog();
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        schemaVersion: 1,
        optSnapshotId: catalog.snapshot?.id ?? null,
        optStatus: "idle",
        optFileName: null,
        positionCounts: {
          goalkeepers: 3,
          defenders: 5,
          midfielders: 6,
          forwards: 3,
        },
        selectedClubIds: ["c1", "c2"],
        selectedPlayerIds: catalog.players.map((p) => p.id),
        overallRules: [{ id: "custom-1", range: { min: 70, max: 99 }, quantity: 4 }],
        preAllocatedPlayers: [],
      }),
    );

    let hookApi: ReturnType<typeof useDraftSetupWizard> | null = null;
    function Harness() {
      const apiRef = useDraftSetupWizard(catalog);
      hookApi = apiRef;
      return <div data-gk={String(apiRef.state.positionCounts.goalkeepers)} />;
    }

    const view = render(<Harness />);
    // Desmonta imediatamente após commit inicial / hidratação
    view.unmount();

    const persisted = readStep1SetupStorage();
    assert.ok(persisted);
    assert.equal(persisted.positionCounts?.goalkeepers, 3);
    assert.equal(persisted.positionCounts?.defenders, 5);
    assert.equal(persisted.overallRules?.[0]?.id, "custom-1");
    assert.ok(hookApi);
  });

  it("A04-01: preserva seleção vazia intencional ([]) salva em sessionStorage e recai no default apenas para IDs de outro catálogo", async () => {
    const catalog = buildSampleCatalog();
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        schemaVersion: 1,
        optSnapshotId: catalog.snapshot?.id ?? null,
        optStatus: "idle",
        optFileName: null,
        positionCounts: INITIAL_POSITION_COUNTS,
        selectedClubIds: [],
        selectedPlayerIds: [],
        overallRules: INITIAL_OVERALL_RULES,
        preAllocatedPlayers: [],
      }),
    );

    let hookApi: ReturnType<typeof useDraftSetupWizard> | null = null;
    function Harness() {
      const apiRef = useDraftSetupWizard(catalog);
      hookApi = apiRef;
      return <div />;
    }

    const firstRender = render(<Harness />);
    await waitFor(() => {
      assert.equal(hookApi?.state.hasHydrated, true);
    });
    assert.deepEqual(hookApi!.state.selectedClubIds, []);
    assert.deepEqual(hookApi!.state.selectedPlayerIds, []);
    firstRender.unmount();

    // Agora testa IDs órfãos de outro catálogo -> deve recair para defaults do catálogo atual
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        schemaVersion: 1,
        optSnapshotId: catalog.snapshot?.id ?? null,
        optStatus: "idle",
        optFileName: null,
        positionCounts: INITIAL_POSITION_COUNTS,
        selectedClubIds: ["other-opt-club-1", "other-opt-club-2"],
        selectedPlayerIds: ["other-opt-player-1"],
        overallRules: INITIAL_OVERALL_RULES,
        preAllocatedPlayers: [],
      }),
    );

    render(<Harness />);
    await waitFor(() => {
      assert.equal(hookApi?.state.hasHydrated, true);
      assert.deepEqual(hookApi?.state.selectedClubIds, ["c1", "c2"]);
      assert.equal(hookApi?.state.selectedPlayerIds.length, catalog.players.length);
    });
  });

  it("A04-02 / A04-10: falha HTTP 500 em resetToDefaultCatalog preserva OPT customizado e pré-alocações", async () => {
    const customId = "550e8400-e29b-41d4-a716-446655448888";
    const baseCatalog = buildSampleCatalog(customId);
    const customCatalog: OptionFileCatalogResponse = {
      ...baseCatalog,
      snapshot: {
        ...baseCatalog.snapshot!,
        id: customId,
        name: "Patch Custom",
        fileName: "PATCH_CUSTOM.opt",
        isDefaultTemplate: false,
        isOfficialTemplate: false,
      },
    };

    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step1Setup,
      JSON.stringify({
        schemaVersion: 1,
        optSnapshotId: customId,
        optStatus: "completed",
        optFileName: "PATCH_CUSTOM.opt",
        positionCounts: INITIAL_POSITION_COUNTS,
        selectedClubIds: ["c1", "c2"],
        selectedPlayerIds: customCatalog.players.map((p) => p.id),
        overallRules: INITIAL_OVERALL_RULES,
        preAllocatedPlayers: [
          {
            id: "alloc-1",
            playerId: "gk-1",
            name: "GK 1",
            positions: ["GK"],
            allocatedClubId: "c1",
            allocatedAt: "Real Madrid",
            overall: 80,
          },
        ],
      }),
    );

    const getMock = mock.method(api, "get", async (url: string) => {
      if (url === `/option-file/snapshots/${customId}`) {
        return { data: customCatalog };
      }
      throw new AxiosError(
        "Server Error",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status: 500,
          statusText: "Internal Server Error",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { code: "INTERNAL_SERVER_ERROR" },
        },
      );
    });

    let hookApi: ReturnType<typeof useDraftSetupWizard> | null = null;
    function Harness() {
      const apiRef = useDraftSetupWizard();
      hookApi = apiRef;
      return <div />;
    }

    try {
      render(<Harness />);

      await waitFor(() => {
        assert.equal(hookApi?.state.hasHydrated, true);
        assert.equal(hookApi?.state.optStatus, "completed");
        assert.equal(hookApi?.state.preAllocatedPlayers.length, 1);
      });

      act(() => {
        hookApi!.resetToDefaultCatalog();
      });

      await waitFor(() => {
        assert.ok(hookApi?.snapshotLoadError);
      });

      // OPT customizado e pré-alocações devem estar preservados em memória e em sessionStorage
      assert.equal(hookApi!.state.optSnapshotId, customId);
      assert.equal(hookApi!.state.optStatus, "completed");
      assert.equal(hookApi!.state.optFileName, "PATCH_CUSTOM.opt");
      assert.equal(hookApi!.state.preAllocatedPlayers.length, 1);

      const persisted = readStep1SetupStorage();
      assert.equal(persisted?.optSnapshotId, customId);
      assert.equal(persisted?.optStatus, "completed");
      assert.equal(persisted?.preAllocatedPlayers?.length, 1);
    } finally {
      getMock.mock.restore();
    }
  });
});
