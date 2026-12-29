import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeProportionalWindowRounds,
  createDefaultTransferWindow,
  createEmptyActiveIndividualPrizes,
  createInitialOperationsConfig,
  resolveOperationFinancesContext,
  type OperationCompetitionContext,
  type OperationFinancesContext,
  type OperationsConfig,
} from "./operations-types";
import {
  getCompetitionShortestCycleHours,
  validateOperationsConfig,
} from "./operations-validation";

const FIXED_NOW_MS = Date.parse("2026-12-10T12:00:00.000Z");

function makeCompetition(
  overrides: Partial<OperationCompetitionContext> = {},
): OperationCompetitionContext {
  return {
    id: "league-serie-a",
    name: "Série A Elite",
    kind: "league",
    color: "#9cff93",
    hasKnockout: false,
    startTrigger: "manual",
    startDateTime: "",
    startReferenceCompetitionId: "none",
    startReferenceCompetitionIds: [],
    startAfterRound: 1,
    roundDateModel: "recurrent",
    roundDurationDays: 7,
    roundOpeningWeekdays: ["mon"],
    autoOpenNextRound: false,
    roundsCount: 38,
    hasYellowCardTiebreaker: true,
    hasRedCardTiebreaker: true,
    ...overrides,
  };
}

const SAMPLE_COMPETITIONS: OperationCompetitionContext[] = [
  makeCompetition(),
  makeCompetition({
    id: "cup-nacional",
    name: "Copa Nacional",
    kind: "cup",
    color: "#00e3fd",
    hasKnockout: true,
    roundDateModel: "fixed",
    roundDurationDays: 3,
    roundOpeningWeekdays: ["wed"],
    roundsCount: null, // knockout direto
    hasYellowCardTiebreaker: false,
    hasRedCardTiebreaker: false,
  }),
];

function makeFinances(
  overrides: Partial<OperationFinancesContext> = {},
): OperationFinancesContext {
  return {
    currencySymbol: "€",
    ovrReferenceValueEnabled: false,
    activeIndividualPrizes: createEmptyActiveIndividualPrizes(),
    ...overrides,
  };
}

