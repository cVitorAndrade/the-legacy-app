import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMPTY_OPT_CATALOG } from "../../../../../../lib/option-file.api";
import { DEFAULT_OVR_REFERENCE_VALUE_TIERS } from "../../finances/_components/finances-types";
import { computeDraftSnapshotFingerprint, simulateBalancedDraft } from "./draft-engine";
import type { DraftSetupContext } from "./draft-types";
import type { DraftFinancesValidationContext } from "./draft-validation";
import {
  createInitialWizardState,
  draftWizardReducer,
} from "./use-draft-wizard";

function buildSetup(): DraftSetupContext {
  const players = [
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `gk-${i + 1}`,
      name: `Goleiro ${i + 1}`,
      nationality: "Brasil",
      originalClub: "Clube A",
      overall: 80 + i,
      position: "GK",
    })),
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `def-${i + 1}`,
      name: `Zagueiro ${i + 1}`,
      nationality: "Brasil",
      originalClub: "Clube A",
      overall: 76 + (i % 6),
      position: "CB",
    })),
    ...Array.from({ length: 16 }, (_, i) => ({
      id: `mid-${i + 1}`,
      name: `Meia ${i + 1}`,
      nationality: "Brasil",
      originalClub: "Clube B",
      overall: 77 + (i % 6),
      position: "CMF",
    })),
    ...Array.from({ length: 8 }, (_, i) => ({
      id: `fwd-${i + 1}`,
      name: `Atacante ${i + 1}`,
      nationality: "Brasil",
      originalClub: "Clube B",
      overall: 78 + (i % 6),
      position: "CF",
    })),
  ];

  return {
    optFileName: "test.opt",
    positionCounts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
    selectedClubs: [
      { id: "c1", name: "Clube 1", abbreviation: "CL1", logoUrl: "", divisionId: "div-1" },
      { id: "c2", name: "Clube 2", abbreviation: "CL2", logoUrl: "", divisionId: "div-1" },
    ],
    selectedPlayers: players,
    overallRules: [],
    preAllocatedPlayers: [],
    divisions: [
      {
        id: "div-1",
        name: "Série A",
        acronym: "SRA",
        divisionLevel: 1,
        clubsCount: 2,
        clubIds: ["c1", "c2"],
        color: "#9cff93",
      },
    ],
    marketWindowRegime: "fixed_windows",
    currencySymbol: "€",
  };
}

function buildFinances(): DraftFinancesValidationContext {
  return {
    budgetMode: "single_value",
    singleBudget: 100_000_000,
    divisionBudgets: { "div-1": 100_000_000 },
    clubBudgets: { c1: 100_000_000, c2: 100_000_000 },
    ovrReferenceValueEnabled: false,
    ovrReferenceValueTiers: DEFAULT_OVR_REFERENCE_VALUE_TIERS.map((t) => ({ ...t })),
    currencySymbol: "€",
  };
}

