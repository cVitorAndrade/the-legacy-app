import assert from "node:assert/strict";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { installTestDom } from "../../../../../../scripts/test-dom";
import {
  WIZARD_ROUTES,
  WIZARD_STORAGE_KEYS,
} from "../../_shared/wizard-steps";
import {
  readStep3FinancesStorage,
  readStep4MarketStorage,
  readWizardStepStatuses,
  writeStep2CompetitionsStorage,
  writeStep3FinancesStorage,
  writeStep4LoansOverrideStorage,
  writeStep4MarketStorage,
} from "../../_shared/wizard-storage-schemas";
import {
  INITIAL_CUPS,
  INITIAL_LEAGUES,
} from "../../competitions/_components/types";
import {
  createDefaultTransferWindow,
  createInitialOperationsConfig,
} from "./operations-types";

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

let createInitialOperationsWizardState: typeof import("./use-operations-wizard").createInitialOperationsWizardState;
let operationsWizardReducer: typeof import("./use-operations-wizard").operationsWizardReducer;
let normalizeHydratedTransferWindows: typeof import("./use-operations-wizard").normalizeHydratedTransferWindows;
let useOperationsWizard: typeof import("./use-operations-wizard").useOperationsWizard;

before(async () => {
  installedDom = installTestDom(
    "https://thelegacy.local/app/federations/new/market",
  );
  const rtl = await import("@testing-library/react");
  cleanup = rtl.cleanup;
  render = rtl.render;
  act = rtl.act;
  waitFor = rtl.waitFor;

  const mod = await import("./use-operations-wizard");
  createInitialOperationsWizardState = mod.createInitialOperationsWizardState;
  operationsWizardReducer = mod.operationsWizardReducer;
  normalizeHydratedTransferWindows = mod.normalizeHydratedTransferWindows;
  useOperationsWizard = mod.useOperationsWizard;
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  pushedRoutes.length = 0;
});

after(async () => {
  await installedDom?.teardown();
});

