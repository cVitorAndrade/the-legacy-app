import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { extractSquadApiError } from "./squad.api";

function makeAxiosError(status: number | null, data?: unknown): AxiosError {
  const err = new AxiosError(
    "Request failed",
    status ? "ERR_BAD_REQUEST" : "ERR_NETWORK",
  );
  if (status !== null) {
    err.response = {
      status,
      statusText: "Error",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data,
    };
  }
  return err;
}

describe("squad.api extractSquadApiError", () => {
  it("traduz códigos conhecidos da API de elenco (SQD-TAC-01, SQD-AUT-01, SQD-ELE-02)", () => {
    const conflict = extractSquadApiError(
      makeAxiosError(409, {
        code: "SQUAD_TACTICS_VERSION_CONFLICT",
        message: "raw server text",
      }),
    );
    assert.equal(conflict.code, "SQUAD_TACTICS_VERSION_CONFLICT");
    assert.equal(conflict.status, 409);
    assert.match(conflict.message, /Recarregue/i);

    const forbidden = extractSquadApiError(
      makeAxiosError(403, { error: { code: "SQUAD_EDIT_FORBIDDEN" } }),
    );
    assert.equal(forbidden.code, "SQUAD_EDIT_FORBIDDEN");
    assert.match(forbidden.message, /técnico titular/i);

    const invalidShirt = extractSquadApiError(
      makeAxiosError(422, { code: "INVALID_SHIRT_NUMBER" }),
    );
    assert.equal(invalidShirt.code, "INVALID_SHIRT_NUMBER");
    assert.match(invalidShirt.message, /1 e 99/);

    // Regra: MKT-LOA-01 / MKT-TRF-02 / FED-MEM-07 (A10-04, A16-01, D3)
    const loansDisabled = extractSquadApiError(
      makeAxiosError(422, { code: "LOANS_DISABLED" }),
    );
    assert.equal(loansDisabled.code, "LOANS_DISABLED");
    assert.match(loansDisabled.message, /empréstimos/i);

    const marketClosed = extractSquadApiError(
      makeAxiosError(422, { code: "MARKET_CLOSED" }),
    );
    assert.equal(marketClosed.code, "MARKET_CLOSED");
    assert.match(marketClosed.message, /fechado/i);

    const loaned = extractSquadApiError(
      makeAxiosError(422, { code: "LOANED_PLAYER_CANNOT_BE_LISTED" }),
    );
    assert.equal(loaned.code, "LOANED_PLAYER_CANNOT_BE_LISTED");
    assert.match(loaned.message, /empréstimo/i);

    const retired = extractSquadApiError(
      makeAxiosError(422, { code: "RETIRED_PLAYER_CANNOT_BE_LISTED" }),
    );
    assert.equal(retired.code, "RETIRED_PLAYER_CANNOT_BE_LISTED");
    assert.match(retired.message, /aposentados/i);

    const frozen = extractSquadApiError(
      makeAxiosError(422, { code: "CLUB_ECONOMY_FROZEN" }),
    );
    assert.equal(frozen.code, "CLUB_ECONOMY_FROZEN");
    assert.match(frozen.message, /congelada/i);

    const rateLimit = extractSquadApiError(makeAxiosError(429, {}));
    assert.equal(rateLimit.code, "RATE_LIMIT_EXCEEDED");
    assert.equal(rateLimit.status, 429);
    assert.match(rateLimit.message, /Aguarde/i);
  });

  it("nunca vaza payload.message interno em erros 500 ou desconhecidos", () => {
    const serverErr = extractSquadApiError(
      makeAxiosError(500, {
        code: "INTERNAL_SERVER_ERROR",
        message: "PrismaClientKnownRequestError: password leak",
      }),
    );
    assert.equal(serverErr.status, 500);
    assert.ok(!serverErr.message.includes("Prisma"));
    assert.ok(!serverErr.message.includes("password"));
  });

  it("trata fallbacks neutros para 400, 401, 404 e 422 sem code específico", () => {
    const badReq = extractSquadApiError(makeAxiosError(400, { message: "bad dto" }));
    assert.equal(badReq.code, "VALIDATION_ERROR");
    assert.equal(badReq.status, 400);
    assert.ok(!badReq.message.includes("bad dto"));

    const unauth = extractSquadApiError(makeAxiosError(401, {}));
    assert.equal(unauth.code, "UNAUTHENTICATED");

    const notFound = extractSquadApiError(makeAxiosError(404, {}));
    assert.equal(notFound.code, "RESOURCE_NOT_FOUND");
  });

  it("trata falha de rede sem resposta HTTP e erro não-Axios", () => {
    const netErr = extractSquadApiError(makeAxiosError(null));
    assert.equal(netErr.code, "NETWORK_ERROR");
    assert.equal(netErr.status, null);

    const unknownErr = extractSquadApiError(new Error("boom"));
    assert.equal(unknownErr.code, "UNKNOWN_ERROR");
    assert.ok(!unknownErr.message.includes("boom"));
  });
});