describe("draftWizardReducer (DRF-CFG-01, DRF-FIN-01, T01-10)", () => {
  it("DRF-CFG-01: HYDRATE destrava snapshot quando fingerprint diverge da base atual e preserva trava quando coincide", () => {
    const setup = buildSetup();
    const finances = buildFinances();
    const initial = createInitialWizardState(EMPTY_OPT_CATALOG);

    // 1. Fingerprint obsoleto → destrava automaticamente com aviso
    const staleHydrated = draftWizardReducer(initial, {
      type: "HYDRATE",
      setup,
      finances,
      configPatch: {
        draftMode: "balanced_auto",
        executionTiming: "pre_deploy",
        seed: "SEED-A",
      },
      isDrawLocked: true,
      lockedFingerprint: "stale-fingerprint",
      hasExecutedDraw: true,
      hasSavedDraft: true,
    });
    assert.equal(staleHydrated.isHydrated, true);
    assert.equal(staleHydrated.isDrawLocked, false);
    assert.ok(staleHydrated.autoUnlockedNote);
    assert.equal(staleHydrated.draftSaved, false);

    // 2. Fingerprint compatível → mantém trava sem aviso
    const matchingFp = computeDraftSnapshotFingerprint(setup, staleHydrated.config);
    const matchingHydrated = draftWizardReducer(initial, {
      type: "HYDRATE",
      setup,
      finances,
      configPatch: {
        draftMode: "balanced_auto",
        executionTiming: "pre_deploy",
        seed: "SEED-A",
      },
      isDrawLocked: true,
      lockedFingerprint: matchingFp,
      hasExecutedDraw: true,
      hasSavedDraft: true,
    });
    assert.equal(matchingHydrated.isDrawLocked, true);
    assert.equal(matchingHydrated.lockedFingerprint, matchingFp);
    assert.equal(matchingHydrated.autoUnlockedNote, null);
    assert.equal(matchingHydrated.draftSaved, true);
  });

  it("DRF-CFG-01 / T01-10: UPDATE_CONFIG força post_deploy em modos interativos, sincroniza openingBidMode e eleva maxPostDeployRerolls 0 -> 1", () => {
    const setup = buildSetup();
    const finances = buildFinances();
    const hydrated = draftWizardReducer(createInitialWizardState(EMPTY_OPT_CATALOG), {
      type: "HYDRATE",
      setup,
      finances,
      configPatch: {
        draftMode: "balanced_auto",
        executionTiming: "pre_deploy",
        allowPostDeployReroll: false,
        maxPostDeployRerolls: 0,
      },
      isDrawLocked: false,
      lockedFingerprint: null,
      hasExecutedDraw: true,
      hasSavedDraft: false,
    });

    // Ativar re-sorteio pós-deploy com 0 eleva imediatamente para 1 (T01-10)
    const withReroll = draftWizardReducer(hydrated, {
      type: "UPDATE_CONFIG",
      patch: { allowPostDeployReroll: true },
    });
    assert.equal(withReroll.config.maxPostDeployRerolls, 1);

    // Trocar para opening_auction força executionTiming = post_deploy e sincroniza openingBidMode
    const withAuction = draftWizardReducer(withReroll, {
      type: "UPDATE_CONFIG",
      patch: {
        draftMode: "opening_auction",
        openingBidMode: "ovr_reference_pct",
      },
    });
    assert.equal(withAuction.config.executionTiming, "post_deploy");
    assert.equal(withAuction.config.openingBidMode, "ovr_reference_pct");
    assert.equal(withAuction.config.openingBidByOvrReference, true);

    // Alteração via flag legada sincroniza openingBidMode de volta
    const backToFixed = draftWizardReducer(withAuction, {
      type: "UPDATE_CONFIG",
      patch: { openingBidByOvrReference: false },
    });
    assert.equal(backToFixed.config.openingBidMode, "fixed");
    assert.equal(backToFixed.config.openingBidByOvrReference, false);
  });

  it("DRF-CFG-01 / DRF-FIN-01: SET_MANUAL_CLUB_ORDER destrava sorteio e APPLY_QUICK_FIX corrige openingBidMode e rerolls", () => {
    const setup = buildSetup();
    const finances = buildFinances();
    const hydrated = draftWizardReducer(createInitialWizardState(EMPTY_OPT_CATALOG), {
      type: "HYDRATE",
      setup,
      finances,
      configPatch: {
        draftMode: "balanced_auto",
        executionTiming: "pre_deploy",
        allowPostDeployReroll: true,
        maxPostDeployRerolls: 0,
        openingBidMode: "ovr_reference_pct",
      },
      isDrawLocked: false,
      lockedFingerprint: null,
      hasExecutedDraw: true,
      hasSavedDraft: false,
    });

    const sim = simulateBalancedDraft(setup, hydrated.config);
    const locked = draftWizardReducer(hydrated, {
      type: "TOGGLE_LOCK",
      simulation: sim,
    });
    assert.equal(locked.isDrawLocked, true);

    const reordered = draftWizardReducer(locked, {
      type: "SET_MANUAL_CLUB_ORDER",
      clubIds: ["c2", "c1"],
    });
    assert.deepEqual(reordered.config.manualClubOrder, ["c2", "c1"]);
    assert.equal(reordered.isDrawLocked, false);
    assert.ok(reordered.autoUnlockedNote);

    const fixedBid = draftWizardReducer(reordered, {
      type: "APPLY_QUICK_FIX",
      fix: "switch_opening_bid_to_fixed",
      simulation: null,
    });
    assert.equal(fixedBid.config.openingBidMode, "fixed");
    assert.equal(fixedBid.config.openingBidByOvrReference, false);

    const fixedReroll = draftWizardReducer(fixedBid, {
      type: "APPLY_QUICK_FIX",
      fix: "fix_post_deploy_rerolls_min",
      simulation: null,
    });
    assert.equal(fixedReroll.config.maxPostDeployRerolls, 1);
  });
});
