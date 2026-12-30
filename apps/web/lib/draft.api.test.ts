import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { AxiosError, AxiosHeaders } from "axios";
import { api } from "./api";
import {
  extractDraftApiError,
  nominateAuctionPlayerApi,
  rerollBalancedDraftApi,
  updateLobbyAuctionConfigApi,
} from "./draft.api";

const originalPatch = api.patch.bind(api);
const originalPost = api.post.bind(api);

afterEach(() => {
  api.patch = originalPatch;
  api.post = originalPost;
});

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

describe("draft.api extractDraftApiError e contratos 6C", () => {
  it("DRF-FIN-01 / FED-MEM-08 / AUC-BID-01: traduz códigos conhecidos da Sala de Draft (incluindo códigos 6B) e extrai violações estruturadas", () => {
    const vacant = extractDraftApiError(
      makeAxiosError(422, { code: "DRAFT_VACANT_CLUBS_NOT_ALLOWED" }),
    );
    assert.equal(vacant.code, "DRAFT_VACANT_CLUBS_NOT_ALLOWED");
    assert.equal(vacant.status, 422);
    assert.match(vacant.message, /clubes sem técnico/i);

    const infeasible = extractDraftApiError(
      makeAxiosError(422, { code: "DRAFT_AUCTION_BUDGET_INFEASIBLE" }),
    );
    assert.equal(infeasible.code, "DRAFT_AUCTION_BUDGET_INFEASIBLE");
    assert.match(infeasible.message, /insuficiente.*Lobby/i);

    const clubDrawPending = extractDraftApiError(
      makeAxiosError(422, { code: "DRAFT_CLUB_DRAW_PENDING" }),
    );
    assert.equal(clubDrawPending.code, "DRAFT_CLUB_DRAW_PENDING");
    assert.match(clubDrawPending.message, /club_draw/i);

    const vacantBid = extractDraftApiError(
      makeAxiosError(422, { code: "DRAFT_VACANT_CLUB_BID_FORBIDDEN" }),
    );
    assert.equal(vacantBid.code, "DRAFT_VACANT_CLUB_BID_FORBIDDEN");
    assert.match(vacantBid.message, /clubes vagos/i);

    assert.match(
      extractDraftApiError(
        makeAxiosError(409, { code: "DRAFT_ALREADY_COMPLETED" }),
      ).message,
      /concluído/i,
    );
    assert.match(
      extractDraftApiError(
        makeAxiosError(409, { code: "DRAFT_PAUSE_UNSUPPORTED_MODE" }),
      ).message,
      /Sorteio Balanceado/i,
    );
    assert.match(
      extractDraftApiError(
        makeAxiosError(400, { code: "INVALID_OVR_REFERENCE_TIERS" }),
      ).message,
      /1–99/i,
    );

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

  it("DRF-FIN-01 / DRF-CFG-01 (A14-02, A14-05, A14-15): envia PATCH lobby/auction-config, openingBidOverride com Idempotency-Key e seedTag no reroll", async () => {
    const patchCalls: Array<{ url: string; body: unknown }> = [];
    const postCalls: Array<{ url: string; body: unknown; config: unknown }> =
      [];

    api.patch = (async (url: string, body?: unknown) => {
      patchCalls.push({ url, body });
      return { data: { ok: true } };
    }) as typeof api.patch;

    api.post = (async (url: string, body?: unknown, config?: unknown) => {
      postCalls.push({ url, body, config });
      return { data: { ok: true } };
    }) as typeof api.post;

    await updateLobbyAuctionConfigApi({
      federationId: "fed-1",
      payload: {
        openingBidMode: "fixed",
        fixedOpeningBid: 2_000_000,
        clubBudgetAdjustments: [{ clubId: "club-1", targetBudget: 50_000_000 }],
      },
    });
    assert.equal(patchCalls.length, 1);
    assert.equal(patchCalls[0]?.url, "/federations/fed-1/draft/lobby/auction-config");
    assert.deepEqual(patchCalls[0]?.body, {
      openingBidMode: "fixed",
      fixedOpeningBid: 2_000_000,
      clubBudgetAdjustments: [{ clubId: "club-1", targetBudget: 50_000_000 }],
    });

    await nominateAuctionPlayerApi({
      federationId: "fed-1",
      payload: {
        playerId: "p-1",
        clubId: "club-1",
        openingBidOverride: 4_500_000,
        idempotencyKey: "draft-nom:abc",
      },
    });
    assert.equal(postCalls[0]?.url, "/federations/fed-1/draft/auction/nominate");
    assert.deepEqual(postCalls[0]?.body, {
      playerId: "p-1",
      clubId: "club-1",
      openingBidOverride: 4_500_000,
    });
    assert.deepEqual(postCalls[0]?.config, {
      headers: { "Idempotency-Key": "draft-nom:abc" },
    });

    await rerollBalancedDraftApi({
      federationId: "fed-1",
      seedTag: "  mesa-oficial  ",
    });
    assert.equal(postCalls[1]?.url, "/federations/fed-1/draft/balanced/reroll");
    assert.deepEqual(postCalls[1]?.body, { seedTag: "mesa-oficial" });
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
