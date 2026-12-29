import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import {
  EMPTY_OPT_CATALOG,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import type { WizardOptCatalogState } from "../../_shared/wizard-opt-catalog-provider";
import { WIZARD_STORAGE_KEYS } from "../../_shared/wizard-steps";
import {
  readStep3FinancesStorage,
  readWizardStepStatuses,
  writeStep1SetupStorage,
  writeStep2CompetitionsStorage,
  writeStep3FinancesStorage,
} from "../../_shared/wizard-storage-schemas";
import { createInitialCompetitionsForClubs } from "../../competitions/_components/types";
import { createInitialFinancesConfig } from "./finances-types";
import { validateFinancesConfig } from "./finances-validation";

const pushedRoutes: string[] = [];
let mockOptCatalogState: WizardOptCatalogState | null = null;

mock.module("next/navigation", {
  namedExports: {
    useRouter: () => ({
      push: (href: string) => pushedRoutes.push(href),
      replace: () => {},
      refresh: () => {},
    }),
  },
});

mock.module("../../_shared/use-active-opt-catalog", {
  namedExports: {
    useActiveOptCatalog: (
      initialCatalog?: OptionFileCatalogResponse,
    ): WizardOptCatalogState => {
      if (mockOptCatalogState) {
        return mockOptCatalogState;
      }
      const cat = initialCatalog ?? EMPTY_OPT_CATALOG;
      return {
        catalog: cat,
        defaultCatalog: cat,
        setCatalog: () => {},
        resetToDefault: async () => cat,
        retry: () => {},
        isLoadingSnapshot: false,
        isSnapshotSettled: true,
        snapshotLoadError: null,
        snapshotErrorCode: null,
        snapshotFallbackNotice: null,
      };
    },
  },
});

let installedDom: ReturnType<typeof installTestDom> | null = null;
let cleanup: typeof import("@testing-library/react").cleanup;
let render: typeof import("@testing-library/react").render;
let act: typeof import("@testing-library/react").act;
let waitFor: typeof import("@testing-library/react").waitFor;
let financesWizardReducer: typeof import("./use-finances-wizard").financesWizardReducer;
let createInitialFinancesWizardState: typeof import("./use-finances-wizard").createInitialFinancesWizardState;
let useFinancesWizard: typeof import("./use-finances-wizard").useFinancesWizard;

function buildSampleCatalog(clubsCount = 6): OptionFileCatalogResponse {
  const clubs = Array.from({ length: clubsCount }, (_, idx) => ({
    id: `club-${idx + 1}`,
    optClubIndex: idx,
    name: `Clube ${idx + 1}`,
    abbreviation: `C${String(idx + 1).padStart(2, "0")}`,
    primaryColorHex: "#ffffff",
    secondaryColorHex: "#000000",
  }));
  const positions = ["GK", "CB", "CMF", "CF"];
  const players = Array.from({ length: 140 }, (_, idx) => {
    const clubIdx = idx % clubs.length;
    const clubName = clubs[clubIdx]!.name;
    return {
      id: `player-${idx + 1}`,
      optPlayerId: idx + 1,
      name: `Atleta ${idx + 1}`,
      position: positions[idx % positions.length]!,
      playablePositions: [positions[idx % positions.length]!],
      overall: idx === 0 ? 45 : 70 + (idx % 25),
      age: 24,
      nationality: "Brazil",
      originalClubName: clubName,
      originalClub: clubName,
      originalClubIndex: clubIdx,
      attributes8: {
        condition: 6,
        consistency: 6,
        weakFootFrequency: 5,
        weakFootAccuracy: 5,
      },
    };
  });

  return {
    snapshot: {
      id: "550e8400-e29b-41d4-a716-446655440088",
      name: "PES 6 Default",
      fileName: "KONAMI-WIN32PES6OPT",
      platform: "pc_raw",
      sha256: "c".repeat(64),
      isOfficialTemplate: true,
      isDefaultTemplate: true,
      clubsCount: clubs.length,
      playersCount: players.length,
      warnings: [],
      createdAt: "2026-12-28T00:00:00.000Z",
    },
    clubs,
    players,
  };
}

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/finances",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  act = rtl.act;
  waitFor = rtl.waitFor;

  const mod = await import("./use-finances-wizard");
  financesWizardReducer = mod.financesWizardReducer;
  createInitialFinancesWizardState = mod.createInitialFinancesWizardState;
  useFinancesWizard = mod.useFinancesWizard;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  pushedRoutes.length = 0;
  mockOptCatalogState = null;
});

after(async () => {
  await installedDom?.teardown();
});

