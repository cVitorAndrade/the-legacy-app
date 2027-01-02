import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../scripts/test-dom";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";
import {
  WIZARD_STEP_STATUS_EVENT,
  WIZARD_STORAGE_SCHEMA_VERSION,
  parseStep1SetupStorage,
  parseStep2CompetitionsStorage,
  parseStep3FinancesStorage,
  parseStep4MarketStorage,
  parseStep5DraftStorage,
  parseStep6ReviewStorage,
  publishWizardStepStatus,
  readStep1SetupStorage,
  readStep2CompetitionsStorage,
  readStep3FinancesStorage,
  readStep4MarketStorage,
  readStep5DraftStorage,
  readStep6ReviewStorage,
  readWizardStepStatuses,
  sanitizeStep1SetupForStorage,
  sanitizeStep3FinancesForStorage,
  sanitizeStep4MarketForStorage,
  sanitizeStep5DraftForStorage,
  sanitizeStep6ReviewForStorage,
  step1SetupStorageSchema,
  step2CompetitionsStorageSchema,
  step3FinancesStorageSchema,
  step4MarketStorageSchema,
  step5DraftStorageSchema,
  step6ReviewStorageSchema,
  writeStep1SetupStorage,
  writeStep2CompetitionsStorage,
  writeStep3FinancesStorage,
  writeStep4LoansOverrideStorage,
  writeStep4MarketStorage,
  writeStep5DraftStorage,
  writeStep6ReviewStorage,
} from "./wizard-storage-schemas";

let installedDom: ReturnType<typeof installTestDom> | null = null;

before(() => {
  installedDom = installTestDom("https://thelegacy.local/app/federations/new/setup");
});

afterEach(() => {
  window.sessionStorage.clear();
});

after(async () => {
  await installedDom?.teardown();
});

