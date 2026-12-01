import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createDefaultTransferWindow,
  createInitialOperationsConfig,
  type OperationCompetitionContext,
  type OperationFinancesContext,
} from "./operations-types";
import { validateOperationsConfig } from "./operations-validation";

const SAMPLE_COMPETITIONS: OperationCompetitionContext[] = [
  {
    id: "league-serie-a",
    name: "Série A Elite",
    kind: "league",
    color: "#9cff93",
    hasKnockout: false,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundsCount: 38,
    hasYellowCardTiebreaker: true,
    hasRedCardTiebreaker: true,
  },
  {
    id: "cup-nacional",
    name: "Copa Nacional",
    kind: "cup",
    color: "#00e3fd",
    hasKnockout: true,
    roundDateModel: "fixed",
    roundDurationDays: 3,
    roundsCount: null,
    hasYellowCardTiebreaker: false,
    hasRedCardTiebreaker: false,
  },
];

const SAMPLE_FINANCES: OperationFinancesContext = {
  currencySymbol: "€",
  topScorerPrizeEnabled: false,
  fairPlayPrizeEnabled: false,
  ovrReferenceValueEnabled: false,
};

describe("validateOperationsConfig", () => {
  it("valida a configuração inicial padrão sem erros nem avisos", () => {
    const config = createInitialOperationsConfig("league-serie-a");
    const result = validateOperationsConfig({
      config,
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(result.isValid, true);
    assert.equal(result.errorCount, 0);
    assert.equal(result.warningCount, 0);
    assert.equal(result.includesGoals, true);
    assert.equal(result.includesCards, true);
    assert.equal(result.shortestRoundDurationHours, 72);
    assert.equal(result.maxLeagueRounds, 38);
    assert.equal(result.hasAnyKnockoutCompetition, true);
    assert.equal(result.hasAnyCup, true);
    assert.equal(config.woDefaultWinnerGoals, 3);
  });

  it("bloqueia quando suspensões por cartões estão ativas sem registro completo", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const result = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_goals_assists",
        yellowCardSuspensionEnabled: true,
        redCardSuspensionEnabled: false,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    const ids = new Set(result.items.map((item) => item.id));
    assert.equal(result.isValid, false);
    assert.equal(ids.has("discipline-requires-full-detail"), true);
    assert.equal(ids.has("ignored-card-tiebreakers"), true);
    assert.equal(result.ignoredTiebreakers.length, 1);
    assert.equal(result.ignoredTiebreakers[0]?.competitionId, "league-serie-a");
  });

  it("sinaliza critérios de desempate e prêmios ignorados sem bloquear quando suspensões estão desligadas", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const result = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_only",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: {
        ...SAMPLE_FINANCES,
        topScorerPrizeEnabled: true,
        fairPlayPrizeEnabled: true,
      },
    });

    const ids = new Set(result.items.map((item) => item.id));
    assert.equal(result.isValid, true);
    assert.equal(result.errorCount, 0);
    assert.equal(result.ignoredPrizes.topScorer, true);
    assert.equal(result.ignoredPrizes.fairPlay, true);
    assert.equal(ids.has("ignored-card-tiebreakers"), true);
    assert.equal(ids.has("ignored-topscorer-prize"), true);
    assert.equal(ids.has("ignored-fairplay-prize"), true);
  });

  it("bloqueia W.O. duplo automático quando apenas o admin registra placares", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const result = validateOperationsConfig({
      config: {
        ...base,
        registerMode: "admin",
        expireAction: "auto_wo",
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(result.isValid, false);
    assert.equal(
      result.items.some((item) => item.id === "auto-wo-with-admin-register"),
      true,
    );
  });

  it("emite aviso quando antecedência do aviso iguala ou supera a menor duração de rodada", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const result = validateOperationsConfig({
      config: {
        ...base,
        earlyWarningEnabled: true,
        earlyWarningHours: 72,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(result.isValid, true);
    assert.equal(
      result.items.some((item) => item.id === "early-warning-exceeds-round"),
      true,
    );
  });

  it("valida multa por W.O. zerada, placar inválido e limpeza de cartões incompatível", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const leaguesOnly: OperationCompetitionContext[] = [
      {
        ...SAMPLE_COMPETITIONS[0]!,
        roundsCount: 18,
      },
    ];

    const invalid = validateOperationsConfig({
      config: {
        ...base,
        woFineEnabled: true,
        woFineAmount: 0,
        woDefaultWinnerGoals: 0,
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "each_knockout_phase",
      },
      competitions: leaguesOnly,
      finances: SAMPLE_FINANCES,
    });

    const ids = new Set(invalid.items.map((item) => item.id));
    assert.equal(invalid.isValid, false);
    assert.equal(ids.has("wo-fine-zero"), true);
    assert.equal(ids.has("wo-default-goals-invalid"), true);
    assert.equal(ids.has("yellow-reset-knockout-missing"), true);

    const excessiveReset = validateOperationsConfig({
      config: {
        ...base,
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "every_x_rounds",
        yellowCardResetRounds: 20,
      },
      competitions: leaguesOnly,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(excessiveReset.isValid, true);
    assert.equal(
      excessiveReset.items.some(
        (item) => item.id === "yellow-reset-rounds-exceeds-season",
      ),
      true,
    );
  });

  it("emite informativos para competições Sem Datas e mata-mata de copa com W.O. duplo ou não realizada", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const compsWithNoDates: OperationCompetitionContext[] = [
      {
        ...SAMPLE_COMPETITIONS[0]!,
        roundDateModel: "none",
      },
      SAMPLE_COMPETITIONS[1]!,
    ];

    const result = validateOperationsConfig({
      config: {
        ...base,
        expireAction: "auto_wo",
        woFineEnabled: true,
        woFineAmount: 1_500_000,
      },
      competitions: compsWithNoDates,
      finances: SAMPLE_FINANCES,
    });

    const ids = new Set(result.items.map((item) => item.id));
    assert.equal(result.isValid, true);
    assert.equal(ids.has("competitions-without-dates"), true);
    assert.equal(ids.has("cup-wo-admin-decides"), true);
    assert.equal(ids.has("wo-fine-ledger-note"), true);

    const notPlayedCup = validateOperationsConfig({
      config: {
        ...base,
        expireAction: "mark_not_played",
      },
      competitions: compsWithNoDates,
      finances: SAMPLE_FINANCES,
    });
    assert.equal(
      notPlayedCup.items.some((item) => item.id === "cup-wo-admin-decides"),
      true,
    );
  });

  it("valida janelas fixas (vazia, escopo vazio, limites zerados, datas/rodadas invertidas)", () => {
    const base = createInitialOperationsConfig("league-serie-a");

    const emptyFixed = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [],
        windowAppliesToDirectProposals: false,
        windowAppliesToAuctions: false,
        windowTransferLimitsEnabled: true,
        maxIncomingPerWindow: 0,
        maxOutgoingPerWindow: 0,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    const emptyIds = new Set(emptyFixed.items.map((item) => item.id));
    assert.equal(emptyFixed.isValid, false);
    assert.equal(emptyIds.has("fixed-windows-empty"), true);
    assert.equal(emptyIds.has("window-scope-empty"), true);
    assert.equal(emptyIds.has("window-limits-both-zero"), true);

    const invalidRows = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          {
            ...createDefaultTransferWindow("w-bad-round", {
              name: "A",
              competitionId: "league-serie-a",
              openRound: 20,
              closeRound: 10,
            }),
          },
          {
            id: "w-bad-date",
            name: "Janela de Datas",
            openType: "date",
            openDateTime: "2026-12-20T12:00",
            openCompetitionId: "none",
            openRound: 1,
            closeType: "date",
            closeDateTime: "2026-12-10T12:00",
            closeCompetitionId: "none",
            closeRound: 1,
          },
          {
            id: "w-empty-date",
            name: "Janela Sem Data",
            openType: "date",
            openDateTime: "",
            openCompetitionId: "none",
            openRound: 1,
            closeType: "manual",
            closeDateTime: "",
            closeCompetitionId: "none",
            closeRound: 1,
          },
        ],
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(invalidRows.isValid, false);
    assert.equal(invalidRows.hasMarketErrors, true);
    assert.equal(invalidRows.invalidWindowIds.has("w-bad-round"), true);
    assert.equal(invalidRows.invalidWindowIds.has("w-bad-date"), true);
    assert.equal(invalidRows.invalidWindowIds.has("w-empty-date"), true);
    assert.equal(
      invalidRows.items.some(
        (item) => item.id === "transfer-windows-invalid-rows",
      ),
      true,
    );

    const outOfRangeLimits = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        windowTransferLimitsEnabled: true,
        maxIncomingPerWindow: 40,
        maxOutgoingPerWindow: 2,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });
    assert.equal(outOfRangeLimits.isValid, false);
    assert.equal(
      outOfRangeLimits.items.some(
        (item) => item.id === "window-limits-out-of-range",
      ),
      true,
    );

    const outOfBoundsRoundWarning = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          createDefaultTransferWindow("w-over-round", {
            name: "Janela Tardia",
            competitionId: "league-serie-a",
            openRound: 35,
            closeRound: 42,
          }),
        ],
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });
    assert.equal(outOfBoundsRoundWarning.isValid, true);
    assert.equal(
      Boolean(outOfBoundsRoundWarning.windowRowWarnings["w-over-round"]?.length),
      true,
    );
  });

  it("valida piso mínimo anti-trapaça, tabela OVR do Passo 03, incremento do leilão e empréstimos", () => {
    const base = createInitialOperationsConfig("league-serie-a");

    const invalidMarket = validateOperationsConfig({
      config: {
        ...base,
        minTransferPriceMode: "fixed_amount",
        minTransferPriceFixedAmount: 0,
        auctionMinIncrementMode: "fixed_amount",
        auctionMinIncrementFixedAmount: 0,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    const invalidIds = new Set(invalidMarket.items.map((item) => item.id));
    assert.equal(invalidMarket.isValid, false);
    assert.equal(invalidIds.has("min-transfer-price-zero"), true);
    assert.equal(invalidIds.has("auction-increment-zero"), true);

    const ovrWarningAndLoanWarning = validateOperationsConfig({
      config: {
        ...base,
        minTransferPriceMode: "ovr_reference_pct",
        minTransferPriceOvrPct: 75,
        loansEnabled: true,
        loanMaxDurationRounds: 45,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: {
        ...SAMPLE_FINANCES,
        ovrReferenceValueEnabled: false,
      },
    });

    const warnIds = new Set(
      ovrWarningAndLoanWarning.items.map((item) => item.id),
    );
    assert.equal(ovrWarningAndLoanWarning.isValid, true);
    assert.equal(ovrWarningAndLoanWarning.missingOvrReferenceTable, true);
    assert.equal(warnIds.has("min-price-missing-ovr-table"), true);
    assert.equal(warnIds.has("loan-duration-exceeds-season"), true);
  });

  it("no regime Fechado sem janela de emergência, ignora erros internos de mercado e sinaliza informativo", () => {
    const base = createInitialOperationsConfig("league-serie-a");
    const closedResult = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "closed",
        emergencyWindowEnabled: false,
        minTransferPriceMode: "fixed_amount",
        minTransferPriceFixedAmount: 0,
        auctionMinIncrementMode: "fixed_amount",
        auctionMinIncrementFixedAmount: 0,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(closedResult.isValid, true);
    assert.equal(closedResult.isMarketLocked, true);
    assert.equal(closedResult.isMarketEffectivelyActive, false);
    assert.equal(
      closedResult.items.some((item) => item.id === "market-regime-closed"),
      true,
    );
  });

  it("valida regras da seção de Treinos (tipos vazios e teto de vagas fora do intervalo)", () => {
    const base = createInitialOperationsConfig("league-serie-a");

    const invalidTraining = validateOperationsConfig({
      config: {
        ...base,
        trainingEnabled: true,
        trainingAllowStats: false,
        trainingAllowSpecialSkills: false,
        trainingClubSlotLimit: 50,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    const ids = new Set(invalidTraining.items.map((item) => item.id));
    assert.equal(invalidTraining.isValid, false);
    assert.equal(ids.has("training-types-empty"), true);
    assert.equal(ids.has("training-slot-limit-invalid"), true);

    const disabledTraining = validateOperationsConfig({
      config: {
        ...base,
        trainingEnabled: false,
        trainingAllowStats: false,
        trainingAllowSpecialSkills: false,
        trainingClubSlotLimit: 0,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: SAMPLE_FINANCES,
    });

    assert.equal(disabledTraining.isValid, true);
  });
});