describe("validateOperationsConfig (Passo 04 — A07, A09, A10, T02, T04)", () => {
  it("MAT-RPT-01 / MAT-PRZ-01 / TRN-EVO-01 / MKT-TRF-02: valida configuração inicial padrão sem erros nem avisos", () => {
    const config = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const result = validateOperationsConfig({
      config,
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });

    assert.equal(result.isValid, true);
    assert.equal(result.errorCount, 0);
    assert.equal(result.warningCount, 0);
    assert.equal(result.includesGoals, true);
    assert.equal(result.includesCards, true);
    assert.equal(result.shortestRoundDurationHours, 72);
    assert.equal(result.minLeagueRounds, 38);
    assert.equal(result.maxLeagueRounds, 38);
    assert.equal(result.roundBasedCompetitions.length, 1);
    assert.equal(config.postRoundGraceHours, 6);
    assert.equal(config.trainingClubSlotLimit, 6);
    assert.equal(config.maxAttributeCap, 99);
    assert.equal(config.technicalStatsEnabled, false);
    assert.equal(config.playerRatingsMode, "optional");
  });

  it("CMP-CAL-02 / MAT-PRZ-01 (A07-04): calcula menor ciclo em recurrent com múltiplos dias da semana e fixed", () => {
    assert.equal(
      getCompetitionShortestCycleHours(
        makeCompetition({
          roundDateModel: "recurrent",
          roundOpeningWeekdays: ["mon"],
        }),
      ),
      168,
    );
    assert.equal(
      getCompetitionShortestCycleHours(
        makeCompetition({
          roundDateModel: "recurrent",
          roundOpeningWeekdays: ["mon", "thu"],
        }),
      ),
      72,
    );
    assert.equal(
      getCompetitionShortestCycleHours(
        makeCompetition({
          roundDateModel: "fixed",
          roundDurationDays: 2,
        }),
      ),
      48,
    );
    assert.equal(
      getCompetitionShortestCycleHours(
        makeCompetition({ roundDateModel: "manual" }),
      ),
      null,
    );
    assert.equal(
      getCompetitionShortestCycleHours(
        makeCompetition({ roundDateModel: "none" }),
      ),
      null,
    );
  });

  it("MAT-RPT-01 / MAT-PRZ-01 (A09-01, A09-03): libera autoConfirmMatchingScore em 'any' e 'winner' sob auto_timed e bloqueia sob 'manual' ou 'admin'", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const winnerAutoTimed = validateOperationsConfig({
      config: {
        ...base,
        registerMode: "winner",
        approvalMode: "auto_timed",
        autoConfirmMatchingScore: true,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(winnerAutoTimed.isValid, true);

    const manualWithAutoConfirm = validateOperationsConfig({
      config: {
        ...base,
        registerMode: "any",
        approvalMode: "manual",
        autoConfirmMatchingScore: true,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(manualWithAutoConfirm.isValid, false);
    assert.equal(
      manualWithAutoConfirm.items.some(
        (item) => item.id === "auto-confirm-invalid-mode",
      ),
      true,
    );

    const adminWithAutoConfirm = validateOperationsConfig({
      config: {
        ...base,
        registerMode: "admin",
        autoConfirmMatchingScore: true,
        requireScoreScreenshot: true,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(adminWithAutoConfirm.isValid, false);
    assert.equal(
      adminWithAutoConfirm.items.some(
        (item) => item.id === "auto-confirm-invalid-mode",
      ),
      true,
    );
    assert.equal(
      adminWithAutoConfirm.items.some(
        (item) => item.id === "require-screenshot-invalid-for-admin",
      ),
      true,
    );
  });

  it("MAT-WO-01 (A07-08): registerMode='admin' bloqueia TANTO auto_wo QUANTO mark_not_played e exceção mata-mata cobre points_knockout", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    for (const expireAction of ["auto_wo", "mark_not_played"] as const) {
      const result = validateOperationsConfig({
        config: {
          ...base,
          registerMode: "admin",
          autoConfirmMatchingScore: false,
          expireAction,
        },
        competitions: SAMPLE_COMPETITIONS,
        finances: makeFinances(),
        nowMs: FIXED_NOW_MS,
      });

      assert.equal(result.isValid, false);
      assert.equal(
        result.items.some(
          (item) =>
            item.id === "expire-action-incompatible-with-admin-register",
        ),
        true,
      );
    }

    // Sem copas, mas com liga points_knockout -> deve emitir nota de mata-mata (A07-08)
    const pointsKnockoutOnly = validateOperationsConfig({
      config: {
        ...base,
        expireAction: "auto_wo",
      },
      competitions: [
        makeCompetition({
          id: "league-pk",
          name: "Liga Mata-Mata Final",
          hasKnockout: true,
          roundsCount: 30,
        }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });

    assert.equal(pointsKnockoutOnly.hasAnyCup, false);
    assert.equal(pointsKnockoutOnly.hasAnyKnockoutCompetition, true);
    assert.equal(
      pointsKnockoutOnly.items.some(
        (item) => item.id === "knockout-wo-admin-decides",
      ),
      true,
    );
  });

  it("FIN-PRZ-01 / MAT-RPT-01 (A09-08, T04-01): resolve prêmios por competição (HERDAR/PERSONALIZAR/DESATIVAR), bloqueia incompatíveis e ignora Melhor Goleiro", () => {
    const comps: OperationCompetitionContext[] = [
      makeCompetition({ id: "div-a", name: "Série A" }),
      makeCompetition({ id: "div-b", name: "Série B" }),
      makeCompetition({
        id: "cup-1",
        name: "Copa Elite",
        kind: "cup",
        hasKnockout: true,
        roundsCount: null,
      }),
    ];

    // Liga B desativa no override; Copa Elite ativa Artilheiro e Maior Nota Média em custom
    const resolvedFinances = resolveOperationFinancesContext(
      {
        currencySymbol: "R$",
        ovrReferenceValueEnabled: false,
        topScorerPrizeEnabled: true,
        bestGoalkeeperPrizeEnabled: true,
        fairPlayPrizeEnabled: false,
        topAssisterPrizeEnabled: false,
        mostMotmsPrizeEnabled: false,
        highestAvgRatingPrizeEnabled: false,
        individualPrizeOverridesByCompetition: {
          "div-b": {
            mode: "disabled",
            topScorerPrizeEnabled: false,
            topScorerPrizeAmount: 0,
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
          "cup-1": {
            mode: "custom",
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 1_000_000,
            bestGoalkeeperPrizeEnabled: false,
            bestGoalkeeperPrizeAmount: 0,
            fairPlayPrizeEnabled: false,
            fairPlayPrizeAmount: 0,
            topAssisterPrizeEnabled: true,
            topAssisterPrizeAmount: 1_000_000,
            mostMotmsPrizeEnabled: false,
            mostMotmsPrizeAmount: 0,
            highestAvgRatingPrizeEnabled: true,
            highestAvgRatingPrizeAmount: 1_500_000,
          },
        },
      },
      comps,
    );

    assert.deepEqual(
      resolvedFinances.activeIndividualPrizes.topScorer.map(
        (c) => c.competitionId,
      ),
      ["div-a", "cup-1"],
    );
    assert.deepEqual(
      resolvedFinances.activeIndividualPrizes.topAssister.map(
        (c) => c.competitionId,
      ),
      ["cup-1"],
    );
    assert.deepEqual(
      resolvedFinances.activeIndividualPrizes.highestAvgRating.map(
        (c) => c.competitionId,
      ),
      ["cup-1"],
    );

    const base = createInitialOperationsConfig({ id: "div-a", roundsCount: 38 });

    // Em score_only: Artilheiro, Assistências e Maior Nota Média são ERROS BLOQUEANTES
    const scoreOnlyResult = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_only",
        playerRatingsMode: "off",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      },
      competitions: comps,
      finances: resolvedFinances,
      nowMs: FIXED_NOW_MS,
    });

    assert.equal(scoreOnlyResult.isValid, false);
    assert.equal(scoreOnlyResult.incompatiblePrizes.length, 3);
    const prizeError = scoreOnlyResult.items.find(
      (i) => i.id === "incompatible-individual-prizes",
    );
    assert.equal(prizeError?.severity, "error");
    // Quick-fix deve oferecer set_player_ratings_required + disable_incompatible_prizes
    assert.equal(
      prizeError?.actions?.some(
        (a) => a.quickFix === "set_player_ratings_required",
      ),
      true,
    );
    assert.equal(
      prizeError?.actions?.some(
        (a) => a.quickFix === "disable_incompatible_prizes",
      ),
      true,
    );

    // Em full_with_cards + playerRatingsMode="optional": Maior Nota Média ainda bloqueia
    const optionalRatingsResult = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "full_with_cards",
        playerRatingsMode: "optional",
      },
      competitions: comps,
      finances: resolvedFinances,
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(optionalRatingsResult.isValid, false);
    assert.equal(optionalRatingsResult.incompatiblePrizes.length, 1);
    assert.equal(
      optionalRatingsResult.incompatiblePrizes[0]?.key,
      "highestAvgRating",
    );

    // Em full_with_cards + playerRatingsMode="required": tudo válido!
    const validFullRequired = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "full_with_cards",
        playerRatingsMode: "required",
      },
      competitions: comps,
      finances: resolvedFinances,
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(validFullRequired.isValid, true);

    // Melhor Goleiro sozinho em score_only é 100% válido
    const gkOnly = resolveOperationFinancesContext(
      { bestGoalkeeperPrizeEnabled: true },
      [makeCompetition({ id: "div-a", hasYellowCardTiebreaker: false, hasRedCardTiebreaker: false })],
    );
    const gkResult = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_only",
        playerRatingsMode: "off",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      },
      competitions: [
        makeCompetition({
          id: "div-a",
          hasYellowCardTiebreaker: false,
          hasRedCardTiebreaker: false,
        }),
      ],
      finances: gkOnly,
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(gkResult.isValid, true);
  });

  it("CMP-PTS-01 / T04-08 (D3): ignored-card-tiebreakers é emitido como 'info' (não 'warning') inclusive em copas de 2 fases", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const result = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_and_scorers",
        playerRatingsMode: "off",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: false,
      },
      competitions: [
        makeCompetition({ id: "league-serie-a", name: "Série A" }),
        makeCompetition({
          id: "cup-groups",
          name: "Copa Grupos",
          kind: "cup",
          hasKnockout: true,
          roundsCount: 6,
          hasYellowCardTiebreaker: true,
          hasRedCardTiebreaker: false,
        }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });

    assert.equal(result.isValid, true);
    assert.equal(result.warningCount, 0);
    assert.equal(result.ignoredTiebreakers.length, 2);
    const tiebreakerItem = result.items.find(
      (i) => i.id === "ignored-card-tiebreakers",
    );
    assert.equal(tiebreakerItem?.severity, "info");
  });

  it("MAT-DIS-01 (A09-07, A09-13, T02-05): bloqueia red/yellow sem full_with_cards, bloqueia each_knockout_phase sob federation_wide e alerta minLeagueRounds e ligas puras", () => {
    const base = createInitialOperationsConfig({
      id: "league-a",
      roundsCount: 38,
    });

    // Vermelho isolado sem full_with_cards bloqueia
    const redOnlyNoCards = validateOperationsConfig({
      config: {
        ...base,
        resultDetailLevel: "score_and_scorers",
        playerRatingsMode: "off",
        yellowCardSuspensionEnabled: false,
        redCardSuspensionEnabled: true,
      },
      competitions: [makeCompetition({ id: "league-a", roundsCount: 38 })],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(redOnlyNoCards.isValid, false);
    assert.equal(
      redOnlyNoCards.items.some((i) => i.id === "discipline-requires-full-detail"),
      true,
    );

    // federation_wide + each_knockout_phase bloqueia
    const fedWideKnockout = validateOperationsConfig({
      config: {
        ...base,
        cardCountScope: "federation_wide",
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "each_knockout_phase",
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(fedWideKnockout.isValid, false);
    assert.equal(
      fedWideKnockout.items.some(
        (i) => i.id === "yellow-reset-federation-wide-knockout-invalid",
      ),
      true,
    );

    // per_competition + each_knockout_phase com Liga pura + Copa alerta sobre liga pura
    const mixedPointsAndCup = validateOperationsConfig({
      config: {
        ...createInitialOperationsConfig({
          id: "league-serie-a",
          roundsCount: 38,
        }),
        cardCountScope: "per_competition",
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "each_knockout_phase",
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(mixedPointsAndCup.isValid, true);
    assert.equal(
      mixedPointsAndCup.items.some(
        (i) => i.id === "yellow-reset-knockout-ignores-points-leagues",
      ),
      true,
    );

    // Divisões com tamanhos diferentes: reset = 18 em Série A (38r) e Série B (14r) alerta minLeagueRounds
    const multiDiv = validateOperationsConfig({
      config: {
        ...base,
        cardCountScope: "per_competition",
        yellowCardSuspensionEnabled: true,
        yellowCardResetMode: "every_x_rounds",
        yellowCardResetRounds: 18,
      },
      competitions: [
        makeCompetition({ id: "league-a", name: "Série A", roundsCount: 38 }),
        makeCompetition({ id: "league-b", name: "Série B", roundsCount: 14 }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(multiDiv.isValid, true);
    assert.equal(
      multiDiv.items.some(
        (i) => i.id === "yellow-reset-rounds-exceeds-shortest-league",
      ),
      true,
    );

    // T02-05: yellowCardResetRounds = 62 é aceito, 63 é rejeitado
    const baseSerieA = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });
    const reset62 = validateOperationsConfig({
      config: {
        ...baseSerieA,
        cardCountScope: "federation_wide",
        yellowCardResetMode: "every_x_rounds",
        yellowCardResetRounds: 62,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(reset62.isValid, true);

    const reset63 = validateOperationsConfig({
      config: {
        ...baseSerieA,
        cardCountScope: "federation_wide",
        yellowCardResetMode: "every_x_rounds",
        yellowCardResetRounds: 63,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(reset63.isValid, false);
    assert.equal(
      reset63.items.some((i) => i.id === "yellow-reset-rounds-invalid"),
      true,
    );
  });

  it("MAT-PRZ-01 (A07-09, A09-13): alerta autoApprovalHours >= menor ciclo e pausa avisos de expiração quando todas as competições são 'none'", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const slowApproval = validateOperationsConfig({
      config: {
        ...base,
        approvalMode: "auto_timed",
        autoApprovalHours: 72,
      },
      competitions: SAMPLE_COMPETITIONS, // Copa fixed 3 dias = 72h
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(slowApproval.isValid, true);
    assert.equal(
      slowApproval.items.some((i) => i.id === "auto-approval-exceeds-round"),
      true,
    );

    const allNone = validateOperationsConfig({
      config: {
        ...base,
        autoApprovalHours: 168,
        earlyWarningEnabled: true,
        earlyWarningHours: 168,
      },
      competitions: [
        makeCompetition({ id: "league-serie-a", roundDateModel: "none" }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(allNone.allCompetitionsWithoutDates, true);
    assert.equal(allNone.warningCount, 0);
    assert.equal(
      allNone.items.some((i) => i.id === "competitions-without-dates"),
      true,
    );
  });

  it("TRN-EVO-01 (A10-05, A10-06): exige ao menos 1 de 3 categorias (incluindo posições), limita slots 1..6 e valida maxAttributeCap 85..99", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    // Apenas trainingAllowPositions = true é válido
    const positionsOnly = validateOperationsConfig({
      config: {
        ...base,
        trainingEnabled: true,
        trainingAllowStats: false,
        trainingAllowSpecialSkills: false,
        trainingAllowPositions: true,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(positionsOnly.isValid, true);

    // Todas as 3 desligadas + slot 7 + cap 84 -> 3 bloqueios
    const invalidTraining = validateOperationsConfig({
      config: {
        ...base,
        trainingEnabled: true,
        trainingAllowStats: false,
        trainingAllowSpecialSkills: false,
        trainingAllowPositions: false,
        trainingClubSlotLimit: 7,
        maxAttributeCap: 84,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });

    const ids = new Set(invalidTraining.items.map((i) => i.id));
    assert.equal(invalidTraining.isValid, false);
    assert.equal(ids.has("training-types-empty"), true);
    assert.equal(ids.has("training-slot-limit-invalid"), true);
    assert.equal(ids.has("training-max-attribute-cap-invalid"), true);
  });

  it("MKT-TRF-02 / PLT-TIM-01 / T02-07 (A10-07, A10-15): 0 janelas é aviso não-bloqueante; bloqueia knockout direto, competição órfã, rodada > N e sobreposição com erros granulares", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    // 1. 0 janelas em fixed_windows = WARNING não-bloqueante (A10 Decisão #2)
    const zeroWindows = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [],
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(zeroWindows.isValid, true);
    assert.equal(
      zeroWindows.items.find((i) => i.id === "fixed-windows-empty")?.severity,
      "warning",
    );

    // 2. Copa knockout direto, competição excluída, rodada > roundsCount e nome curto granular
    const invalidRows = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          createDefaultTransferWindow("w-name-only", {
            name: "A",
            competitionId: "league-serie-a",
            openRound: 2,
            closeRound: 5,
          }),
          createDefaultTransferWindow("w-knockout", {
            name: "Janela Copa Direta",
            competitionId: "cup-nacional",
            openRound: 1,
            closeRound: 2,
          }),
          createDefaultTransferWindow("w-orphan", {
            name: "Janela Órfã",
            competitionId: "deleted-comp-id",
            openRound: 1,
            closeRound: 3,
          }),
          createDefaultTransferWindow("w-out-of-bounds", {
            name: "Janela Estourada",
            competitionId: "league-serie-a",
            openRound: 35,
            closeRound: 40,
          }),
        ],
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });

    assert.equal(invalidRows.isValid, false);
    // Granularidade (A10-15): w-name-only tem erro APENAS em name, nunca em open/close
    assert.ok(invalidRows.windowFieldIssues["w-name-only"]?.name?.length);
    assert.equal(invalidRows.windowFieldIssues["w-name-only"]?.open, undefined);
    assert.equal(
      invalidRows.windowFieldIssues["w-name-only"]?.close,
      undefined,
    );
    // Demais erros bloqueantes
    assert.ok(invalidRows.windowFieldIssues["w-knockout"]?.open?.length);
    assert.ok(invalidRows.windowFieldIssues["w-orphan"]?.open?.length);
    assert.ok(invalidRows.windowFieldIssues["w-out-of-bounds"]?.close?.length);

    // 3. Sobreposição de rodadas e de datas UTC
    const overlap = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          createDefaultTransferWindow("w-r1", {
            name: "Janela R1",
            competitionId: "league-serie-a",
            openRound: 10,
            closeRound: 15,
          }),
          createDefaultTransferWindow("w-r2", {
            name: "Janela R2",
            competitionId: "league-serie-a",
            openRound: 15,
            closeRound: 20,
          }),
          {
            id: "w-d1",
            name: "Janela Data 1",
            openType: "date",
            openDateTime: "2027-01-10T10:00:00.000Z",
            openCompetitionId: "none",
            openRound: 1,
            closeType: "date",
            closeDateTime: "2027-01-20T10:00:00.000Z",
            closeCompetitionId: "none",
            closeRound: 1,
          },
          {
            id: "w-d2",
            name: "Janela Data 2",
            openType: "date",
            openDateTime: "2027-01-18T10:00:00.000Z",
            openCompetitionId: "none",
            openRound: 1,
            closeType: "date",
            closeDateTime: "2027-01-25T10:00:00.000Z",
            closeCompetitionId: "none",
            closeRound: 1,
          },
        ],
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(overlap.isValid, false);
    assert.equal(
      overlap.items.some((i) => i.id === "transfer-windows-overlap"),
      true,
    );
    assert.ok(overlap.windowFieldIssues["w-r1"]?.overlap?.length);
    assert.ok(overlap.windowFieldIssues["w-d2"]?.overlap?.length);

    // 4. Copa 2 fases com roundsCount válido (ex.: 6 rodadas) é aceita em competition_round
    const cupStage1Valid = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          createDefaultTransferWindow("w-cup-groups", {
            name: "Janela Fase de Grupos",
            competitionId: "cup-groups",
            openRound: 2,
            closeRound: 6,
          }),
        ],
      },
      competitions: [
        ...SAMPLE_COMPETITIONS,
        makeCompetition({
          id: "cup-groups",
          name: "Copa Grupos",
          kind: "cup",
          hasKnockout: true,
          roundsCount: 6,
        }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(cupStage1Valid.isValid, true);

    // 5. Data no passado e fechando antes do início agendado da competição gera warning
    const pastDateWarn = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "fixed_windows",
        transferWindows: [
          {
            id: "w-past",
            name: "Janela Passada",
            openType: "date",
            openDateTime: "2026-12-01T10:00:00.000Z",
            openCompetitionId: "none",
            openRound: 1,
            closeType: "date",
            closeDateTime: "2026-12-05T10:00:00.000Z",
            closeCompetitionId: "none",
            closeRound: 1,
          },
        ],
      },
      competitions: [
        makeCompetition({
          startTrigger: "date",
          startDateTime: "2026-12-20T12:00:00.000Z",
        }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(pastDateWarn.isValid, true);
    assert.ok(pastDateWarn.windowRowWarnings["w-past"]?.length);
    assert.equal(
      pastDateWarn.items.some((i) => i.id === "transfer-windows-date-warnings"),
      true,
    );
  });

  it("FIN-VAL-01 / MKT-LOA-01 (A10-03, A10-08, A10-10): bloqueia % OVR sem tabela OVR, aceita piso fixo 0, bloqueia loansEnabled sem directProposalsEnabled e alerta minLeagueRounds", () => {
    const base = createInitialOperationsConfig({
      id: "league-a",
      roundsCount: 38,
    });

    // % OVR sem tabela OVR no Passo 03 = ERRO BLOQUEANTE (inclusive sob regime closed)
    const missingOvrClosed = validateOperationsConfig({
      config: {
        ...base,
        windowRegime: "closed",
        minTransferPriceMode: "ovr_reference_pct",
        minTransferPriceOvrPercent: 60,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances({ ovrReferenceValueEnabled: false }),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(missingOvrClosed.isValid, false);
    assert.equal(
      missingOvrClosed.items.find((i) => i.id === "min-price-missing-ovr-table")
        ?.severity,
      "error",
    );

    // Piso fixo = 0 é válido (mercado livre)
    const fixedZero = validateOperationsConfig({
      config: {
        ...createInitialOperationsConfig({
          id: "league-serie-a",
          roundsCount: 38,
        }),
        minTransferPriceMode: "fixed_amount",
        minTransferPriceFixedAmount: 0,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(fixedZero.isValid, true);

    // loansEnabled = true com directProposalsEnabled = false -> ERRO BLOQUEANTE
    const orphanLoans = validateOperationsConfig({
      config: {
        ...base,
        directProposalsEnabled: false,
        loansEnabled: true,
      },
      competitions: SAMPLE_COMPETITIONS,
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(orphanLoans.isValid, false);
    assert.equal(
      orphanLoans.items.some((i) => i.id === "loans-require-direct-proposals"),
      true,
    );

    // Empréstimo maior que menor divisão gera aviso
    const loanExceedsMin = validateOperationsConfig({
      config: {
        ...base,
        loansEnabled: true,
        loanMaxDurationRounds: 16,
      },
      competitions: [
        makeCompetition({ id: "league-a", name: "Série A", roundsCount: 38 }),
        makeCompetition({ id: "league-b", name: "Série B", roundsCount: 10 }),
      ],
      finances: makeFinances(),
      nowMs: FIXED_NOW_MS,
    });
    assert.equal(loanExceedsMin.isValid, true);
    assert.equal(
      loanExceedsMin.items.some(
        (i) => i.id === "loan-duration-exceeds-shortest-league",
      ),
      true,
    );
  });

  it("MKT-TRF-02 (A10-07): computeProportionalWindowRounds gera janelas válidas para ligas curtas (1..38 rodadas)", () => {
    for (const total of [1, 2, 3, 6, 14, 38, 62]) {
      const { openRound, closeRound } = computeProportionalWindowRounds(total);
      assert.ok(openRound >= 1 && openRound <= total);
      assert.ok(closeRound >= openRound && closeRound <= total);
    }
  });

  it("MAT-PRZ-01 / MAT-WO-01 / MAT-DIS-01 / TRN-EVO-01 / MKT-TRF-02: valida fronteiras exatas (min-1 / min / max / max+1 / decimal)", () => {
    const base = createInitialOperationsConfig({
      id: "league-serie-a",
      roundsCount: 38,
    });

    const cases: Array<{
      label: string;
      patch: Partial<OperationsConfig>;
      expectedErrorId: string | null;
      finances?: Partial<OperationFinancesContext>;
    }> = [
      // autoApprovalHours (1..168)
      {
        label: "autoApprovalHours = 0",
        patch: { autoApprovalHours: 0 },
        expectedErrorId: "auto-approval-hours-invalid",
      },
      {
        label: "autoApprovalHours = 1",
        patch: { autoApprovalHours: 1 },
        expectedErrorId: null,
      },
      {
        label: "autoApprovalHours = 168",
        patch: { autoApprovalHours: 168 },
        expectedErrorId: null,
      },
      {
        label: "autoApprovalHours = 169",
        patch: { autoApprovalHours: 169 },
        expectedErrorId: "auto-approval-hours-invalid",
      },
      {
        label: "autoApprovalHours decimal",
        patch: { autoApprovalHours: 12.5 },
        expectedErrorId: "auto-approval-hours-invalid",
      },
      // postRoundGraceHours (0..24)
      {
        label: "postRoundGraceHours = -1",
        patch: { postRoundGraceHours: -1 },
        expectedErrorId: "post-round-grace-invalid",
      },
      {
        label: "postRoundGraceHours = 0",
        patch: { postRoundGraceHours: 0 },
        expectedErrorId: null,
      },
      {
        label: "postRoundGraceHours = 24",
        patch: { postRoundGraceHours: 24 },
        expectedErrorId: null,
      },
      {
        label: "postRoundGraceHours = 25",
        patch: { postRoundGraceHours: 25 },
        expectedErrorId: "post-round-grace-invalid",
      },
      // expireExtendHours (1..72)
      {
        label: "expireExtendHours = 0",
        patch: { expireAction: "extend_once", expireExtendHours: 0 },
        expectedErrorId: "extend-hours-invalid",
      },
      {
        label: "expireExtendHours = 72",
        patch: { expireAction: "extend_once", expireExtendHours: 72 },
        expectedErrorId: null,
      },
      {
        label: "expireExtendHours = 73",
        patch: { expireAction: "extend_once", expireExtendHours: 73 },
        expectedErrorId: "extend-hours-invalid",
      },
      // earlyWarningHours (1..168)
      {
        label: "earlyWarningHours = 0",
        patch: { earlyWarningEnabled: true, earlyWarningHours: 0 },
        expectedErrorId: "early-warning-invalid",
      },
      {
        label: "earlyWarningHours = 169",
        patch: { earlyWarningEnabled: true, earlyWarningHours: 169 },
        expectedErrorId: "early-warning-invalid",
      },
      // woDefaultWinnerGoals (1..10)
      {
        label: "woDefaultWinnerGoals = 0",
        patch: { woDefaultWinnerGoals: 0 },
        expectedErrorId: "wo-default-goals-invalid",
      },
      {
        label: "woDefaultWinnerGoals = 11",
        patch: { woDefaultWinnerGoals: 11 },
        expectedErrorId: "wo-default-goals-invalid",
      },
      // woSeasonLimitCount (1..20)
      {
        label: "woSeasonLimitCount = 0",
        patch: { woSeasonLimitEnabled: true, woSeasonLimitCount: 0 },
        expectedErrorId: "wo-season-limit-invalid",
      },
      {
        label: "woSeasonLimitCount = 21",
        patch: { woSeasonLimitEnabled: true, woSeasonLimitCount: 21 },
        expectedErrorId: "wo-season-limit-invalid",
      },
      // yellowCardsThreshold (2..10)
      {
        label: "yellowCardsThreshold = 1",
        patch: { yellowCardsThreshold: 1 },
        expectedErrorId: "yellow-threshold-invalid",
      },
      {
        label: "yellowCardsThreshold = 11",
        patch: { yellowCardsThreshold: 11 },
        expectedErrorId: "yellow-threshold-invalid",
      },
      // redCardSuspensionMatches (1..10)
      {
        label: "redCardSuspensionMatches = 0",
        patch: { redCardSuspensionMatches: 0 },
        expectedErrorId: "red-suspension-invalid",
      },
      {
        label: "redCardSuspensionMatches = 11",
        patch: { redCardSuspensionMatches: 11 },
        expectedErrorId: "red-suspension-invalid",
      },
      // trainingClubSlotLimit (1..6) & maxAttributeCap (85..99)
      {
        label: "trainingClubSlotLimit = 0",
        patch: { trainingClubSlotLimit: 0 },
        expectedErrorId: "training-slot-limit-invalid",
      },
      {
        label: "trainingClubSlotLimit = 7",
        patch: { trainingClubSlotLimit: 7 },
        expectedErrorId: "training-slot-limit-invalid",
      },
      {
        label: "maxAttributeCap = 84",
        patch: { maxAttributeCap: 84 },
        expectedErrorId: "training-max-attribute-cap-invalid",
      },
      {
        label: "maxAttributeCap = 100",
        patch: { maxAttributeCap: 100 },
        expectedErrorId: "training-max-attribute-cap-invalid",
      },
      // window limits (1..32)
      {
        label: "maxIncomingPerWindow = 0",
        patch: {
          windowRegime: "fixed_windows",
          windowTransferLimitsEnabled: true,
          maxIncomingPerWindow: 0,
        },
        expectedErrorId: "window-limits-out-of-range",
      },
      {
        label: "maxOutgoingPerWindow = 33",
        patch: {
          windowRegime: "fixed_windows",
          windowTransferLimitsEnabled: true,
          maxOutgoingPerWindow: 33,
        },
        expectedErrorId: "window-limits-out-of-range",
      },
      // minTransferPriceOvrPercent (1..100)
      {
        label: "minTransferPriceOvrPercent = 0",
        patch: {
          minTransferPriceMode: "ovr_reference_pct",
          minTransferPriceOvrPercent: 0,
        },
        finances: { ovrReferenceValueEnabled: true },
        expectedErrorId: "min-transfer-price-pct-invalid",
      },
      {
        label: "minTransferPriceOvrPercent = 101",
        patch: {
          minTransferPriceMode: "ovr_reference_pct",
          minTransferPriceOvrPercent: 101,
        },
        finances: { ovrReferenceValueEnabled: true },
        expectedErrorId: "min-transfer-price-pct-invalid",
      },
      // auctionMinIncrementPercent (1..100)
      {
        label: "auctionMinIncrementPercent = 100",
        patch: {
          auctionMinIncrementMode: "percentage",
          auctionMinIncrementPercent: 100,
        },
        expectedErrorId: null,
      },
      {
        label: "auctionMinIncrementPercent = 101",
        patch: {
          auctionMinIncrementMode: "percentage",
          auctionMinIncrementPercent: 101,
        },
        expectedErrorId: "auction-increment-pct-invalid",
      },
      // loanMaxDurationRounds (1..62)
      {
        label: "loanMaxDurationRounds = 0",
        patch: { loanMaxDurationRounds: 0 },
        expectedErrorId: "loan-duration-invalid",
      },
      {
        label: "loanMaxDurationRounds = 63",
        patch: { loanMaxDurationRounds: 63 },
        expectedErrorId: "loan-duration-invalid",
      },
    ];

    for (const tc of cases) {
      const result = validateOperationsConfig({
        config: { ...base, ...tc.patch },
        competitions: SAMPLE_COMPETITIONS,
        finances: makeFinances(tc.finances),
        nowMs: FIXED_NOW_MS,
      });

      if (tc.expectedErrorId === null) {
        assert.equal(
          result.isValid,
          true,
          `Esperava válido para: ${tc.label}, recebeu: ${result.items.map((i) => i.id).join(", ")}`,
        );
      } else {
        assert.equal(
          result.items.some(
            (i) => i.id === tc.expectedErrorId && i.severity === "error",
          ),
          true,
          `Esperava erro '${tc.expectedErrorId}' para: ${tc.label}`,
        );
      }
    }
  });
});
