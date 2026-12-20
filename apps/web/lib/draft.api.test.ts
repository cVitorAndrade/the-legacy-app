import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { extractDraftApiError } from "./draft.api";

function makeAxiosError(status: number | null, data: unknown): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    "Request failed",
    status ? "ERR_BAD_REQUEST" : "ERR_NETWORK",
    { headers },
    undefined,
    status !== null
      ? {
          status,
          statusText: "ERR",
          headers,
          config: { headers },
          data,
        }
      : undefined,
  );
}

describe("draft.api extractDraftApiError", () => {
  it("traduz códigos conhecidos da Sala de Draft (DRF-*, FED-MEM-08, AUC-*) e extrai violações estruturadas", () => {
    const vacant = extractDraftApiError(
      makeAxiosError(422, { code: "DRAFT_VACANT_CLUBS_NOT_ALLOWED" }),
    );
    assert.equal(vacant.code, "DRAFT_VACANT_CLUBS_NOT_ALLOWED");
    assert.equal(vacant.status, 422);
    assert.match(vacant.message, /clubes sem técnico/i);

    const forbidden = extractDraftApiError(
      makeAxiosError(403, { code: "DRAFT_CONTROL_FORBIDDEN" }),
    );
    assert.equal(forbidden.code, "DRAFT_CONTROL_FORBIDDEN");
    assert.match(forbidden.message, /owner ou admin/i);

    const validation = extractDraftApiError(
      makeAxiosError(422, {
        code: "DRAFT_VALIDATION_FAILED",
        details: {
          violations: [
            {
              code: "DRAFT_NOT_CLUB_TURN",
              severity: "error",
              messageKey: "draft.room.not_club_turn",
              params: { pickNumber: 2 },
            },
            {
              code: "DRAFT_POSITION_QUOTA_FULL",
              severity: "error",
              messageKey: "draft.room.position_quota_full",
              params: { category: "FWD", current: 2, limit: 2 },
            },
          ],
        },
      }),
    );
    assert.equal(validation.violations.length, 2);
    assert.equal(validation.violations[0]?.code, "DRAFT_NOT_CLUB_TURN");
    assert.equal(validation.violations[1]?.code, "DRAFT_POSITION_QUOTA_FULL");

    assert.match(
      extractDraftApiError(makeAxiosError(409, { code: "DRAFT_SQUAD_FULL" }))
        .message,
      /32 atletas/i,
    );
    assert.match(
      extractDraftApiError(
        makeAxiosError(403, { code: "INSUFFICIENT_FEDERATION_ROLE" }),
      ).message,
      /permissão/i,
    );
    assert.match(
      extractDraftApiError(makeAxiosError(422, { code: "ECONOMY_FROZEN" }))
        .message,
      /congelada/i,
    );
  });

  it("nunca vaza payload.message interno em erros 500 ou desconhecidos e usa fallbacks neutros para 400/401/404/409", () => {
    const err500 = extractDraftApiError(
      makeAxiosError(500, { message: "prisma raw stack trace secret" }),
    );
    assert.equal(err500.code, "INTERNAL_ERROR");
    assert.ok(!err500.message.includes("prisma"));

    const err404 = extractDraftApiError(makeAxiosError(404, {}));
    assert.equal(err404.code, "RESOURCE_NOT_FOUND");

    const err409 = extractDraftApiError(makeAxiosError(409, {}));
    assert.equal(err409.code, "DRAFT_CONFLICT");

    const err400 = extractDraftApiError(makeAxiosError(400, {}));
    assert.equal(err400.code, "VALIDATION_ERROR");

    const network = extractDraftApiError(makeAxiosError(null, undefined));
    assert.equal(network.code, "NETWORK_ERROR");
  });
});
