import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ClubFinanceState } from "./finance-engine";
import {
  buildFinanceStorageKey,
  FEDERATION_FINANCES_STORAGE_PREFIX,
  loadLiveClubFinanceSnapshot,
  loadPersistedClubFinanceState,
  parsePersistedClubFinanceState,
  savePersistedClubFinanceState,
} from "./finance-store";

const NOW_ISO = "2026-12-04T19:00:00.000Z";

function makeValidState(): ClubFinanceState {
  return {
    federationId: "fed-5",
    clubId: "juv",
    clubName: "Juventus",
    currencySymbol: "€",
    currentRoundNumber: 1,
    version: 3,
    auditLog: [
      {
        id: "aud-1",
        action: "ledger_initialized",
        actorName: "Sistema",
        summary: "Abertura inicial",
        timestampIso: NOW_ISO,
      },
    ],
    entries: [
      {
        id: "ldg-1",
        federationId: "fed-5",
        clubId: "juv",
        sequence: 1,
        direction: "credit",
        amount: 100_000_000,
        signedAmount: 100_000_000,
        escrowDelta: 0,
        category: "opening_balance",
        description: "Orçamento inicial",
        causeRef: "opening:1",
        counterpartyLabel: "Tesouraria",
        actorName: "Sistema",
        actorRole: "system",
        idempotencyKey: "key-open-1",
        reversedEntryId: null,
        roundNumber: 0,
        createdAtIso: NOW_ISO,
        metadata: {},
      },
      {
        id: "ldg-2",
        federationId: "fed-5",
        clubId: "juv",
        sequence: 2,
        direction: "debit",
        amount: 10_000_000,
        signedAmount: -10_000_000,
        escrowDelta: 0,
        category: "auction_win",
        description: "Arremate de atleta",
        causeRef: "auction:1",
        counterpartyLabel: "Mercado",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "key-auc-1",
        reversedEntryId: null,
        roundNumber: 1,
        createdAtIso: NOW_ISO,
        metadata: {},
      },
      {
        id: "ldg-3",
        federationId: "fed-5",
        clubId: "juv",
        sequence: 3,
        direction: "credit",
        amount: 10_000_000,
        signedAmount: 10_000_000,
        escrowDelta: 0,
        category: "reversal",
        description: "Estorno auditado válido",
        causeRef: "reversal:ldg-2",
        counterpartyLabel: "Tesouraria",
        actorName: "Owner",
        actorRole: "owner",
        idempotencyKey: "store-valid-reversal-001",
        reversedEntryId: "ldg-2",
        roundNumber: 1,
        createdAtIso: NOW_ISO,
        metadata: {},
      },
    ],
  };
}

describe("finance-store", () => {
  const validState = makeValidState();

  it("accepts intact ledger state (including valid reversals), encodes storage keys, and degrades safely without window", () => {
    const parsed = parsePersistedClubFinanceState(
      structuredClone(validState),
      "fed-5",
      "juv",
    );
    assert.ok(parsed);
    assert.equal(parsed.federationId, "fed-5");
    assert.equal(parsed.clubId, "juv");
    assert.equal(parsed.entries.length, 3);

    const key = buildFinanceStorageKey("fed/5", "club:juv");
    assert.equal(key.startsWith(FEDERATION_FINANCES_STORAGE_PREFIX), true);
    assert.equal(key.includes("fed%2F5:club%3Ajuv"), true);

    assert.equal(loadPersistedClubFinanceState("fed-5", "juv"), null);
    assert.equal(loadLiveClubFinanceSnapshot("fed-5", "juv"), null);
    assert.equal(savePersistedClubFinanceState("fed-5", "juv", validState), false);
  });

  it("rejects mismatched federationId/clubId and cross-tenant entries inside the ledger", () => {
    assert.equal(
      parsePersistedClubFinanceState(structuredClone(validState), "999", "juv"),
      null,
    );
    assert.equal(
      parsePersistedClubFinanceState(
        structuredClone(validState),
        "fed-5",
        "other-club",
      ),
      null,
    );

    const leakedEntry = structuredClone(validState);
    leakedEntry.entries[1]!.clubId = "mil";
    assert.equal(
      parsePersistedClubFinanceState(leakedEntry, "fed-5", "juv"),
      null,
    );
  });

  it("rejects corrupted ledger invariants: out-of-order sequence, incoherent signedAmount, duplicate id/idempotencyKey, double/orphan/future reversals, and negative escrow", () => {
    const badSeq = structuredClone(validState);
    badSeq.entries[1]!.sequence = 99;
    assert.equal(parsePersistedClubFinanceState(badSeq, "fed-5", "juv"), null);

    const badSigned = structuredClone(validState);
    badSigned.entries[0]!.signedAmount = -badSigned.entries[0]!.amount;
    assert.equal(
      parsePersistedClubFinanceState(badSigned, "fed-5", "juv"),
      null,
    );

    const dupId = structuredClone(validState);
    dupId.entries[1]!.id = dupId.entries[0]!.id;
    assert.equal(parsePersistedClubFinanceState(dupId, "fed-5", "juv"), null);

    const dupKey = structuredClone(validState);
    dupKey.entries[1]!.idempotencyKey = dupKey.entries[0]!.idempotencyKey;
    assert.equal(parsePersistedClubFinanceState(dupKey, "fed-5", "juv"), null);

    const doubleRev = structuredClone(validState);
    doubleRev.entries.push({
      ...doubleRev.entries[2]!,
      id: "ldg-4",
      sequence: 4,
      idempotencyKey: "store-double-rev-key",
    });
    assert.equal(
      parsePersistedClubFinanceState(doubleRev, "fed-5", "juv"),
      null,
    );

    const orphanRev = structuredClone(validState);
    orphanRev.entries[2]!.reversedEntryId = "ldg-inexistente";
    assert.equal(
      parsePersistedClubFinanceState(orphanRev, "fed-5", "juv"),
      null,
    );

    const intermediateNegEscrow = structuredClone(validState);
    intermediateNegEscrow.entries[1]!.escrowDelta = -1_000_000;
    intermediateNegEscrow.entries[2]!.escrowDelta = 1_000_000;
    assert.equal(
      parsePersistedClubFinanceState(intermediateNegEscrow, "fed-5", "juv"),
      null,
    );
  });
});