describe("financesWizardReducer (A08-08, T02-06, T02-08, T04-02, A08-14)", () => {
  it("T04-02 / A08-08 / T02-06 / T02-08: HYDRATE ordena divisões, poda chaves órfãs de overrides e limpa semifinalistAmount sem semifinais", () => {
    const catalog = buildSampleCatalog(4);
    const initial = createInitialFinancesWizardState(catalog);

    const hydrated = financesWizardReducer(initial, {
      type: "HYDRATE",
      divisions: [
        {
          id: "div-2",
          name: "Série B",
          acronym: "SRB",
          divisionLevel: 2,
          clubsCount: 2,
          clubIds: ["club-3", "club-4"],
          color: "#00e3fd",
          roundsCount: 2,
          matchesPerClub: 2,
        },
        {
          id: "div-1",
          name: "Série A",
          acronym: "SRA",
          divisionLevel: 1,
          clubsCount: 2,
          clubIds: ["club-1", "club-2"],
          color: "#9cff93",
          roundsCount: 2,
          matchesPerClub: 2,
        },
      ],
      cups: [
        {
          id: "cup-final-only",
          name: "Copa 2 Grupos",
          acronym: "C2G",
          category: "main",
          color: "#bf5af2",
          totalSlots: 4,
          cupFormat: "groups_knockout",
          groupsCount: 2,
          advancePerGroup: 1,
        },
      ],
      clubs: catalog.clubs.map((c) => ({
        id: c.id,
        name: c.name,
        abbreviation: c.abbreviation,
      })),
      squadSize: 20,
      poolOveralls: [80, 45],
      loansEnabled: true,
      marketWindowRegime: "always_open",
      openingAuctionContext: { draftMode: null },
      configPatch: {
        matchBonusOverridesByCompetition: {
          "div-1": {
            mode: "disabled",
            winBonusEnabled: false,
            winBonusAmount: 0,
            drawBonusEnabled: false,
            drawBonusAmount: 0,
            goalScoredBonusEnabled: false,
            goalScoredBonusAmount: 0,
            cleanSheetBonusEnabled: false,
            cleanSheetBonusAmount: 0,
            lossPenaltyEnabled: false,
            lossPenaltyAmount: 0,
          },
          "deleted-comp": {
            mode: "disabled",
            winBonusEnabled: false,
            winBonusAmount: 0,
            drawBonusEnabled: false,
            drawBonusAmount: 0,
            goalScoredBonusEnabled: false,
            goalScoredBonusAmount: 0,
            cleanSheetBonusEnabled: false,
            cleanSheetBonusAmount: 0,
            lossPenaltyEnabled: false,
            lossPenaltyAmount: 0,
          },
        },
        individualPrizeOverridesByCompetition: {
          "deleted-comp": {
            mode: "custom",
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 1_000_000,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: false,
            topAssisterPrizeAmount: 0,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: false,
            highestAvgRatingPrizeAmount: 0,
          },
        },
        cupPrizesByCup: {
          "cup-final-only": {
            enabled: true,
            championAmount: 10_000_000,
            runnerUpAmount: 4_000_000,
            semifinalistAmount: 2_000_000,
          },
        },
      },
      hasSavedDraft: true,
    });

    assert.deepEqual(
      hydrated.divisions.map((d) => d.id),
      ["div-1", "div-2"],
    );
    assert.equal(hydrated.clubs[0]?.divisionId, "div-1");
    assert.equal(hydrated.clubs[2]?.divisionId, "div-2");
    assert.equal(
      "deleted-comp" in hydrated.config.matchBonusOverridesByCompetition,
      false,
    );
    assert.equal(
      "div-1" in hydrated.config.matchBonusOverridesByCompetition,
      true,
    );
    assert.equal(
      "deleted-comp" in hydrated.config.individualPrizeOverridesByCompetition,
      false,
    );
    assert.equal(
      hydrated.config.cupPrizesByCup["cup-final-only"]?.semifinalistAmount,
      null,
    );
  });

  it("A08-14 / A08-08: ignora APPLY_BUDGET_TO_ALL_CLUBS com valor <= 0 e executa CLAMP_DIVISION_POSITION_PRIZES", () => {
    const catalog = buildSampleCatalog(4);
    let state = createInitialFinancesWizardState(catalog);
    const originalBudget = state.config.clubBudgets["club-1"];

    state = financesWizardReducer(state, {
      type: "APPLY_BUDGET_TO_ALL_CLUBS",
      amount: 0,
    });
    assert.equal(state.config.clubBudgets["club-1"], originalBudget);

    const divId = state.divisions[0]!.id;
    state = financesWizardReducer(state, {
      type: "ADD_POSITION_PRIZE_ROW",
      divisionId: divId,
      row: { id: "overflow", positionFrom: 3, positionTo: 12, amount: 1_000_000 },
    });
    state = financesWizardReducer(state, {
      type: "CLAMP_DIVISION_POSITION_PRIZES",
      divisionId: divId,
    });
    const rows = state.config.positionPrizesByDivision[divId] ?? [];
    assert.ok(rows.every((r) => r.positionTo <= state.divisions[0]!.clubsCount));
  });

  it("A08-06 / A08-08 / FIN-CAP-01: HYDRATE a partir de EMPTY_OPT_CATALOG não herda faixas dummy de 16 clubes em liga de 4 clubes e desligar salariesEnabled desliga salaryCapEnabled", () => {
    // Em produção, page.tsx monta sem initialCatalog -> estado inicial usa EMPTY_OPT_CATALOG (fallback 16 clubes)
    const preHydrationState = createInitialFinancesWizardState(EMPTY_OPT_CATALOG);
    assert.ok(
      (preHydrationState.config.positionPrizesByDivision["league-serie-a"] ?? []).some(
        (row) => row.positionTo === 8,
      ),
    );

    const catalog4 = buildSampleCatalog(4);
    const clubIds = catalog4.clubs.map((c) => c.id);
    const hydrated = financesWizardReducer(preHydrationState, {
      type: "HYDRATE",
      divisions: [
        {
          id: "league-serie-a",
          name: "Série A",
          acronym: "SRA",
          divisionLevel: 1,
          clubsCount: 4,
          clubIds,
          color: "#9cff93",
          roundsCount: 6,
          matchesPerClub: 6,
        },
      ],
      cups: [],
      clubs: catalog4.clubs.map((c) => ({
        id: c.id,
        name: c.name,
        abbreviation: c.abbreviation,
      })),
      squadSize: 20,
      poolOveralls: [75, 80, 85],
      loansEnabled: true,
      marketWindowRegime: "always_open",
      openingAuctionContext: { draftMode: null },
      configPatch: undefined,
      hasSavedDraft: false,
    });

    const rows = hydrated.config.positionPrizesByDivision["league-serie-a"] ?? [];
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => r.positionTo <= 4));

    const validation = validateFinancesConfig({
      config: hydrated.config,
      divisions: hydrated.divisions,
      clubs: hydrated.clubs,
      cups: hydrated.cups,
      loansEnabled: true,
    });
    assert.equal(validation.isValid, true);

    // Desligar salários desliga automaticamente salaryCapEnabled para manter paridade com DeployFinancesDto
    let withCap = financesWizardReducer(hydrated, {
      type: "UPDATE_CONFIG",
      patch: { salaryCapEnabled: true, salaryCapAmount: 0 },
    });
    assert.equal(withCap.config.salaryCapEnabled, true);
    withCap = financesWizardReducer(withCap, {
      type: "UPDATE_CONFIG",
      patch: { salariesEnabled: false },
    });
    assert.equal(withCap.config.salariesEnabled, false);
    assert.equal(withCap.config.salaryCapEnabled, false);
  });
});

