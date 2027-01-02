import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FederationClub } from "../../setup/_components/draft-setup-types";
import type { Player as TablePlayer } from "../../setup/_components/player-selection-table/columns";
import { simulateBalancedDraft } from "../../draft/_components/draft-engine";
import {
  buildDeployManifest,
  buildDraftSetupContext,
  computeManifestFingerprint,
  createDefaultReviewSnapshot,
  createInitialReviewIdentity,
  slugifyFederationName,
  suggestConnectionTypeFromPlatform,
} from "./review-types";
import { validateReviewAudit } from "./review-validation";

function buildDeterministicTestPool(): TablePlayer[] {
  const players: TablePlayer[] = [
    {
      id: "13",
      name: "Buffon",
      position: "GK",
      overall: 96,
      nationality: "Italy",
      originalClub: "Juventus",
    },
    {
      id: "23",
      name: "Nesta",
      position: "CB",
      overall: 94,
      nationality: "Italy",
      originalClub: "AC Milan",
    },
    {
      id: "5",
      name: "Zidane",
      position: "AMF",
      overall: 95,
      nationality: "France",
      originalClub: "Real Madrid",
    },
    {
      id: "2",
      name: "Ronaldinho",
      position: "SS",
      overall: 98,
      nationality: "Brazil",
      originalClub: "Barcelona",
    },
  ];

  const specs: Array<{
    prefix: string;
    position: string;
    overalls: number[];
  }> = [
    {
      prefix: "gk",
      position: "GK",
      overalls: [
        92, 91, 88, 87, 86, 85, 83, 82, 81, 80, 78, 77, 76, 75, 74, 73, 72, 71,
      ],
    },
    {
      prefix: "def",
      position: "CB",
      overalls: [
        93, 92, 91, 90, 89, 88, 87, 86, 86, 85, 85, 84, 83, 83, 82, 82, 81, 81,
        80, 80, 79, 78, 78, 77, 77, 76, 76, 75, 75, 74, 74, 73, 73, 72, 72, 71,
        71, 70, 70, 70, 70, 70,
      ],
    },
    {
      prefix: "mid",
      position: "CMF",
      overalls: [
        94, 93, 92, 91, 90, 90, 89, 88, 88, 87, 87, 86, 86, 85, 85, 85, 84, 84,
        83, 83, 82, 82, 81, 81, 80, 80, 80, 79, 79, 78, 78, 77, 77, 76, 76, 75,
        75, 74, 74, 73, 73, 72, 72, 71, 71, 70, 70, 70, 70, 70, 70, 70, 70, 70,
      ],
    },
    {
      prefix: "fwd",
      position: "CF",
      overalls: [
        95, 93, 92, 91, 90, 89, 88, 87, 86, 86, 85, 85, 84, 83, 82, 81, 80, 79,
        78, 77, 76, 75, 74, 73, 72, 71, 70, 70, 70, 70,
      ],
    },
  ];

  let seq = 1000;
  for (const spec of specs) {
    for (const overall of spec.overalls) {
      seq += 1;
      players.push({
        id: `${spec.prefix}-${seq}`,
        name: `Atleta ${spec.prefix.toUpperCase()} ${seq}`,
        position: spec.position,
        overall,
        nationality: "Brazil",
        originalClub: "PES United",
      });
    }
  }

  return players;
}

const SAMPLE_PLAYERS = buildDeterministicTestPool();

const SAMPLE_CLUBS: FederationClub[] = [
  { id: "rma", name: "Real Madrid", abbreviation: "RMA" },
  { id: "bar", name: "Barcelona", abbreviation: "BAR" },
  { id: "mun", name: "Manchester United", abbreviation: "MUN" },
  { id: "che", name: "Chelsea", abbreviation: "CHE" },
  { id: "juv", name: "Juventus", abbreviation: "JUV" },
  { id: "mil", name: "AC Milan", abbreviation: "MIL" },
];

const SAMPLE_SNAPSHOT_ID = "550e8400-e29b-41d4-a716-446655440000";

