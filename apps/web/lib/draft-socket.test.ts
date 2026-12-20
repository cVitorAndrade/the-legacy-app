import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeClockOffsetFromPing,
  resolveDraftSocketEndpoint,
} from "./draft-socket";

describe("draft-socket helpers (AUC-RT-01)", () => {
  it("resolveDraftSocketEndpoint extrai origin limpo e preserva path prefix quando NEXT_PUBLIC_API_URL inclui subcaminho", () => {
    const simple = resolveDraftSocketEndpoint("http://localhost:3333");
    assert.deepEqual(simple, { namespaceUrl: "http://localhost:3333/draft" });

    const withPrefix = resolveDraftSocketEndpoint(
      "https://api.thelegacy.gg/api/v1/",
    );
    assert.deepEqual(withPrefix, {
      namespaceUrl: "https://api.thelegacy.gg/draft",
      path: "/api/v1/socket.io",
    });

    const empty = resolveDraftSocketEndpoint("");
    assert.deepEqual(empty, { namespaceUrl: "http://localhost:3333/draft" });
  });

  it("computeClockOffsetFromPing compensa metade do RTT sem aceitar RTT negativo", () => {
    const offset = computeClockOffsetFromPing({
      sentAtMs: 1_000,
      receivedAtMs: 1_100, // RTT = 100ms -> rttHalf = 50ms
      serverNowMs: 2_000, // servidor estimado = 2_050ms -> offset = 2_050 - 1_100 = +950ms
    });
    assert.equal(offset, 950);

    const clampedRtt = computeClockOffsetFromPing({
      sentAtMs: 2_000,
      receivedAtMs: 1_900,
      serverNowMs: 1_900,
    });
    assert.equal(clampedRtt, 0);
  });
});