describe("useFinancesWizard hook (A08-06, T04-07, T05-06)", () => {
  it("A08-06 / T04-07 / T05-06: hidrata rascunhos legados, faz auto-save contínuo, publica status no header e sincroniza loansEnabled com Passo 04", async () => {
    const catalog = buildSampleCatalog(6);
    const clubIds = catalog.clubs.map((c) => c.id);
    const step2Init = createInitialCompetitionsForClubs(clubIds);

    writeStep1SetupStorage({
      optSnapshotId: catalog.snapshot!.id,
      optStatus: "completed",
      optFileName: "KONAMI-WIN32PES6OPT",
      positionCounts: {
        goalkeepers: 2,
        defenders: 6,
        midfielders: 8,
        forwards: 4,
      },
      selectedClubIds: clubIds,
      selectedPlayerIds: catalog.players.map((p) => p.id),
      overallRules: [],
      preAllocatedPlayers: [],
    });
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: step2Init.leagues,
      cups: step2Init.cups,
    });

    // Grava Passo 03 legado real (sem os nomes novos `*Percent` / `topAssister*`, apenas legados `*Pct` / `assistLeader*`)
    const baseLegacy = { ...createInitialFinancesConfig([], []) } as Record<
      string,
      unknown
    >;
    delete baseLegacy.marketPurchaseTaxPercent;
    delete baseLegacy.playerReleaseRefundPercent;
    delete baseLegacy.topAssisterPrizeEnabled;
    delete baseLegacy.topAssisterPrizeAmount;

    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step3Finances,
      JSON.stringify({
        config: {
          ...baseLegacy,
          seasonRolloverMode: "reset",
          salaryBillingCycle: "season_upfront",
          marketPurchaseTaxEnabled: true,
          marketPurchaseTaxPct: 7,
          assistLeaderPrizeEnabled: true,
          assistLeaderPrizeAmount: 2_200_000,
        },
      }),
    );

    // Grava Passo 04 existente com config.loansEnabled = true
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify({
        loansEnabled: true,
        config: {
          loansEnabled: true,
          windowRegime: "always_open",
          resultDetailLevel: "full_with_cards",
        },
      }),
    );

    let hookApi: ReturnType<typeof useFinancesWizard> | null = null;
    function Harness() {
      hookApi = useFinancesWizard(catalog);
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.ok(hookApi);
      assert.equal(hookApi.config.marketPurchaseTaxPercent, 7);
      assert.equal(hookApi.config.topAssisterPrizeEnabled, true);
      assert.equal(hookApi.config.topAssisterPrizeAmount, 2_200_000);
      assert.equal(hookApi.config.seasonRolloverMode, "accumulate");
      assert.equal(hookApi.config.salaryBillingCycle, "per_closed_round");
    });

    // Auto-save contínuo já deve persistir no formato canônico
    await act(async () => {
      hookApi!.updateConfig({ singleBudget: 85_000_000, budgetMode: "single_value" });
    });

    await waitFor(() => {
      const persisted = readStep3FinancesStorage();
      assert.equal(persisted?.config?.budgetMode, "single_value");
      assert.equal(persisted?.config?.singleBudget, 85_000_000);
      const statuses = readWizardStepStatuses();
      assert.equal(statuses["3"]?.isValid, true);
    });

    // Sincronização completa de loansEnabled atualiza raiz + config.loansEnabled no step4Market
    await act(async () => {
      hookApi!.setLoansEnabled(false);
    });
    const rawStep4 = JSON.parse(
      window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step4Market) ?? "{}",
    ) as { loansEnabled?: boolean; config?: { loansEnabled?: boolean } };
    assert.equal(rawStep4.loansEnabled, false);
    assert.equal(rawStep4.config?.loansEnabled, false);
  });

  it("A08-06: respeita windowRegime = closed do Passo 04 ocultando seletor de empréstimos", async () => {
    const catalog = buildSampleCatalog(6);
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify({
        loansEnabled: true,
        config: {
          loansEnabled: true,
          windowRegime: "closed",
        },
      }),
    );

    let hookApi: ReturnType<typeof useFinancesWizard> | null = null;
    function Harness() {
      hookApi = useFinancesWizard(catalog);
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.ok(hookApi);
      assert.equal(hookApi.marketWindowRegime, "closed");
      assert.equal(hookApi.loansEnabled, false);
    });
  });

  it("A08-06 / T05-06: loading e erro do catálogo OPT preservam step3Finances salvo intacto e bloqueiam saveDraft e setLoansEnabled", async () => {
    // Grava rascunho prévio do Passo 03 e Passo 04 antes de montar sob erro/loading
    writeStep3FinancesStorage({
      budgetMode: "single_value",
      singleBudget: 77_000_000,
    });
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify({ loansEnabled: true, config: { loansEnabled: true } }),
    );

    mockOptCatalogState = {
      catalog: EMPTY_OPT_CATALOG,
      defaultCatalog: EMPTY_OPT_CATALOG,
      setCatalog: () => {},
      resetToDefault: async () => EMPTY_OPT_CATALOG,
      retry: () => {},
      isLoadingSnapshot: true,
      isSnapshotSettled: false,
      snapshotLoadError: null,
      snapshotErrorCode: null,
      snapshotFallbackNotice: null,
    };

    let hookApi: ReturnType<typeof useFinancesWizard> | null = null;
    function Harness() {
      hookApi = useFinancesWizard();
      return null;
    }

    const { rerender } = render(<Harness />);

    await act(async () => {
      hookApi!.setLoansEnabled(false);
      hookApi!.saveDraft();
    });

    // Rascunho salvo permanece intacto e navegação não acontece
    assert.equal(readStep3FinancesStorage()?.config.singleBudget, 77_000_000);
    assert.equal(pushedRoutes.length, 0);
    assert.match(hookApi!.submitError ?? "", /Aguarde o carregamento/i);
    const step4StillTrue = JSON.parse(
      window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step4Market) ?? "{}",
    ) as { loansEnabled?: boolean };
    assert.equal(step4StillTrue.loansEnabled, true);

    // Transição para erro de carregamento mantém proteção idêntica
    mockOptCatalogState = {
      ...mockOptCatalogState,
      isLoadingSnapshot: false,
      isSnapshotSettled: true,
      snapshotLoadError: "Falha 503 ao carregar catálogo OPT",
    };
    rerender(<Harness />);

    await act(async () => {
      hookApi!.saveDraft();
    });
    assert.equal(readStep3FinancesStorage()?.config.singleBudget, 77_000_000);
    assert.equal(pushedRoutes.length, 0);
    assert.match(hookApi!.submitError ?? "", /Resolva o erro/i);
  });
});