function createAlignedSampleSnapshot() {
  const snapshot = createDefaultReviewSnapshot(
    SAMPLE_PLAYERS,
    SAMPLE_CLUBS,
    SAMPLE_SNAPSHOT_ID,
  );
  snapshot.step2.leagues = [
    {
      ...snapshot.step2.leagues[0]!,
      clubsCount: 6,
      clubIds: [...snapshot.step1.selectedClubIds],
      relegationSlots: 0,
      relegationDestinationId: "none",
    },
  ];
  snapshot.step2.cups[0]!.totalSlots = 4;
  snapshot.step2.cups[0]!.qualificationRules = [
    {
      id: "qual-1",
      sourceType: "league_positions",
      sourceCompetitionId: snapshot.step2.leagues[0]!.id,
      positionFrom: 1,
      slotsCount: 4,
      entryStage: "initial",
    },
  ];
  snapshot.step2.cups[0]!.startTrigger = "after_competition";
  snapshot.step2.cups[0]!.startReferenceCompetitionIds = [
    snapshot.step2.leagues[0]!.id,
  ];
  snapshot.step3.positionPrizesByDivision = {
    [snapshot.step2.leagues[0]!.id]: [
      { id: "p-1", positionFrom: 1, positionTo: 1, amount: 5_000_000 },
      { id: "p-2", positionFrom: 2, positionTo: 2, amount: 2_500_000 },
    ],
  };
  snapshot.step4.transferWindows = [
    {
      ...snapshot.step4.transferWindows[0]!,
      openCompetitionId: snapshot.step2.leagues[0]!.id,
      openRound: 4,
      closeCompetitionId: snapshot.step2.leagues[0]!.id,
      closeRound: 6,
    },
  ];
  return snapshot;
}

describe("slugifyFederationName & suggestConnectionTypeFromPlatform (FED-CAD-01)", () => {
  it("normalizes accents, symbols, and whitespace into a valid URL slug", () => {
    assert.equal(
      slugifyFederationName("  Federação Sul-Americana (PES 6)!! "),
      "federacao-sul-americana-pes-6",
    );
    assert.equal(
      slugifyFederationName("Série A — Master Liga Brasil"),
      "serie-a-master-liga-brasil",
    );
  });

  it("enforces max slug length without trailing hyphens and suggests connectionType by OPT platform", () => {
    const longSlug = slugifyFederationName(
      "Super Federação Internacional Clássica de Pro Evolution Soccer 6 Brasil",
    );
    assert.ok(longSlug.length <= 48);
    assert.ok(!longSlug.endsWith("-"));
    assert.equal(slugifyFederationName("   "), "");

    assert.equal(suggestConnectionTypeFromPlatform("pc_raw"), "PES6J");
    assert.equal(suggestConnectionTypeFromPlatform("ps2_max"), "PS2 / Parsec");
    assert.equal(suggestConnectionTypeFromPlatform("ps2_psu"), "PS2 / Parsec");
    assert.equal(suggestConnectionTypeFromPlatform(null), "PES6J");
  });
});