describe("operationsWizardReducer (A07-08, A09-01/07/12, A10-07/08)", () => {
  it("MAT-WO-01 / MAT-PRZ-01: trocar registerMode para 'admin' reverte auto_wo e mark_not_played para notify_admin e zera autoConfirmMatchingScore/requireScoreScreenshot", () => {
    const initial = createInitialOperationsWizardState();

    // 1. auto_wo -> notify_admin
    const withAutoWo = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: {
        expireAction: "auto_wo",
        requireScoreScreenshot: true,
        autoConfirmMatchingScore: true,
      },
    });
    const afterAdminAutoWo = operationsWizardReducer(withAutoWo, {
      type: "UPDATE_CONFIG",
      patch: { registerMode: "admin" },
    });
    assert.equal(afterAdminAutoWo.config.expireAction, "notify_admin");
    assert.equal(afterAdminAutoWo.config.autoConfirmMatchingScore, false);
    assert.equal(afterAdminAutoWo.config.requireScoreScreenshot, false);
    assert.ok(afterAdminAutoWo.autoExpireAdjustedNote?.includes("W.O. duplo"));

    // 2. mark_not_played -> notify_admin (A07-08)
    const withNotPlayed = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: { expireAction: "mark_not_played" },
    });
    const afterAdminNotPlayed = operationsWizardReducer(withNotPlayed, {
      type: "UPDATE_CONFIG",
      patch: { registerMode: "admin" },
    });
    assert.equal(afterAdminNotPlayed.config.expireAction, "notify_admin");
    assert.ok(
      afterAdminNotPlayed.autoExpireAdjustedNote?.includes("Não realizada"),
    );

    // 3. approvalMode = "manual" trava autoConfirmMatchingScore = false (A09-01)
    const manualMode = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: { approvalMode: "manual" },
    });
    assert.equal(manualMode.config.autoConfirmMatchingScore, false);
  });

  it("MAT-DIS-01 (A09-07, A09-12): auto-promove súmula ao ligar suspensão, limpa nota quando ambas desligam e permite desfazer", () => {
    const initial = createInitialOperationsWizardState();
    const scoreOnly = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: {
        resultDetailLevel: "score_only",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      },
    });
    assert.equal(scoreOnly.config.playerRatingsMode, "off");

    // Liga suspensão por amarelos -> auto-promove para full_with_cards
    const promoted = operationsWizardReducer(scoreOnly, {
      type: "TOGGLE_YELLOW_SUSPENSION",
      enabled: true,
    });
    assert.equal(promoted.config.resultDetailLevel, "full_with_cards");
    assert.ok(promoted.autoPromotedDetailNote);
    assert.equal(promoted.previousDetailLevelBeforeAutoPromote, "score_only");

    // Desfazer restaura score_only e desliga suspensões
    const undone = operationsWizardReducer(promoted, {
      type: "UNDO_AUTO_PROMOTED_DETAIL",
    });
    assert.equal(undone.config.resultDetailLevel, "score_only");
    assert.equal(undone.config.playerRatingsMode, "off");
    assert.equal(undone.config.yellowCardSuspensionEnabled, false);
    assert.equal(undone.autoPromotedDetailNote, null);

    // Liga vermelho e depois desliga -> nota é limpa automaticamente (A09-12)
    const promotedByRed = operationsWizardReducer(scoreOnly, {
      type: "TOGGLE_RED_SUSPENSION",
      enabled: true,
    });
    assert.ok(promotedByRed.autoPromotedDetailNote);
    const disabledAgain = operationsWizardReducer(promotedByRed, {
      type: "TOGGLE_RED_SUSPENSION",
      enabled: false,
    });
    assert.equal(disabledAgain.autoPromotedDetailNote, null);
    assert.equal(disabledAgain.previousDetailLevelBeforeAutoPromote, null);

    // Trocar cardCountScope para federation_wide converte each_knockout_phase em never (A09-07)
    const withKnockoutReset = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: { yellowCardResetMode: "each_knockout_phase" },
    });
    const fedWide = operationsWizardReducer(withKnockoutReset, {
      type: "UPDATE_CONFIG",
      patch: { cardCountScope: "federation_wide" },
    });
    assert.equal(fedWide.config.yellowCardResetMode, "never");
  });

  it("MKT-LOA-01 / MKT-TRF-02 (A10-07, A10-08): desligar directProposalsEnabled desliga loansEnabled e quick-fixes funcionam", () => {
    const initial = createInitialOperationsWizardState();

    const noDirect = operationsWizardReducer(initial, {
      type: "UPDATE_CONFIG",
      patch: { directProposalsEnabled: false },
    });
    assert.equal(noDirect.config.directProposalsEnabled, false);
    assert.equal(noDirect.config.loansEnabled, false);

    // Quick-fix de adicionar janela em liga curta de 6 rodadas gera intervalo <= 6 (nunca 10..15)
    const shortLeagueState = {
      ...initial,
      competitions: [
        {
          ...initial.competitions[0]!,
          id: "short-league",
          roundsCount: 6,
        },
      ],
      config: {
        ...initial.config,
        transferWindows: [],
      },
    };
    const withWindow = operationsWizardReducer(shortLeagueState, {
      type: "APPLY_QUICK_FIX",
      fix: "add_default_transfer_window",
      nextWindowId: "window-99",
    });
    assert.equal(withWindow.config.transferWindows.length, 1);
    const created = withWindow.config.transferWindows[0]!;
    assert.equal(created.openCompetitionId, "short-league");
    assert.ok(created.openRound >= 1 && created.openRound <= 6);
    assert.ok(
      created.closeRound >= created.openRound && created.closeRound <= 6,
    );

    // Quick-fixes de piso mínimo, propostas, empréstimos e treino
    const fixedMin = operationsWizardReducer(initial, {
      type: "APPLY_QUICK_FIX",
      fix: "set_min_price_none",
      nextWindowId: "w-x",
    });
    assert.equal(fixedMin.config.minTransferPriceMode, "none");
  });

  it("PLT-TIM-01 / T02-07 (A10-02, A10-07): normalizeHydratedTransferWindows converte datas naive no timezone e preserva competição órfã sem reescrever", () => {
    const normalized = normalizeHydratedTransferWindows(
      [
        {
          id: "w-legacy",
          name: "Janela Legada",
          openType: "date",
          openDateTime: "2027-02-10T18:00",
          openCompetitionId: "none",
          openRound: 1,
          closeType: "competition_round",
          closeDateTime: "",
          closeCompetitionId: "deleted-league",
          closeRound: 5,
        },
      ],
      "America/Sao_Paulo",
    );

    assert.equal(normalized[0]?.openDateTime, "2027-02-10T21:00:00.000Z");
    assert.equal(normalized[0]?.closeCompetitionId, "deleted-league");
  });
});

