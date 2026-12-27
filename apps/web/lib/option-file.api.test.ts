import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { api } from "./api";
import {
  fetchDefaultOptCatalogServer,
  normalizeOptionFileCatalog,
  parseOptFileClient,
} from "./option-file.api";

describe("option-file.api (A03-09, A03-18)", () => {
  it("normaliza originalClubName null para 'Sem Clube' na camada do frontend e preenche growthCurve", () => {
    const normalized = normalizeOptionFileCatalog({
      snapshot: null,
      clubs: [
        {
          id: "0",
          optClubIndex: 0,
          name: "Arsenal",
          abbreviation: "ASN",
          primaryColorHex: "#ff0000",
          secondaryColorHex: "#ffffff",
        },
      ],
      players: [
        {
          id: "1500",
          optPlayerId: 1500,
          name: "Kaká",
          nationality: "Brazil",
          originalClubName: null,
          originalClubIndex: null,
          overall: 91,
          position: "AM",
          playablePositions: ["AM"],
          age: 24,
          growthType: 51,
          attributes8: {
            condition: 7,
            consistency: 8,
            weakFootFrequency: 6,
            weakFootAccuracy: 7,
          },
        },
      ],
    });

    assert.equal(normalized.clubs[0]?.logoUrl, undefined);
    assert.equal(normalized.players[0]?.originalClubName, null);
    assert.equal(normalized.players[0]?.originalClub, "Sem Clube");
    assert.equal(normalized.players[0]?.growthCurve?.curveId, "early_lasting");
  });

  it("A03-09: fetchDefaultOptCatalogServer retorna erro explícito em HTTP 503 ou falha de rede (nunca mascara como vazio)", async () => {
    let receivedSignal: AbortSignal | null | undefined;
    let receivedAuth: string | undefined;

    const result503 = await fetchDefaultOptCatalogServer({
      accessToken: "jwt-token",
      timeoutMs: 2_000,
      fetchImpl: (async (_input, init) => {
        receivedSignal = init?.signal;
        receivedAuth = (init?.headers as Record<string, string>)?.Authorization;
        return new Response(JSON.stringify({ code: "SERVICE_UNAVAILABLE" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch,
    });

    assert.equal(receivedAuth, "Bearer jwt-token");
    assert.ok(receivedSignal instanceof AbortSignal);
    assert.equal(result503.ok, false);
    if (!result503.ok) {
      assert.equal(result503.errorCode, "SERVICE_UNAVAILABLE");
      assert.equal(result503.statusCode, 503);
    }

    const resultNetwork = await fetchDefaultOptCatalogServer({
      fetchImpl: (async () => {
        throw new Error("ECONNREFUSED");
      }) as typeof fetch,
    });
    assert.equal(resultNetwork.ok, false);
    if (!resultNetwork.ok) {
      assert.equal(resultNetwork.errorCode, "NETWORK_ERROR");
    }
  });

  it("A03-09: parseOptFileClient não força Content-Type manual em FormData e propaga AbortSignal", async () => {
    const controller = new AbortController();
    let capturedConfig: Record<string, unknown> | undefined;
    let capturedBody: unknown;

    const postMock = mock.method(
      api,
      "post",
      async (
        _url: string,
        data?: unknown,
        config?: Record<string, unknown>,
      ) => {
        capturedBody = data;
        capturedConfig = config;
        return {
          data: {
            snapshot: null,
            clubs: [],
            players: [],
            cacheHit: false,
          },
        };
      },
    );

    try {
      const file = new File([new Uint8Array([1, 2, 3])], "KONAMI-WIN32PES6OPT");
      const progressValues: number[] = [];

      await parseOptFileClient(file, {
        signal: controller.signal,
        onUploadProgress: (pct) => progressValues.push(pct),
      });

      assert.ok(capturedBody instanceof FormData);
      assert.equal(capturedConfig?.signal, controller.signal);
      assert.equal(capturedConfig?.headers, undefined);
      assert.equal(progressValues[progressValues.length - 1], 100);
    } finally {
      postMock.mock.restore();
    }
  });
});
