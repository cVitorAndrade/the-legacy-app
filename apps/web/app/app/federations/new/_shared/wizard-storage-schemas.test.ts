import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { installTestDom } from "../../../../../scripts/test-dom";
import { WIZARD_STORAGE_KEYS } from "./wizard-steps";
import {
  WIZARD_STEP_STATUS_EVENT,
  WIZARD_STORAGE_SCHEMA_VERSION,
  parseStep1SetupStorage,
  publishWizardStepStatus,
  readStep1SetupStorage,
  readWizardStepStatuses,
  sanitizeStep1SetupForStorage,
  step1SetupStorageSchema,
  step2CompetitionsStorageSchema,
  step3FinancesStorageSchema,
  step4MarketStorageSchema,
  step5DraftStorageSchema,
  step6ReviewStorageSchema,
  writeStep1SetupStorage,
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
});
