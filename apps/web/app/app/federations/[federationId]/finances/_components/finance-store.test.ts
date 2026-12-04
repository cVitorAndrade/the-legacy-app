import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCatalogOnboardingScenarioById } from "../../onboarding/_components/onboarding-mock-data";
import {
  buildFederationFinancePolicy,
  buildInitialClubFinanceState,
  reverseLedgerEntry,
  type FinanceActor,
} from "./finance-engine";
import {
  buildFinanceStorageKey,
  FEDERATION_FINANCES_STORAGE_PREFIX,
  loadLiveClubFinanceSnapshot,
  loadPersistedClubFinanceState,
  parsePersistedClubFinanceState,
  savePersistedClubFinanceState,
} from "./finance-store";

const NOW_ISO = "2026-12-04T19:00:00.000Z";

describe("finance-store", () => {
  const scenario = getCatalogOnboardingScenarioById("5")!;
  const club =
    scenario.clubs.find((c) => c.id === scenario.initialMemberClubId) ??
    scenario.clubs[0]!;
  const policy = buildFederationFinancePolicy({ scenario, club });
  const validState = buildInitialClubFinanceState({
    federationId: scenario.federationId,
    club,
    policy,
    allClubs: scenario.clubs,
  });

  const adminActor: FinanceActor = {
    federationId: scenario.federationId,
    clubId: club.id,
    displayName: "Comissário Teste",
    role: "owner",
  };
  const reversibleTarget = validState.entries.find(
    (e) => e.category === "auction_win",
  )!;
  const revRes = reverseLedgerEntry({
    state: validState,
    actor: adminActor,
    policy,
    isEconomyFrozen: false,
    targetEntryId: reversibleTarget.id,
    reason: "Estorno auditado válido",
    idempotencyKey: "store-valid-reversal-001",
    nowIso: NOW_ISO,
  });
  assert.equal(revRes.ok, true);
  if (!revRes.ok) {
    throw new Error("Expected valid reversal fixture");
  }
  const validStateWithReversal = revRes.state;

  it("accepts intact ledger state (including valid reversals), encodes storage keys, and degrades safely without window", () => {
    const parsed = parsePersistedClubFinanceState(
      structuredClone(validStateWithReversal),
      scenario.federationId,
      club.id,
    );
    assert.ok(parsed);
    assert.equal(parsed.federationId, scenario.federationId);
    assert.equal(parsed.clubId, club.id);
    assert.equal(parsed.entries.length, validStateWithReversal.entries.length);

    const key = buildFinanceStorageKey("fed/5", "club:juv");
    assert.equal(key.startsWith(FEDERATION_FINANCES_STORAGE_PREFIX), true);
    assert.equal(key.includes("fed%2F5:club%3Ajuv"), true);

    assert.equal(
      loadPersistedClubFinanceState(scenario.federationId, club.id),
      null,
    );
    assert.equal(
      loadLiveClubFinanceSnapshot(scenario.federationId, club.id),
      null,
    );
    assert.equal(
      savePersistedClubFinanceState(scenario.federationId, club.id, validState),
      false,
    );
  });

  it("rejects mismatched federationId/clubId and cross-tenant entries inside the ledger", () => {
    assert.equal(
      parsePersistedClubFinanceState(
        structuredClone(validState),
        "999",
        club.id,
      ),
      null,
    );
    assert.equal(
      parsePersistedClubFinanceState(
        structuredClone(validState),
        scenario.federationId,
        "other-club",
      ),
      null,
    );

    const leakedEntry = structuredClone(validState);
    leakedEntry.entries[1]!.clubId = "mil";
    assert.equal(
      parsePersistedClubFinanceState(
        leakedEntry,
        scenario.federationId,
        club.id,
      ),
      null,
    );
  });

  it("rejects corrupted ledger invariants: out-of-order sequence, incoherent signedAmount, duplicate id/idempotencyKey, double/orphan/future reversals, and negative escrow (including intermediate)", () => {
    // 1. Sequência fora de ordem
    const badSeq = structuredClone(validState);
    badSeq.entries[1]!.sequence = 99;
    assert.equal(
      parsePersistedClubFinanceState(badSeq, scenario.federationId, club.id),
      null,
    );

    // 2. signedAmount incoerente com direction/amount
    const badSigned = structuredClone(validState);
    badSigned.entries[0]!.signedAmount = -badSigned.entries[0]!.amount;
    assert.equal(
      parsePersistedClubFinanceState(badSigned, scenario.federationId, club.id),
      null,
    );

    // 3. ID duplicado
    const dupId = structuredClone(validState);
    dupId.entries[1]!.id = dupId.entries[0]!.id;
    assert.equal(
      parsePersistedClubFinanceState(dupId, scenario.federationId, club.id),
      null,
    );

    // 4. Chave de idempotência duplicada
    const dupKey = structuredClone(validState);
    dupKey.entries[1]!.idempotencyKey = dupKey.entries[0]!.idempotencyKey;
    assert.equal(
      parsePersistedClubFinanceState(dupKey, scenario.federationId, club.id),
      null,
    );

    // 5. Duplo estorno do mesmo lançamento
    const doubleRev = structuredClone(validStateWithReversal);
    const lastRev = structuredClone(
      doubleRev.entries[doubleRev.entries.length - 1]!,
    );
    lastRev.id = `ldg-5-juv-${String(doubleRev.entries.length + 1).padStart(4, "0")}`;
    lastRev.sequence = doubleRev.entries.length + 1;
    lastRev.idempotencyKey = "store-double-rev-key";
    doubleRev.entries.push(lastRev);
    assert.equal(
      parsePersistedClubFinanceState(doubleRev, scenario.federationId, club.id),
      null,
    );

    // 6. Estorno órfão (reversedEntryId inexistente)
    const orphanRev = structuredClone(validStateWithReversal);
    orphanRev.entries[orphanRev.entries.length - 1]!.reversedEntryId =
      "ldg-inexistente";
    assert.equal(
      parsePersistedClubFinanceState(orphanRev, scenario.federationId, club.id),
      null,
    );

    // 7. Estorno apontando para lançamento futuro
    const futureRev = structuredClone(validState);
    futureRev.entries[1]!.category = "reversal";
    futureRev.entries[1]!.reversedEntryId =
      futureRev.entries[futureRev.entries.length - 1]!.id;
    assert.equal(
      parsePersistedClubFinanceState(futureRev, scenario.federationId, club.id),
      null,
    );

    // 8. Escrow negativo intermediário (mesmo que o total final seja >= 0)
    const intermediateNegEscrow = structuredClone(validState);
    intermediateNegEscrow.entries[1]!.escrowDelta = -1_000_000;
    intermediateNegEscrow.entries[2]!.escrowDelta = 1_000_000;
    assert.equal(
      parsePersistedClubFinanceState(
        intermediateNegEscrow,
        scenario.federationId,
        club.id,
      ),
      null,
    );
  });
});