describe("useOperationsWizard hook (auto-save, hidratação e sync Passo 03 — A09-10, A10-10, T04-01, T04-07)", () => {
  it("T05-06 / T04-07 / A09-10: hidrata Step 2/3/4, faz auto-save contínuo completo e publica status no WizardStepHeader", async () => {
    writeStep2CompetitionsStorage({
      timezone: "America/Manaus",
      leagues: INITIAL_LEAGUES,
      cups: INITIAL_CUPS,
    });
    writeStep3FinancesStorage({
      currencySymbol: "R$",
      ovrReferenceValueEnabled: true,
    });
    writeStep4LoansOverrideStorage(false);

    let hookValue: ReturnType<typeof useOperationsWizard> | null = null;
    function Harness() {
      hookValue = useOperationsWizard();
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.equal(hookValue?.isHydrated, true);
    });

    assert.equal(hookValue!.timezone, "America/Manaus");
    assert.equal(hookValue!.finances.currencySymbol, "R$");
    assert.equal(hookValue!.finances.ovrReferenceValueEnabled, true);
    // Respeitou override inicial de loansEnabled = false gravado pelo Passo 03
    assert.equal(hookValue!.config.loansEnabled, false);

    // Qualquer alteração no Passo 04 faz auto-save completo em sessionStorage
    await act(async () => {
      hookValue!.updateConfig({
        postRoundGraceHours: 12,
        technicalStatsEnabled: true,
        maxAttributeCap: 92,
      });
    });

    await waitFor(() => {
      const persisted = readStep4MarketStorage();
      assert.equal(persisted?.config?.postRoundGraceHours, 12);
      assert.equal(persisted?.config?.technicalStatsEnabled, true);
      assert.equal(persisted?.config?.maxAttributeCap, 92);
      assert.equal(persisted?.loansEnabled, false);
    });

    // Publicou status válido no WizardStepHeader
    const statuses = readWizardStepStatuses();
    assert.equal(statuses["4"]?.isValid, true);
    assert.equal(statuses["4"]?.blockingErrorsCount, 0);

    // saveDraft navega para /draft
    await act(async () => {
      hookValue!.saveDraft();
    });
    assert.deepEqual(pushedRoutes, [WIZARD_ROUTES.draft]);
  });

  it("FIN-PRZ-01 / MAT-RPT-01 / T04-01: Maior Nota Média auto-define playerRatingsMode='required' e quick-fix disable_incompatible_prizes atualiza Passo 03", async () => {
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: INITIAL_LEAGUES,
      cups: [],
    });
    writeStep3FinancesStorage({
      currencySymbol: "€",
      topScorerPrizeEnabled: true,
      fairPlayPrizeEnabled: true,
      highestAvgRatingPrizeEnabled: true,
      individualPrizeOverridesByCompetition: {
        "league-1": {
          mode: "custom",
          topScorerPrizeEnabled: true,
          topScorerPrizeAmount: 1_500_000,
          bestGoalkeeperPrizeEnabled: false,
          bestGoalkeeperPrizeAmount: 1_000_000,
          fairPlayPrizeEnabled: false,
          fairPlayPrizeAmount: 500_000,
          topAssisterPrizeEnabled: false,
          topAssisterPrizeAmount: 1_000_000,
          mostMotmsPrizeEnabled: false,
          mostMotmsPrizeAmount: 1_000_000,
          highestAvgRatingPrizeEnabled: false,
          highestAvgRatingPrizeAmount: 1_500_000,
        },
      },
    });

    let hookValue: ReturnType<typeof useOperationsWizard> | null = null;
    function Harness() {
      hookValue = useOperationsWizard();
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.equal(hookValue?.isHydrated, true);
    });

    // Com full_with_cards + Maior Nota Média ativo, playerRatingsMode nasce automaticamente "required"
    assert.equal(hookValue!.config.playerRatingsMode, "required");
    assert.equal(hookValue!.validation.isValid, true);

    // Baixa para score_only -> bloqueia por prêmios incompatíveis
    await act(async () => {
      hookValue!.updateConfig({
        resultDetailLevel: "score_only",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      });
    });

    assert.equal(hookValue!.validation.isValid, false);
    assert.equal(hookValue!.validation.incompatiblePrizes.length, 3);
    assert.equal(readWizardStepStatuses()["4"]?.isValid, false);

    // Quick-fix desativa prêmios incompatíveis no Step 3 e destrava o Step 4 em 1 clique
    await act(async () => {
      hookValue!.applyQuickFix("disable_incompatible_prizes");
    });

    assert.equal(hookValue!.validation.isValid, true);
    const updatedStep3 = readStep3FinancesStorage();
    assert.equal(updatedStep3?.config.topScorerPrizeEnabled, false);
    assert.equal(updatedStep3?.config.fairPlayPrizeEnabled, false);
    assert.equal(updatedStep3?.config.highestAvgRatingPrizeEnabled, false);
    // Sobrescrita "custom" que ficou sem nenhum prêmio ativo é convertida para "disabled"
    assert.equal(
      updatedStep3?.config.individualPrizeOverridesByCompetition?.["league-1"]
        ?.mode,
      "disabled",
    );
  });

  it("T04-07 / T05-06: hidrata override raiz loansEnabled mesmo quando config parcial não contém loansEnabled", async () => {
    window.sessionStorage.setItem(
      WIZARD_STORAGE_KEYS.step4Market,
      JSON.stringify({
        schemaVersion: 1,
        loansEnabled: false,
        config: {
          resultDetailLevel: "score_and_scorers",
          yellowCardSuspensionEnabled: false,
          redCardSuspensionEnabled: false,
        },
      }),
    );

    let hookValue: ReturnType<typeof useOperationsWizard> | null = null;
    function Harness() {
      hookValue = useOperationsWizard();
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.equal(hookValue?.isHydrated, true);
    });

    assert.equal(hookValue!.config.resultDetailLevel, "score_and_scorers");
    assert.equal(hookValue!.config.loansEnabled, false);
  });

  it("T02-07 / A10-07: janela apontando para competição excluída no Passo 02 permanece explícita como erro bloqueante (nunca reescrita silenciosamente)", async () => {
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: INITIAL_LEAGUES,
      cups: [],
    });
    writeStep4MarketStorage({
      ...createInitialOperationsConfig(),
      windowRegime: "fixed_windows",
      transferWindows: [
        createDefaultTransferWindow("w-orphan", {
          name: "Janela Copa Removida",
          competitionId: "cup-removed-in-step-2",
          openRound: 2,
          closeRound: 4,
        }),
      ],
    });

    let hookValue: ReturnType<typeof useOperationsWizard> | null = null;
    function Harness() {
      hookValue = useOperationsWizard();
      return null;
    }

    render(<Harness />);

    await waitFor(() => {
      assert.equal(hookValue?.isHydrated, true);
    });

    assert.equal(
      hookValue!.config.transferWindows[0]?.openCompetitionId,
      "cup-removed-in-step-2",
    );
    assert.equal(hookValue!.validation.isValid, false);
    assert.equal(hookValue!.validation.invalidWindowIds.has("w-orphan"), true);
    // saveDraft bloqueia navegação quando inválido
    await act(async () => {
      hookValue!.saveDraft();
    });
    assert.equal(pushedRoutes.length, 0);
    assert.ok(hookValue!.submitError);
    assert.ok(window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step4Market));
  });
});
