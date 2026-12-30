import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getEffectiveFederationStatus,
  getFederationInitials,
  getFederationOccupancy,
  getFederationSpecs,
  getSafeImageUrl,
} from "./federation-types";

describe("getFederationOccupancy", () => {
  it("calculates percentage and remaining slots for normal occupancy", () => {
    const result = getFederationOccupancy({ current: 50, max: 100 });
    assert.deepEqual(result, {
      current: 50,
      max: 100,
      remaining: 50,
      percentage: 50,
      isFull: false,
      isAlmostFull: false,
    });
  });

  it("flags almost full when occupancy reaches 85% or more without being full", () => {
    const result = getFederationOccupancy({ current: 60, max: 64 });
    assert.equal(result.percentage, 94);
    assert.equal(result.remaining, 4);
    assert.equal(result.isFull, false);
    assert.equal(result.isAlmostFull, true);
  });

  it("flags full when current reaches or exceeds max and clamps percentage at 100", () => {
    const exact = getFederationOccupancy({ current: 16, max: 16 });
    assert.equal(exact.isFull, true);
    assert.equal(exact.isAlmostFull, false);
    assert.equal(exact.remaining, 0);
    assert.equal(exact.percentage, 100);

    const overflow = getFederationOccupancy({ current: 20, max: 16 });
    assert.equal(overflow.isFull, true);
    assert.equal(overflow.remaining, 0);
    assert.equal(overflow.percentage, 100);
  });

  it("handles zero, negative, NaN, and Infinity values safely", () => {
    assert.deepEqual(getFederationOccupancy({ current: -5, max: 0 }), {
      current: 0,
      max: 0,
      remaining: 0,
      percentage: 0,
      isFull: false,
      isAlmostFull: false,
    });

    assert.deepEqual(
      getFederationOccupancy({
        current: Number.NaN,
        max: Number.POSITIVE_INFINITY,
      }),
      {
        current: 0,
        max: 0,
        remaining: 0,
        percentage: 0,
        isFull: false,
        isAlmostFull: false,
      },
    );
  });
});

describe("getEffectiveFederationStatus", () => {
  it("returns open and request when slots remain", () => {
    assert.equal(
      getEffectiveFederationStatus({
        status: "open",
        participants: { current: 10, max: 20 },
      }),
      "open",
    );
    assert.equal(
      getEffectiveFederationStatus({
        status: "request",
        participants: { current: 10, max: 20 },
      }),
      "request",
    );
  });

  it("promotes open or request to full when capacity is reached", () => {
    assert.equal(
      getEffectiveFederationStatus({
        status: "open",
        participants: { current: 16, max: 16 },
      }),
      "full",
    );
    assert.equal(
      getEffectiveFederationStatus({
        status: "request",
        participants: { current: 32, max: 32 },
      }),
      "full",
    );
  });

  it("preserves closed regardless of remaining slots", () => {
    assert.equal(
      getEffectiveFederationStatus({
        status: "closed",
        participants: { current: 8, max: 32 },
      }),
      "closed",
    );
  });
});

describe("getFederationInitials", () => {
  it("prefers acronym inside parentheses when present", () => {
    assert.equal(getFederationInitials("Master Liga Brasil (MLB)"), "MLB");
    assert.equal(
      getFederationInitials("Federação Sul-Americana (FSAP)"),
      "FSAP",
    );
  });

  it("extracts initials from significant words ignoring short prepositions", () => {
    assert.equal(getFederationInitials("Liga da Madrugada"), "LM");
    assert.equal(getFederationInitials("Copa Elitária X1"), "CEX");
    assert.equal(getFederationInitials("Draft Liga de Ferro"), "DLF");
  });

  it("handles single words and empty strings gracefully", () => {
    assert.equal(getFederationInitials("Legacy"), "LEG");
    assert.equal(getFederationInitials("   "), "FD");
  });
});

describe("getSafeImageUrl", () => {
  it("returns trimmed https, root-relative, and local http dev paths while rejecting external http", () => {
    assert.equal(
      getSafeImageUrl("  https://example.com/banner.jpg  "),
      "https://example.com/banner.jpg",
    );
    assert.equal(
      getSafeImageUrl("/images/federation-banner.png"),
      "/images/federation-banner.png",
    );
    assert.equal(
      getSafeImageUrl("http://localhost:9000/legacy/logo.png"),
      "http://localhost:9000/legacy/logo.png",
    );
    assert.equal(
      getSafeImageUrl("http://127.0.0.1:9000/legacy/logo.png"),
      "http://127.0.0.1:9000/legacy/logo.png",
    );
  });

  it("rejects protocol-relative, unsafe protocols, quotes, parentheses, or empty values", () => {
    assert.equal(getSafeImageUrl(undefined), null);
    assert.equal(getSafeImageUrl(""), null);
    assert.equal(getSafeImageUrl("//evil.example/banner.jpg"), null);
    assert.equal(getSafeImageUrl("javascript:alert(1)"), null);
    assert.equal(getSafeImageUrl("http://example.com/banner.jpg"), null);
    assert.equal(getSafeImageUrl("https://example.com/a'b.jpg"), null);
    assert.equal(getSafeImageUrl("https://example.com/a)b.jpg"), null);
  });
});

describe("getFederationSpecs", () => {
  it("builds ordered specs from populated fields and omits blank entries", () => {
    const specs = getFederationSpecs({
      patch: "  MLB Patch  ",
      format: "Master Liga",
      established: "2018",
      details: {
        connectionType: "PES6J Server",
        economyModel: "Ledger + Leilão",
        scheduleCadence: "   ",
      },
    });

    assert.deepEqual(specs, [
      { kind: "patch", label: "Patch / Base", value: "MLB Patch" },
      { kind: "format", label: "Formato", value: "Master Liga" },
      { kind: "connection", label: "Conexão", value: "PES6J Server" },
      { kind: "economy", label: "Economia", value: "Ledger + Leilão" },
      { kind: "established", label: "Fundação", value: "Desde 2018" },
    ]);
  });

  it("includes club assignment mode spec when configured", () => {
    const specs = getFederationSpecs({
      established: "2024",
      clubAssignment: {
        mode: "club_draw",
        allowPreferenceList: true,
        hidePreDrawnRoster: true,
        respectDivisionsOnDraw: true,
        allowWaitlistWhenFull: true,
        allowSpectatorOrAdminWithoutClub: true,
      },
    });

    assert.deepEqual(specs, [
      { kind: "assignment", label: "Vínculo de Clube", value: "Sorteio de Clubes" },
      { kind: "established", label: "Fundação", value: "Desde 2024" },
    ]);
  });

  it("returns minimal specs safely when details are omitted", () => {
    const specs = getFederationSpecs({
      established: "2024",
    });

    assert.deepEqual(specs, [
      { kind: "established", label: "Fundação", value: "Desde 2024" },
    ]);
  });
});