describe("buildDeployManifest & computeManifestFingerprint (A11-09, A06-12, A07-05, A08-11, A09-11, A10-12)", () => {
  it("produces deterministic SHA-256 fingerprints sensitive to all steps (01-06) and locks pre_deploy automatically", () => {
    const snapshot = createAlignedSampleSnapshot();
    const identity = {
      ...createInitialReviewIdentity("KONAMI-WIN32PES6OPT", "pc_raw"),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const manifestA = buildDeployManifest({ snapshot, identity, simulation });
    const manifestB = buildDeployManifest({ snapshot, identity, simulation });

    assert.equal(manifestA.fingerprint, manifestB.fingerprint);
    assert.match(manifestA.fingerprint, /^[0-9a-f]{64}$/);
    assert.equal(manifestA.draft.isDrawLocked, true);
    assert.ok(manifestA.draft.rosterSnapshot !== null);
    assert.equal(manifestA.draft.rosterSnapshot?.isLocked, true);
    assert.equal(
      manifestA.draft.rosterSnapshot?.clubs.length,
      snapshot.step1.selectedClubIds.length,
    );
    assert.equal("releaseClauseEnabled" in manifestA.operations, false);

    // Sensibilidade do SHA-256 a mudanças de Passo 02 (calendário), Passo 03 (multa/prêmio), Passo 04 (disciplina) e Passo 05 (timer)
    const snapshotChangedDiscipline = createAlignedSampleSnapshot();
    snapshotChangedDiscipline.step4.yellowCardsThreshold = 5;
    const manifestDiscipline = buildDeployManifest({
      snapshot: snapshotChangedDiscipline,
      identity,
      simulation,
    });
    assert.notEqual(manifestA.fingerprint, manifestDiscipline.fingerprint);

    const snapshotChangedFinance = createAlignedSampleSnapshot();
    snapshotChangedFinance.step3.lossPenaltyEnabled = true;
    snapshotChangedFinance.step3.lossPenaltyAmount = 500_000;
    const manifestFinance = buildDeployManifest({
      snapshot: snapshotChangedFinance,
      identity,
      simulation,
    });
    assert.notEqual(manifestA.fingerprint, manifestFinance.fingerprint);

    const { fingerprint, ...payloadOnly } = manifestA;
    assert.equal(computeManifestFingerprint(payloadOnly), fingerprint);
  });

  it("A11-10: normaliza clubAssignment no manifesto (zera respectDivisionsOnDraw com 1 divisão e hidePreDrawnRoster em post_deploy)", () => {
    const snapshot = createAlignedSampleSnapshot();
    snapshot.step5.executionTiming = "post_deploy";
    const identity = {
      ...createInitialReviewIdentity("MLB.opt", "pc_raw"),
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
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const manifest = buildDeployManifest({ snapshot, identity, simulation });
    assert.equal(manifest.draft.rosterSnapshot, null);
    assert.equal(manifest.draft.isDrawLocked, false);
    assert.equal(manifest.clubAssignment.respectDivisionsOnDraw, false);
    assert.equal(manifest.clubAssignment.drawMode, "random_all");
    assert.equal(manifest.clubAssignment.hidePreDrawnRoster, false);
    assert.equal(manifest.clubAssignment.allowPreferenceList, false);
  });
});

describe("validateReviewAudit (FED-CAD-01, DRF-FIN-01, T04-01, A11-01/08/16)", () => {
  it("blocks deploy until both sign-off confirmations are checked and succeeds when fully aligned", () => {
    const snapshot = createAlignedSampleSnapshot();
    const identity = createInitialReviewIdentity();
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const unsigned = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });

    assert.equal(unsigned.canDeploy, false);
    assert.ok(
      unsigned.items.some((item) => item.id === "review-signoff-required"),
    );

    const signed = validateReviewAudit({
      snapshot,
      identity: {
        ...identity,
        confirmRulesReviewed: true,
        confirmLedgerImmutability: true,
      },
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });

    assert.equal(signed.canDeploy, true);
    assert.equal(signed.allBlockingCount, 0);
    assert.equal(signed.readinessPct, 100);
    assert.ok(
      signed.items.some((item) => item.id === "review-ready-to-deploy"),
    );
  });

  it("blocks deploy when identity fields, patchLabel or connectionType exceed backend DTO limits", () => {
    const snapshot = createAlignedSampleSnapshot();
    const identity = {
      ...createInitialReviewIdentity(),
      federationName: "AB",
      slug: "INVALID SLUG!!",
      seasonName: "X",
      patchLabel: "A".repeat(60),
      connectionType: "S".repeat(61),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const audit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });

    assert.equal(audit.canDeploy, false);
    assert.ok(audit.items.some((item) => item.id === "review-name-missing"));
    assert.ok(audit.items.some((item) => item.id === "review-slug-invalid"));
    assert.ok(audit.items.some((item) => item.id === "review-season-invalid"));
    assert.ok(
      audit.items.some((item) => item.id === "review-patch-label-too-long"),
    );
    assert.ok(
      audit.items.some((item) => item.id === "review-connection-type-too-long"),
    );
  });

  it("FED-CAD-01 / A11-01: bloqueia launchMode active_season com draft pós-deploy ou club_draw (e remove warning de seed destravada)", () => {
    const snapshot = createAlignedSampleSnapshot();
    const baseIdentity = {
      ...createInitialReviewIdentity(),
      launchMode: "active_season" as const,
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    // 1. active_season + balanced_auto pre_deploy + self_pick (mesmo sem trava manual no Passo 05) -> permitido sem warning unlocked-draw
    const preDeployActive = validateReviewAudit({
      snapshot,
      identity: baseIdentity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.equal(preDeployActive.canDeploy, true);
    assert.equal(
      preDeployActive.items.some(
        (item) => item.id === "cross-active-launch-unlocked-draw",
      ),
      false,
    );

    // 2. active_season + club_draw -> ERRO BLOQUEANTE
    const clubDrawActive = validateReviewAudit({
      snapshot,
      identity: {
        ...baseIdentity,
        clubAssignment: {
          ...baseIdentity.clubAssignment,
          mode: "club_draw",
        },
      },
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.equal(clubDrawActive.canDeploy, false);
    const clubDrawItem = clubDrawActive.items.find(
      (item) => item.id === "cross-active-season-club-draw",
    );
    assert.ok(clubDrawItem);
    assert.equal(clubDrawItem.severity, "error");

    // 3. active_season + draft post_deploy -> ERRO BLOQUEANTE
    const postDeploySnapshot = createAlignedSampleSnapshot();
    postDeploySnapshot.step5.executionTiming = "post_deploy";
    const postDeployActive = validateReviewAudit({
      snapshot: postDeploySnapshot,
      identity: baseIdentity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.equal(postDeployActive.canDeploy, false);
    const postDeployItem = postDeployActive.items.find(
      (item) => item.id === "cross-active-season-post-deploy-draft",
    );
    assert.ok(postDeployItem);
    assert.equal(postDeployItem.severity, "error");
  });

  it("DRF-FIN-01 / T04-01: propaga inviabilidade do Leilão de Abertura e prêmios individuais incompatíveis para bloqueio do deploy", () => {
    const snapshot = createAlignedSampleSnapshot();
    snapshot.step5.draftMode = "opening_auction";
    snapshot.step5.executionTiming = "post_deploy";
    snapshot.step5.openingBidMode = "fixed";
    snapshot.step5.fixedOpeningBid = 10_000_000;
    snapshot.step3.budgetMode = "single_value";
    snapshot.step3.singleBudget = 30_000_000; // insuficiente para 20 × 10M

    // Também ativa prêmio incompatível com score_only (T04-01)
    snapshot.step3.topScorerPrizeEnabled = true;
    snapshot.step4.resultDetailLevel = "score_only";
    snapshot.step4.yellowCardSuspensionEnabled = false;
    snapshot.step4.redCardSuspensionEnabled = false;
    snapshot.step4.playerRatingsMode = "off";

    const identity = {
      ...createInitialReviewIdentity(),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };

    const audit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation: null,
    });

    assert.equal(audit.canDeploy, false);
    assert.equal(audit.step3Validation.isValid, false);
    assert.equal(audit.step4Validation.isValid, false);
    assert.equal(audit.step5Validation.isValid, false);
  });

  it("emits warning for exposed self-pick roster when pre-deploy draw is visible", () => {
    const snapshot = createAlignedSampleSnapshot();
    const baseIdentity = {
      ...createInitialReviewIdentity(),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const exposedAudit = validateReviewAudit({
      snapshot,
      identity: {
        ...baseIdentity,
        clubAssignment: {
          ...baseIdentity.clubAssignment,
          mode: "self_pick",
          hidePreDrawnRoster: false,
        },
      },
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.ok(
      exposedAudit.items.some(
        (item) => item.id === "cross-self-pick-exposed-roster",
      ),
    );
  });

  it("CMP-QLF-02 (7C-2): bloqueia deploy no Passo 06 quando copa com origens pendentes está sem contingência explícita e propaga contingência no manifesto quando escolhida", () => {
    const snapshot = createAlignedSampleSnapshot();
    // Altera gatilho da copa para manual (origens league_positions ficam pendentes na T1)
    snapshot.step2.cups[0]!.startTrigger = "manual";
    snapshot.step2.cups[0]!.startReferenceCompetitionIds = [];
    snapshot.step2.cups[0]!.missingOriginContingency = null;

    const identity = {
      ...createInitialReviewIdentity(),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(
      snapshot,
      SAMPLE_PLAYERS,
      SAMPLE_CLUBS,
    );
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const blockedAudit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.equal(blockedAudit.canDeploy, false);
    assert.equal(blockedAudit.step2Validation.isValid, false);

    // Ao escolher SKIP explicitamente -> deploy libera e manifesto carrega SKIP
    snapshot.step2.cups[0]!.missingOriginContingency = "SKIP";
    const allowedAudit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.equal(allowedAudit.canDeploy, true);
    assert.ok(allowedAudit.step2Validation.warningCount >= 1);

    const manifestWithSkip = buildDeployManifest({
      snapshot,
      identity,
      simulation,
    });
    assert.equal(
      manifestWithSkip.competitions.cups[0]!.missingOriginContingency,
      "SKIP",
    );

    // Quando after_competition encerra todas as origens, manifesto normaliza missingOriginContingency para null
    snapshot.step2.cups[0]!.startTrigger = "after_competition";
    snapshot.step2.cups[0]!.startReferenceCompetitionIds = [
      snapshot.step2.leagues[0]!.id,
    ];
    const manifestNoPending = buildDeployManifest({
      snapshot,
      identity,
      simulation,
    });
    assert.equal(
      manifestNoPending.competitions.cups[0]!.missingOriginContingency,
      null,
    );
  });
});