describe("wizard-storage-schemas (T05-06, A04-01, A04-03, T04-07)", () => {
  it("SQD-OVR-01 / T05-06: aceita overallRules na faixa integral 1..99 (incluindo 1..59), deduplica IDs e sanitiza optStatus transitório", () => {
    const parsed = step1SetupStorageSchema.parse({
      optSnapshotId: "550e8400-e29b-41d4-a716-446655440000",
      optStatus: "uploading",
      optFileName: "temp.opt",
      positionCounts: {
        goalkeepers: 2,
        defenders: 6,
        midfielders: 8,
        forwards: 4,
      },
      selectedClubIds: ["c1", "c2", "c1"],
      selectedPlayerIds: ["p1", "p2", "p2", "p3"],
      overallRules: [
        { id: "low-band", range: { min: 1, max: 59 }, quantity: 3 },
        { id: "high-band", range: { min: 90, max: 99 }, quantity: 2 },
      ],
      preAllocatedPlayers: [
        {
          id: "a1",
          playerId: "p1",
          name: "Jogador Base",
          positions: ["CB"],
          allocatedClubId: "c1",
          allocatedAt: "Clube 1",
          overall: 42,
        },
      ],
    });

    assert.equal(parsed.schemaVersion, WIZARD_STORAGE_SCHEMA_VERSION);
    assert.equal(parsed.optStatus, "idle");
    assert.deepEqual(parsed.selectedClubIds, ["c1", "c2"]);
    assert.deepEqual(parsed.selectedPlayerIds, ["p1", "p2", "p3"]);
    assert.equal(parsed.overallRules?.[0]?.range.min, 1);
    assert.equal(parsed.overallRules?.[0]?.range.max, 59);
    assert.equal(parsed.preAllocatedPlayers?.[0]?.overall, 42);
  });

  it("T05-06: parseStep1SetupStorage recupera subcampos válidos quando apenas um subcampo está corrompido", () => {
    const recovered = parseStep1SetupStorage({
      optSnapshotId: "snap-1",
      optStatus: "completed",
      optFileName: "patch.opt",
      positionCounts: { goalkeepers: 0, defenders: 6, midfielders: 8, forwards: 4 }, // inválido (0 GK)
      selectedClubIds: ["rma", "bar", "rma"],
      selectedPlayerIds: ["p1", "p2"],
      overallRules: [
        { id: "valid", range: { min: 10, max: 50 }, quantity: 2 },
        { id: "", range: { min: 0, max: 120 }, quantity: 0 }, // inválido
      ],
    });

    assert.ok(recovered);
    assert.equal(recovered.optStatus, "completed");
    assert.equal(recovered.optFileName, "patch.opt");
    assert.equal(recovered.positionCounts, undefined);
    assert.deepEqual(recovered.selectedClubIds, ["rma", "bar"]);
    assert.deepEqual(recovered.selectedPlayerIds, ["p1", "p2"]);
    assert.equal(recovered.overallRules?.length, 1);
    assert.equal(recovered.overallRules?.[0]?.id, "valid");
  });

  it("A04-01 / A04-10: writeStep1SetupStorage nunca grava status transitórios (uploading/ready/error)", () => {
    const sanitizedError = sanitizeStep1SetupForStorage({
      optSnapshotId: "snap-1",
      optStatus: "error",
      optFileName: "broken.opt",
      positionCounts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
      selectedClubIds: ["c1", "c2"],
      selectedPlayerIds: ["p1"],
      overallRules: [],
      preAllocatedPlayers: [],
    });

    assert.equal(sanitizedError.optStatus, "idle");
    assert.equal(sanitizedError.optFileName, null);

    writeStep1SetupStorage({
      optSnapshotId: "snap-custom",
      optStatus: "completed",
      optFileName: "meu-patch.opt",
      positionCounts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
      selectedClubIds: ["c1", "c2", "c2"],
      selectedPlayerIds: ["p1", "p2"],
      overallRules: [{ id: "r1", range: { min: 1, max: 74 }, quantity: 4 }],
      preAllocatedPlayers: [],
    });

    const loaded = readStep1SetupStorage();
    assert.ok(loaded);
    assert.equal(loaded.optStatus, "completed");
    assert.equal(loaded.optFileName, "meu-patch.opt");
    assert.deepEqual(loaded.selectedClubIds, ["c1", "c2"]);
    assert.ok(window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step1Setup));
  });

  it("T05-06: valida schemas canônicos dos Passos 02 a 06 preservando rosterSnapshot/engineVersion e defaults seguros", () => {
    const step2 = step2CompetitionsStorageSchema.parse({
      leagues: [{ id: "serie-a", name: "Série A" }],
      cups: [{ id: "copa-1", name: "Copa Nacional" }],
    });
    assert.equal(step2.leagues[0]?.clubsCount, 16);
    assert.equal(step2.leagues[0]?.startTrigger, "manual");
    assert.equal(step2.cups[0]?.groupStageMatchFormat, "round_trip");

    const step3 = step3FinancesStorageSchema.parse({
      config: {
        currencyPreset: "EUR",
        ovrReferenceValueEnabled: false,
        seasonRolloverMode: "reset",
        salaryBillingCycle: "season_upfront",
      },
    });
    assert.equal(step3.config?.currencyPreset, "EUR");
    assert.equal(step3.config?.seasonRolloverMode, "accumulate");
    assert.equal(step3.config?.salaryBillingCycle, "per_closed_round");

    const step4 = step4MarketStorageSchema.parse({
      config: {
        resultDetailLevel: "score_goals_assists",
        approvalMode: "auto_immediate",
        conflictResolver: "admin_or_moderator",
        playerRatingsMode: "optional",
      },
    });
    assert.equal(step4.config?.resultDetailLevel, "score_and_scorers");
    assert.equal(step4.config?.approvalMode, "auto_timed");
    assert.equal(step4.config?.conflictResolver, "admin_or_commissioner");

    const step5 = step5DraftStorageSchema.parse({
      engineVersion: "1.0.0",
      rosterSnapshot: { clubs: [] },
      config: {
        surplusPolicy: "auction_pool",
        timeoutPolicy: "skip_turn",
      },
    });
    assert.equal(step5.engineVersion, "1.0.0");
    assert.deepEqual(step5.rosterSnapshot, { clubs: [] });
    assert.equal(step5.config?.surplusPolicy, "admin_pool");
    assert.equal(step5.config?.timeoutPolicy, "auto_pick_best_fit");

    const step6 = step6ReviewStorageSchema.parse({
      federationName: "Master Liga Brasil",
      launchMode: "draft_only",
      clubAssignment: { mode: "club_draw", drawMode: "division_pots" },
    });
    assert.equal(step6.launchMode, "open_registrations");
    assert.equal(step6.clubAssignment?.drawMode, "division_pots");
  });

  it("T04-07: publishWizardStepStatus persiste e emite evento reativo para o WizardStepHeader sem duplicar eventos iguais", () => {
    let eventCount = 0;
    const listener = () => {
      eventCount += 1;
    };
    window.addEventListener(WIZARD_STEP_STATUS_EVENT, listener);

    try {
      publishWizardStepStatus(1, {
        isValid: false,
        blockingErrorsCount: 2,
        warningsCount: 1,
      });
      assert.equal(eventCount, 1);
      assert.equal(readWizardStepStatuses()["1"]?.blockingErrorsCount, 2);

      // Mesmo status não deve disparar novo evento
      publishWizardStepStatus(1, {
        isValid: false,
        blockingErrorsCount: 2,
        warningsCount: 1,
      });
      assert.equal(eventCount, 1);

      publishWizardStepStatus(1, {
        isValid: true,
        blockingErrorsCount: 0,
        warningsCount: 0,
      });
      assert.equal(eventCount, 2);
      assert.equal(readWizardStepStatuses()["1"]?.isValid, true);
    } finally {
      window.removeEventListener(WIZARD_STEP_STATUS_EVENT, listener);
    }
  });

  it("T05-06 / CMP-CAL-02 / A05-05: parseStep2CompetitionsStorage migra campos legados (goals_pro, roundOpeningWeekday pt-BR, playoffQualifiers) e sanitiza autoOpenNextRound", () => {
    const recovered = parseStep2CompetitionsStorage({
      timezone: "Invalid/Tz",
      leagues: [
        {
          id: "l-legacy",
          name: "Série A",
          acronym: "SAE",
          divisionLevel: 1,
          clubsCount: 4,
          clubIds: ["c1", "c2", "c3", "c4", "c1"],
          playoffQualifiers: 4,
          playoffLegs: "single_leg",
          playoffFinalLegs: "single_leg",
          playoffAwayGoalsRule: true,
          promotionPlayoffSlots: 2,
          relegationPlayoffSlots: 2,
          calendarMode: "manual",
          roundDateModel: "manual",
          roundOpeningWeekday: "Quinta-feira",
          autoOpenNextRound: true,
          tiebreakers: [
            { id: "draw" },
            { id: "goals_pro" },
            { id: "wins" },
          ],
        },
      ],
      cups: [
        {
          id: "c-legacy",
          name: "Supercopa",
          acronym: "SUP",
          totalSlots: 2,
          cupFormat: "knockout",
          knockoutLegs: "two_legs",
          finalLegs: "single_leg",
          awayGoalsRule: true,
          thirdPlaceMatch: true,
          startTrigger: "after_competition",
          startReferenceCompetitionId: "l-legacy",
          qualificationRules: [
            {
              id: "r1",
              sourceType: "manual_invite",
              positionFrom: 5,
              slotsCount: 2,
              entryStage: "knockout_bye",
            },
          ],
        },
      ],
    });

    assert.ok(recovered);
    assert.equal(recovered.timezone, "America/Sao_Paulo");

    const league = recovered.leagues[0]!;
    assert.deepEqual(league.clubIds, ["c1", "c2", "c3", "c4"]);
    assert.equal(league.knockoutQualifiers, 4);
    assert.equal(league.knockoutAwayGoalsRule, false);
    assert.equal(league.autoOpenNextRound, false);
    assert.deepEqual(league.roundOpeningWeekdays, ["thu"]);
    assert.equal(league.tiebreakers[0]?.id, "goals_for");
    assert.equal(
      league.tiebreakers[league.tiebreakers.length - 1]?.id,
      "draw",
    );

    const cup = recovered.cups[0]!;
    assert.equal(cup.awayGoalsRule, false);
    assert.equal(cup.thirdPlaceMatch, false);
    // Regra: CMP-QLF-02 / CMP-CAL-02 (7C-2) — sem default silencioso "MANUAL" e jogo único sanitizado para fixed/autoOpen=false
    assert.equal(cup.missingOriginContingency, null);
    assert.equal(cup.roundDateModel, "fixed");
    assert.equal(cup.autoOpenNextRound, false);
    assert.deepEqual(cup.startReferenceCompetitionIds, ["l-legacy"]);
    assert.equal(cup.qualificationRules[0]?.positionFrom, 1);
    assert.equal(cup.qualificationRules[0]?.entryStage, "initial");

    // Jogo único com recurrent + autoOpenNextRound=true vindos do storage é migrado para fixed + false
    const sanitizedSingleCycle = parseStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: [
        {
          id: "l-2c",
          name: "Mini Liga",
          acronym: "MNL",
          divisionLevel: 1,
          clubsCount: 2,
          clubIds: ["c1", "c2"],
          leagueFormat: "points",
          format: "single",
          roundDateModel: "recurrent",
          roundOpeningWeekdays: ["mon"],
          autoOpenNextRound: true,
        },
      ],
      cups: [
        {
          id: "c-sup",
          name: "Supercopa",
          acronym: "SUP",
          totalSlots: 2,
          cupFormat: "knockout",
          finalLegs: "single_leg",
          roundDateModel: "recurrent",
          roundOpeningWeekdays: ["wed"],
          autoOpenNextRound: true,
          missingOriginContingency: "RANDOM",
          qualificationRules: [],
        },
      ],
    });
    assert.ok(sanitizedSingleCycle);
    assert.equal(sanitizedSingleCycle.leagues[0]!.roundDateModel, "fixed");
    assert.equal(sanitizedSingleCycle.leagues[0]!.autoOpenNextRound, false);
    assert.equal(sanitizedSingleCycle.cups[0]!.roundDateModel, "fixed");
    assert.equal(sanitizedSingleCycle.cups[0]!.autoOpenNextRound, false);
    assert.equal(
      sanitizedSingleCycle.cups[0]!.missingOriginContingency,
      "RANDOM",
    );

    // Paridade na escrita (writeStep2CompetitionsStorage / sanitizeStep2CompetitionsForStorage):
    // ciclo único com recurrent + autoOpenNextRound=true é sanitizado antes de gravar no storage
    writeStep2CompetitionsStorage({
      timezone: "America/Sao_Paulo",
      leagues: [
        {
          ...sanitizedSingleCycle.leagues[0]!,
          roundDateModel: "recurrent",
          autoOpenNextRound: true,
        },
      ],
      cups: [
        {
          ...sanitizedSingleCycle.cups[0]!,
          roundDateModel: "recurrent",
          autoOpenNextRound: true,
        },
      ],
    });
    const rawSaved = JSON.parse(
      window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.step2Competitions)!,
    ) as {
      leagues: Array<{ roundDateModel: string; autoOpenNextRound: boolean }>;
      cups: Array<{ roundDateModel: string; autoOpenNextRound: boolean }>;
    };
    assert.equal(rawSaved.leagues[0]!.roundDateModel, "fixed");
    assert.equal(rawSaved.leagues[0]!.autoOpenNextRound, false);
    assert.equal(rawSaved.cups[0]!.roundDateModel, "fixed");
    assert.equal(rawSaved.cups[0]!.autoOpenNextRound, false);

    writeStep2CompetitionsStorage({
      timezone: "America/Manaus",
      hasManualDivisionsCustomization: true,
      hasManualInitialCupCustomization: false,
      leagues: recovered.leagues,
      cups: recovered.cups,
    });
    const roundTrip = readStep2CompetitionsStorage();
    assert.equal(roundTrip?.timezone, "America/Manaus");
    assert.equal(roundTrip?.hasManualDivisionsCustomization, true);
  });

  it("PLT-TIM-01 / CMP-FMT-01 / T05-06: migra startDateTime naive no fuso da federação, aceita campos null legados e sanitiza final única em 2 fases", () => {
    const recovered = parseStep2CompetitionsStorage({
      timezone: "Europe/Lisbon",
      leagues: [
        {
          id: "l1",
          name: "Liga 1",
          acronym: "LG1",
          divisionLevel: 1,
          clubsCount: 4,
          clubIds: ["c1", "c2", "c3", "c4"],
          leagueFormat: "points_knockout",
          knockoutQualifiers: 2,
          knockoutLegs: "two_legs",
          knockoutFinalLegs: "single_leg",
          knockoutAwayGoalsRule: true,
          promotionSlots: 0,
          promotionDestinationId: "stale-dest",
          relegationSlots: 0,
          relegationDestinationId: null,
          startTrigger: "date",
          startDateTime: "2027-01-10T20:00",
          startReferenceCompetitionId: null,
          roundDurationDays: 45,
        },
      ],
      cups: [
        {
          id: "c-2stage-final",
          name: "Copa Final Direta",
          acronym: "CFD",
          totalSlots: 4,
          cupFormat: "league_knockout",
          leagueStageQualifiers: 2,
          knockoutLegs: "two_legs",
          finalLegs: "single_leg",
          awayGoalsRule: true,
          thirdPlaceMatch: true,
          startTrigger: "date",
          startDateTime: "2027-01-15T18:30",
          qualificationRules: [
            {
              id: "r1",
              sourceType: "league_all",
              sourceCompetitionId: "l1",
              positionFrom: null,
              slotsCount: 4,
              entryStage: null,
            },
          ],
        },
      ],
    });

    assert.ok(recovered);
    assert.equal(recovered.timezone, "Europe/Lisbon");
    // 20:00 em Europe/Lisbon no inverno (WET = UTC+0) -> 2027-01-10T20:00:00.000Z
    assert.equal(
      recovered.leagues[0]?.startDateTime,
      "2027-01-10T20:00:00.000Z",
    );
    assert.equal(recovered.leagues[0]?.roundDurationDays, 30);
    assert.equal(recovered.leagues[0]?.knockoutAwayGoalsRule, false);
    assert.equal(recovered.leagues[0]?.promotionDestinationId, "none");
    assert.equal(recovered.leagues[0]?.relegationDestinationId, "none");

    // Copa 2 fases com 2 classificados ao mata-mata (final direta jogo único): sem gol fora nem 3º lugar
    assert.equal(
      recovered.cups[0]?.startDateTime,
      "2027-01-15T18:30:00.000Z",
    );
    assert.equal(recovered.cups[0]?.awayGoalsRule, false);
    assert.equal(recovered.cups[0]?.thirdPlaceMatch, false);
  });

  it("FIN-ROL-01 / FIN-SAL-01 / FIN-PRZ-01 / T05-06: parseStep3FinancesStorage migra legados (*Pct, reset, season_upfront, assistLeader/motmLeader), descarta campos removidos e recupera subcampos válidos", () => {
    const recovered = parseStep3FinancesStorage({
      config: {
        budgetMode: "single_value",
        singleBudget: 95_000_000,
        currencyPreset: "BRL",
        currencySymbol: "R$",
        seasonRolloverMode: "reset",
        salaryBillingCycle: "season_upfront",
        unassignedClubBehavior: "normal",
        dynamicMarketValueEnabled: true,
        dynamicMarketVolatility: "aggressive",
        marketPurchaseTaxEnabled: true,
        marketPurchaseTaxPct: 12,
        playerReleaseRefundMode: "percentage",
        playerReleaseRefundPct: 45,
        assistLeaderPrizeEnabled: true,
        assistLeaderPrizeAmount: 1_800_000,
        motmLeaderPrizeEnabled: true,
        motmLeaderPrizeAmount: 1_200_000,
        highestAvgRatingPrizeEnabled: true,
        highestAvgRatingPrizeAmount: 2_000_000,
        individualPrizeOverridesByCompetition: {
          "cup-1": {
            mode: "custom",
            topScorerPrizeEnabled: true,
            topScorerPrizeAmount: 1_500_000,
          },
        },
        // Subcampo corrompido propositalmente para provar recuperação resiliente
        balanceVisibility: "invalid_mode",
      },
    });

    assert.ok(recovered?.config);
    assert.equal(recovered.config.budgetMode, "single_value");
    assert.equal(recovered.config.singleBudget, 95_000_000);
    assert.equal(recovered.config.seasonRolloverMode, "accumulate");
    assert.equal(recovered.config.salaryBillingCycle, "per_closed_round");
    assert.equal(recovered.config.marketPurchaseTaxPercent, 12);
    assert.equal(recovered.config.playerReleaseRefundPercent, 45);
    assert.equal(recovered.config.topAssisterPrizeEnabled, true);
    assert.equal(recovered.config.topAssisterPrizeAmount, 1_800_000);
    assert.equal(recovered.config.mostMotmsPrizeEnabled, true);
    assert.equal(recovered.config.mostMotmsPrizeAmount, 1_200_000);
    assert.equal(recovered.config.highestAvgRatingPrizeEnabled, true);
    assert.equal(
      recovered.config.individualPrizeOverridesByCompetition?.["cup-1"]?.mode,
      "custom",
    );
    assert.equal(recovered.config.balanceVisibility, undefined);
    assert.equal("unassignedClubBehavior" in recovered.config, false);
    assert.equal("dynamicMarketValueEnabled" in recovered.config, false);

    assert.equal(writeStep3FinancesStorage(recovered.config), true);
    const loaded = readStep3FinancesStorage();
    assert.equal(loaded?.config?.singleBudget, 95_000_000);
    assert.equal(loaded?.config?.marketPurchaseTaxPercent, 12);
    assert.equal(loaded?.config?.topAssisterPrizeAmount, 1_800_000);

    const step4 = parseStep4MarketStorage({
      loansEnabled: false,
      config: { resultDetailLevel: "score_goals_assists" },
    });
    assert.equal(step4?.loansEnabled, false);
    assert.equal(step4?.config?.resultDetailLevel, "score_and_scorers");

    const step5 = parseStep5DraftStorage({
      config: { draftMode: "opening_auction", fixedOpeningBid: 2_000_000 },
    });
    assert.equal(step5?.config?.draftMode, "opening_auction");
    assert.equal(step5?.config?.fixedOpeningBid, 2_000_000);
  });

  it("T05-06 / A08-06 / A08-15: parseStep3FinancesStorage rejeita lixo sem campos válidos, aceita payload plano, tolera opcionais omitidos em copa e recupera itens válidos em coleções corrompidas", () => {
    // JSON arbitrário sem chaves reconhecidas deve retornar null (nunca objeto vazio válido)
    assert.equal(parseStep3FinancesStorage({ foo: "bar", count: 42 }), null);
    assert.equal(parseStep3FinancesStorage({ config: { unknownKey: true } }), null);

    // Payload plano sem envelope { config } recupera campos válidos no fallback
    const flatRecovered = parseStep3FinancesStorage({
      budgetMode: "single_value",
      singleBudget: 72_000_000,
    });
    assert.ok(flatRecovered);
    assert.equal(flatRecovered.config.singleBudget, 72_000_000);

    // Copa omitindo runnerUpAmount / semifinalistAmount (undefined) normaliza para null sem descartar o mapa
    const optionalCupFields = parseStep3FinancesStorage({
      config: {
        cupPrizesByCup: {
          "cup-1": {
            enabled: true,
            championAmount: 10_000_000,
          },
        },
      },
    });
    assert.equal(
      optionalCupFields?.config.cupPrizesByCup?.["cup-1"]?.championAmount,
      10_000_000,
    );
    assert.equal(
      optionalCupFields?.config.cupPrizesByCup?.["cup-1"]?.runnerUpAmount,
      null,
    );
    assert.equal(
      optionalCupFields?.config.cupPrizesByCup?.["cup-1"]?.semifinalistAmount,
      null,
    );

    // Recuperação item-a-item em arrays/mapas com 1 entrada corrompida
    const partialRecovered = parseStep3FinancesStorage({
      config: {
        clubBudgets: {
          "club-ok": 50_000_000,
          "club-bad": -500,
        },
        ovrSalaryTiers: [
          { id: "t1", minOverall: 1, maxOverall: 99, salaryPerRound: 30_000 },
          { id: "", minOverall: 120, maxOverall: 150, salaryPerRound: -1 },
        ],
        cupPrizesByCup: {
          "cup-ok": {
            enabled: true,
            championAmount: 8_000_000,
            runnerUpAmount: null,
            semifinalistAmount: null,
          },
          "cup-bad": { enabled: "sim", championAmount: "abc" },
        },
      },
    });
    assert.deepEqual(partialRecovered?.config.clubBudgets, {
      "club-ok": 50_000_000,
    });
    assert.equal(partialRecovered?.config.ovrSalaryTiers?.length, 1);
    assert.equal(partialRecovered?.config.ovrSalaryTiers?.[0]?.id, "t1");
    assert.ok(partialRecovered?.config.cupPrizesByCup?.["cup-ok"]);
    assert.equal(partialRecovered?.config.cupPrizesByCup?.["cup-bad"], undefined);

    // Sanitização desliga salaryCapEnabled quando salariesEnabled = false e limpa zeros em copa desativada
    const sanitized = sanitizeStep3FinancesForStorage({
      salariesEnabled: false,
      salaryCapEnabled: true,
      cupPrizesEnabled: false,
      cupPrizesByCup: {
        "cup-1": {
          enabled: true,
          championAmount: 5_000_000,
          runnerUpAmount: 0,
          semifinalistAmount: 0,
        },
      },
    });
    assert.equal(sanitized.config.salaryCapEnabled, false);
    assert.equal(sanitized.config.cupPrizesByCup?.["cup-1"]?.runnerUpAmount, null);
    assert.equal(
      sanitized.config.cupPrizesByCup?.["cup-1"]?.semifinalistAmount,
      null,
    );
  });

  it("T05-06 / MAT-PRZ-01 / TRN-EVO-01 / MKT-TRF-02: step4MarketStorageSchema migra legados, aplica bounds estritos, recupera campos parciais e sincroniza loansEnabled", () => {
    // 1. Migração de legados + descarte de campos removidos
    const migrated = parseStep4MarketStorage({
      config: {
        resultDetailLevel: "score_goals_assists",
        approvalMode: "auto_immediate",
        conflictResolver: "admin_or_moderator",
        trainingProgressBy: "calendar_week",
        trainingClubSlotLimit: null,
        directProposalApprovalMode: "admin_or_moderator_after_accept",
        minTransferPriceOvrPct: 140,
        auctionMinIncrementPct: 15,
        windowAppliesToDirectProposals: false,
        windowAppliesToAuctions: false,
        emergencyWindowEnabled: true,
        releaseClauseEnabled: true,
        releaseClauseMandatory: true,
        // Fora de faixa proposital para testar recuperação resiliente campo-a-campo
        postRoundGraceHours: 72,
        expireExtendHours: 168,
        yellowCardResetRounds: 62,
      },
    });

    assert.ok(migrated?.config);
    assert.equal(migrated.config.resultDetailLevel, "score_and_scorers");
    assert.equal(migrated.config.approvalMode, "auto_timed");
    assert.equal(migrated.config.conflictResolver, "admin_or_commissioner");
    assert.equal(migrated.config.trainingProgressBy, "closed_round");
    assert.equal(migrated.config.trainingClubSlotLimit, 6);
    assert.equal(
      migrated.config.directProposalApprovalMode,
      "admin_after_accept",
    );
    assert.equal(migrated.config.minTransferPriceOvrPercent, 100);
    assert.equal(migrated.config.auctionMinIncrementPercent, 15);
    assert.equal(migrated.config.yellowCardResetRounds, 62);
    // Campos fora do bound estrito (72 > 24, 168 > 72) são descartados individualmente sem perder o restante
    assert.equal(migrated.config.postRoundGraceHours, undefined);
    assert.equal(migrated.config.expireExtendHours, undefined);
    // Campos removidos nunca sobrevivem
    assert.equal("windowAppliesToDirectProposals" in migrated.config, false);
    assert.equal("emergencyWindowEnabled" in migrated.config, false);
    assert.equal("releaseClauseEnabled" in migrated.config, false);

    // 2. Validação direta rejeita bounds fora do contrato
    assert.equal(
      step4MarketStorageSchema.safeParse({
        config: { postRoundGraceHours: 25 },
      }).success,
      false,
    );
    assert.equal(
      step4MarketStorageSchema.safeParse({
        config: { expireExtendHours: 73 },
      }).success,
      false,
    );
    assert.equal(
      step4MarketStorageSchema.safeParse({
        config: { trainingClubSlotLimit: 7 },
      }).success,
      false,
    );
    assert.equal(
      step4MarketStorageSchema.safeParse({
        config: { maxAttributeCap: 84 },
      }).success,
      false,
    );
    assert.equal(
      step4MarketStorageSchema.safeParse({
        config: { maxIncomingPerWindow: 0 },
      }).success,
      false,
    );

    // 3. Aceita campos nulos de DeployTransferWindowDto e normaliza flags acopladas na leitura e escrita
    const withNullWindowFields = parseStep4MarketStorage({
      config: {
        registerMode: "admin",
        requireScoreScreenshot: true,
        autoConfirmMatchingScore: true,
        resultDetailLevel: "score_only",
        playerRatingsMode: "optional",
        windowRegime: "fixed_windows",
        transferWindows: [
          {
            id: "w-nulls",
            name: "Janela Manual",
            openType: "manual",
            openDateTime: null,
            openCompetitionId: null,
            openRound: null,
            closeType: "manual",
            closeDateTime: null,
            closeCompetitionId: null,
            closeRound: null,
          },
        ],
      },
    });
    assert.ok(withNullWindowFields?.config);
    assert.equal(withNullWindowFields.config.requireScoreScreenshot, false);
    assert.equal(withNullWindowFields.config.autoConfirmMatchingScore, false);
    assert.equal(withNullWindowFields.config.playerRatingsMode, "off");
    assert.equal(withNullWindowFields.config.transferWindows?.length, 1);
    assert.equal(withNullWindowFields.config.transferWindows?.[0]?.openDateTime, "");
    assert.equal(
      withNullWindowFields.config.transferWindows?.[0]?.openCompetitionId,
      "none",
    );
    assert.equal(withNullWindowFields.config.transferWindows?.[0]?.openRound, 1);

    // 4. Sanitização limpa transferWindows fora de fixed_windows e mantém round-trip de loansEnabled
    const sanitized = sanitizeStep4MarketForStorage({
      registerMode: "admin",
      approvalMode: "auto_timed",
      autoConfirmMatchingScore: true,
      requireScoreScreenshot: true,
      resultDetailLevel: "score_only",
      playerRatingsMode: "required",
      windowRegime: "always_open",
      transferWindows: [
        {
          id: "w-dirty",
          name: "",
          openType: "date",
          openDateTime: "",
          openCompetitionId: "none",
          openRound: 1,
          closeType: "date",
          closeDateTime: "",
          closeCompetitionId: "none",
          closeRound: 1,
        },
      ],
      directProposalsEnabled: false,
      loansEnabled: false,
    });
    assert.equal(sanitized.config?.autoConfirmMatchingScore, false);
    assert.equal(sanitized.config?.requireScoreScreenshot, false);
    assert.equal(sanitized.config?.playerRatingsMode, "off");
    assert.deepEqual(sanitized.config?.transferWindows, []);
    assert.equal(sanitized.loansEnabled, false);

    assert.equal(writeStep4MarketStorage(sanitized.config!), true);
    assert.equal(readStep4MarketStorage()?.config?.loansEnabled, false);

    // Ativar empréstimos via Passo 03 atualiza raiz + config e reativa directProposalsEnabled se estava false
    assert.equal(writeStep4LoansOverrideStorage(true), true);
    const afterOverride = readStep4MarketStorage();
    assert.equal(afterOverride?.loansEnabled, true);
    assert.equal(afterOverride?.config?.loansEnabled, true);
    assert.equal(afterOverride?.config?.directProposalsEnabled, true);
  });

  it("DRF-CFG-01 / DRF-FIN-01 / T05-06: parseStep5DraftStorage recupera subcampos válidos, alinha opening_auction e write/readStep5DraftStorage faz round-trip limpo", () => {
    const recovered = parseStep5DraftStorage({
      engineVersion: "1.2.0",
      config: {
        draftMode: "opening_auction",
        executionTiming: "pre_deploy", // será forçado para post_deploy
        seed: "AUCTION-2026",
        allowPostDeployReroll: true,
        maxPostDeployRerolls: 0,
        openingBidMode: "ovr_reference_pct",
        fixedOpeningBid: 2_500_000,
        openingBidOvrPercent: 60,
        minBidIncrement: 500_000,
        auctionLotTimerSeconds: 60,
        auctionAntiSnipingWindowSec: 15,
        auctionAntiSnipingExtensionSec: 20,
        // Campo fora de faixa não derruba o restante
        pickTimerSeconds: 99999,
      },
      isDrawLocked: false,
      lockedFingerprint: "fp-123",
      hasExecutedDraw: true,
    });

    assert.ok(recovered?.config);
    assert.equal(recovered.config.draftMode, "opening_auction");
    assert.equal(recovered.config.executionTiming, "post_deploy");
    assert.equal(recovered.config.openingBidMode, "ovr_reference_pct");
    assert.equal(recovered.config.openingBidByOvrReference, true);
    assert.equal(recovered.config.auctionLotTimerSeconds, 60);
    assert.equal(recovered.config.minBidIncrement, 500_000);
    assert.equal(recovered.config.pickTimerSeconds, undefined);
    assert.equal(recovered.lockedFingerprint, "fp-123");

    // Rejeita bounds fora do contrato no schema estrito
    assert.equal(
      step5DraftStorageSchema.safeParse({
        config: { auctionLotTimerSeconds: 10 },
      }).success,
      false,
    );
    assert.equal(
      step5DraftStorageSchema.safeParse({
        config: { minBidIncrement: 0 },
      }).success,
      false,
    );
    assert.equal(
      step5DraftStorageSchema.safeParse({
        config: { fixedOpeningBid: 0 },
      }).success,
      false,
    );

    const step5Input = {
      engineVersion: "1.2.0",
      config: {
        draftMode: "opening_auction" as const,
        executionTiming: "post_deploy" as const,
        seed: "AUCTION-ROUNDTRIP",
        allowPostDeployReroll: false,
        maxPostDeployRerolls: 1,
        balanceOvrEnabled: true,
        maxOvrSpreadTenths: 15,
        clubOrderMode: "random_seed" as const,
        divisionPriority: "lower_first" as const,
        manualClubOrder: ["c1", "c2", "c1"],
        surplusPolicy: "free_agents" as const,
        pickTimerSeconds: 90,
        timeoutPolicy: "auto_pick_best_fit" as const,
        openingBidMode: "fixed" as const,
        openingBidByOvrReference: false,
        fixedOpeningBid: 1_500_000,
        openingBidOvrPercent: 50,
        minBidIncrement: 250_000,
        auctionLotTimerSeconds: 45,
        auctionAntiSnipingWindowSec: 10,
        auctionAntiSnipingExtensionSec: 15,
      },
      isDrawLocked: false,
      lockedFingerprint: "fp-rt",
      hasExecutedDraw: true,
      rosterSnapshot: null,
    };
    const sanitized = sanitizeStep5DraftForStorage(step5Input);
    assert.deepEqual(sanitized.config?.manualClubOrder, ["c1", "c2"]);
    assert.equal(writeStep5DraftStorage(step5Input), true);

    const roundTrip = readStep5DraftStorage();
    assert.equal(roundTrip?.config?.draftMode, "opening_auction");
    assert.equal(roundTrip?.config?.fixedOpeningBid, 1_500_000);
    assert.equal(roundTrip?.config?.openingBidMode, "fixed");
    assert.equal(roundTrip?.lockedFingerprint, "fp-rt");
  });

  it("FED-CAD-01 / A11-01 / T05-06: parseStep6ReviewStorage migra draft_only para open_registrations, preserva connectionType e drawMode e faz round-trip", () => {
    const recovered = parseStep6ReviewStorage({
      federationName: "Liga Retro Sul",
      slug: "liga-retro-sul",
      seasonName: "Temporada 1",
      patchLabel: "PES 6 Vanilla",
      description: "Descrição válida",
      connectionType: "Radmin VPN",
      visibility: "request",
      launchMode: "draft_only",
      clubAssignment: {
        mode: "club_draw",
        drawMode: "division_pots",
        allowPreferenceList: false,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: false,
      },
      // Campo desconhecido legado (ex.: deployedFederation) ignorado sem quebrar o restante
      deployedFederation: { federationId: "legacy-ignored" },
    });

    assert.ok(recovered);
    assert.equal(recovered.federationName, "Liga Retro Sul");
    assert.equal(recovered.connectionType, "Radmin VPN");
    assert.equal(recovered.launchMode, "open_registrations");
    assert.equal(recovered.clubAssignment?.drawMode, "division_pots");

    const step6Input = {
      federationName: "Liga Retro Sul",
      slug: "liga-retro-sul",
      slugTouched: false,
      seasonName: "Temporada 1",
      patchLabel: "PES 6 Vanilla",
      description: "Descrição válida",
      connectionType: "Hamachi",
      visibility: "public" as const,
      launchMode: "open_registrations" as const,
      clubAssignment: {
        mode: "club_draw" as const,
        drawMode: "top_down_divisions" as const,
        allowPreferenceList: false,
        hidePreDrawnRoster: false,
        respectDivisionsOnDraw: false,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: false,
      },
    };
    const sanitized = sanitizeStep6ReviewForStorage(step6Input);
    assert.equal(sanitized.connectionType, "Hamachi");
    assert.equal(writeStep6ReviewStorage(step6Input), true);

    const roundTrip = readStep6ReviewStorage();
    assert.equal(roundTrip?.slug, "liga-retro-sul");
    assert.equal(roundTrip?.connectionType, "Hamachi");
    assert.equal(roundTrip?.clubAssignment?.drawMode, "top_down_divisions");
    assert.equal(
      step6ReviewStorageSchema.safeParse({
        launchMode: "draft_only",
      }).success,
      true,
    );
  });
});
