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
  createDeployedReceipt,
  createInitialReviewIdentity,
  slugifyFederationName,
} from "./review-types";
import { validateReviewAudit } from "./review-validation";

function buildDeterministicTestPool(): TablePlayer[] {
  const players: TablePlayer[] = [
    // Pré-alocados padrão do Passo 01 (IDs 2, 5, 13, 23)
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

  // Gera pool balanceado para 6 clubes × 20 atletas + sobra confortável (150+ atletas)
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

function createSampleSnapshot() {
  return createDefaultReviewSnapshot(
    SAMPLE_PLAYERS,
    SAMPLE_CLUBS,
    SAMPLE_SNAPSHOT_ID,
  );
}

describe("slugifyFederationName", () => {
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

  it("enforces max slug length without trailing hyphens", () => {
    const longSlug = slugifyFederationName(
      "Super Federação Internacional Clássica de Pro Evolution Soccer 6 Brasil",
    );
    assert.ok(longSlug.length <= 48);
    assert.ok(!longSlug.endsWith("-"));
    assert.equal(slugifyFederationName("   "), "");
  });
});

describe("buildDeployManifest & computeManifestFingerprint", () => {
  it("produces deterministic fingerprints and includes pre-deploy dry-run snapshot", () => {
    const snapshot = createSampleSnapshot();
    const identity = {
      ...createInitialReviewIdentity("KONAMI-WIN32PES6OPT"),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const manifestA = buildDeployManifest({ snapshot, identity, simulation });
    const manifestB = buildDeployManifest({ snapshot, identity, simulation });

    assert.equal(manifestA.fingerprint, manifestB.fingerprint);
    assert.match(
      manifestA.fingerprint,
      /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/,
    );
    assert.ok(manifestA.draft.rosterSnapshot !== null);
    assert.equal(
      manifestA.draft.rosterSnapshot?.clubs.length,
      snapshot.step1.selectedClubIds.length,
    );

    const changedIdentity = { ...identity, federationName: "Outra Liga PES 6" };
    const manifestC = buildDeployManifest({
      snapshot,
      identity: changedIdentity,
      simulation,
    });
    assert.notEqual(manifestA.fingerprint, manifestC.fingerprint);

    const { fingerprint, ...payloadOnly } = manifestA;
    assert.equal(computeManifestFingerprint(payloadOnly), fingerprint);
  });

  it("omits rosterSnapshot when executionTiming is post_deploy", () => {
    const snapshot = createSampleSnapshot();
    snapshot.step5.executionTiming = "post_deploy";
    const identity = createInitialReviewIdentity();
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const manifest = buildDeployManifest({ snapshot, identity, simulation });
    assert.equal(manifest.draft.rosterSnapshot, null);
  });

  it("marks isDrawLocked as false in manifest and receipt when lockedFingerprint is stale", () => {
    const snapshot = createSampleSnapshot();
    snapshot.step5IsDrawLocked = true;
    snapshot.step5LockedFingerprint = "stale-fingerprint-from-old-setup";

    const identity = createInitialReviewIdentity("MLB.opt");
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const manifest = buildDeployManifest({ snapshot, identity, simulation });
    const receipt = createDeployedReceipt(manifest, "2026-11-27T22:30:00.000Z");

    assert.equal(manifest.draft.isDrawLocked, false);
    assert.equal(manifest.draft.rosterSnapshot?.isLocked, false);
    assert.equal(receipt.isDrawLocked, false);

    // When fingerprint matches simulation, isDrawLocked stays true
    snapshot.step5LockedFingerprint = simulation.snapshotFingerprint;
    const validManifest = buildDeployManifest({
      snapshot,
      identity,
      simulation,
    });
    assert.equal(validManifest.draft.isDrawLocked, true);
    assert.equal(validManifest.draft.rosterSnapshot?.isLocked, true);
  });

  it("generates a deterministic deployed federation receipt from manifest and clock", () => {
    const snapshot = createSampleSnapshot();
    const identity = createInitialReviewIdentity("MLB.opt");
    const manifest = buildDeployManifest({
      snapshot,
      identity,
      simulation: null,
    });
    const receipt = createDeployedReceipt(manifest, "2026-11-27T22:30:00.000Z");

    assert.equal(receipt.federationName, identity.federationName);
    assert.equal(receipt.slug, identity.slug);
    assert.equal(receipt.deployedAtIso, "2026-11-27T22:30:00.000Z");
    assert.equal(receipt.manifestHash, manifest.fingerprint);
    assert.match(receipt.inviteCode, /^LGCY-[0-9A-F]{4}-[0-9A-F]{4}$/);
    assert.ok(receipt.federationId.startsWith(`fed-${identity.slug}-`));
  });
});

describe("validateReviewAudit", () => {
  it("blocks deploy until both sign-off confirmations are checked and divisions match selected clubs", () => {
    const snapshot = createSampleSnapshot();
    // Alinha vagas das divisões e prêmios com os 6 clubes selecionados (1 liga de 6 clubes)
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
    const identity = createInitialReviewIdentity();
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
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

  it("blocks deploy when identity fields or patchLabel exceed backend DTO limits", () => {
    const snapshot = createSampleSnapshot();
    const identity = {
      ...createInitialReviewIdentity(),
      federationName: "AB",
      slug: "INVALID SLUG!!",
      seasonName: "X",
      patchLabel: "A".repeat(60),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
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
  });

  it("surfaces upstream blocking errors from Step 1 and Step 2", () => {
    const snapshot = createSampleSnapshot();
    snapshot.step1.selectedClubIds = ["rma"];
    snapshot.step2.leagues = [];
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
    assert.ok(audit.items.some((item) => item.id === "upstream-step1-errors"));
    assert.ok(audit.items.some((item) => item.id === "upstream-step2-errors"));
    assert.equal(audit.stepStatuses[0]?.status, "error");
    assert.equal(audit.stepStatuses[1]?.status, "error");
  });

  it("blocks deploy on club/division capacity mismatch and emits warning for unlocked active season launch", () => {
    const snapshot = createSampleSnapshot();
    const identity = {
      ...createInitialReviewIdentity(),
      launchMode: "active_season" as const,
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
    const simulation = simulateBalancedDraft(draftSetup, snapshot.step5);

    const audit = validateReviewAudit({
      snapshot,
      identity,
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });

    assert.equal(audit.canDeploy, false);
    const mismatchItem = audit.items.find(
      (item) => item.id === "cross-clubs-vs-divisions",
    );
    assert.ok(mismatchItem);
    assert.equal(mismatchItem.severity, "error");
    assert.ok(
      audit.items.some(
        (item) => item.id === "cross-active-launch-unlocked-draw",
      ),
    );
  });

  it("emits cross-step warnings for exposed self-pick roster and active-season club draw", () => {
    const snapshot = createSampleSnapshot();
    const baseIdentity = {
      ...createInitialReviewIdentity(),
      confirmRulesReviewed: true,
      confirmLedgerImmutability: true,
    };
    const draftSetup = buildDraftSetupContext(snapshot, SAMPLE_PLAYERS, SAMPLE_CLUBS);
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

    const clubDrawActiveAudit = validateReviewAudit({
      snapshot,
      identity: {
        ...baseIdentity,
        launchMode: "active_season",
        clubAssignment: {
          ...baseIdentity.clubAssignment,
          mode: "club_draw",
        },
      },
      allPlayers: SAMPLE_PLAYERS,
      catalogClubs: SAMPLE_CLUBS,
      simulation,
    });
    assert.ok(
      clubDrawActiveAudit.items.some(
        (item) => item.id === "cross-active-season-club-draw",
      ),
    );

    const manifest = buildDeployManifest({
      snapshot,
      identity: {
        ...baseIdentity,
        clubAssignment: {
          ...baseIdentity.clubAssignment,
          mode: "club_draw",
        },
      },
      simulation,
    });
    const receipt = createDeployedReceipt(manifest, "2026-11-28T16:00:00.000Z");
    assert.equal(manifest.clubAssignment.mode, "club_draw");
    assert.equal(receipt.clubAssignmentMode, "club_draw");
  });
});
