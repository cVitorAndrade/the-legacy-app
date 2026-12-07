import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Pes6Attributes } from "../../../../federations/[federationId]/training/_components/training-engine";
import {
  buildDefaultMarketPolicy,
  computeMarketKpiSummary,
  computeMinNextBid,
  createDefaultMarketFilters,
  filterAndSortAuctionLots,
  formatAuctionCountdown,
  formatRelativeBidTime,
  getPositionHighlightStats,
  validateAndApplyBid,
  type AuctionBidRecord,
  type BidValidationErrorCode,
  type MarketAuctionLot,
  type MarketPolicy,
  type MarketSortKey,
} from "./market-engine";

const NOW_MS = Date.UTC(2026, 11, 4, 19, 0, 0);
const FEDERATION_ID = "fed-pes6-01";
const USER_CLUB_ID = "club-user";
const RIVAL_CLUB_ID = "club-rival";
const THIRD_CLUB_ID = "club-third";

function makeAttributes(
  overrides: Partial<Pes6Attributes> = {},
): Pes6Attributes {
  return {
    topSpeed: 80,
    acceleration: 80,
    agility: 80,
    balance: 80,
    jump: 80,
    stamina: 80,
    condition: 80,
    attack: 80,
    shotAccuracy: 80,
    shotPower: 80,
    shotTechnique: 80,
    header: 80,
    freeKickAccuracy: 80,
    curling: 80,
    shortPassAccuracy: 80,
    shortPassSpeed: 80,
    longPassAccuracy: 80,
    longPassSpeed: 80,
    teamwork: 80,
    dribbleAccuracy: 80,
    dribbleSpeed: 80,
    technique: 80,
    weakFootFrequency: 72,
    weakFootAccuracy: 70,
    defense: 80,
    response: 80,
    aggressiveness: 80,
    mentality: 80,
    goalkeepingSkills: 50,
    ...overrides,
  };
}

function makeBid(overrides: Partial<AuctionBidRecord> = {}): AuctionBidRecord {
  return {
    id: "bid-1",
    idempotencyKey: "idem-1",
    bidderClubId: RIVAL_CLUB_ID,
    bidderClubName: "Rival FC",
    bidderManagerName: "Técnico Rival",
    amount: 10_000_000,
    createdAtMs: NOW_MS - 60_000,
    isCurrentUser: false,
    isInitialBid: true,
    ...overrides,
  };
}

function makePolicy(overrides: Partial<MarketPolicy> = {}): MarketPolicy {
  return {
    ...buildDefaultMarketPolicy(FEDERATION_ID, "€", "open", NOW_MS),
    ...overrides,
  };
}

function makeLot(overrides: Partial<MarketAuctionLot> = {}): MarketAuctionLot {
  return {
    id: "lot-1",
    federationId: FEDERATION_ID,
    playerId: "ply-1",
    playerName: "Adriano Imperador",
    shirtNumber: 10,
    nationalityCode: "BRA",
    nationalityLabel: "Brasil",
    age: 24,
    heightCm: 189,
    preferredFoot: "left",
    primaryPosition: "CF",
    secondaryPositions: ["SS"],
    positionCategory: "FWD",
    overall: 93,
    sellerClubId: null,
    sellerClubName: "Pool Livre OPT",
    isSystemPool: true,
    startingBid: 10_000_000,
    currentBid: 0,
    minIncrement: 250_000,
    reservePriceMet: false,
    endsAtMs: NOW_MS + 30 * 60_000,
    createdAtMs: NOW_MS - 10 * 60_000,
    antiSnipingWindowSec: 120,
    antiSnipingExtensionSec: 120,
    attributes: makeAttributes(),
    specialSkills: ["artilheiro"],
    bids: [],
    sequence: 1,
    ...overrides,
  };
}

function buildFilterCatalog(): MarketAuctionLot[] {
  return [
    makeLot({
      id: "lot-gk-active",
      playerId: "ply-buffon",
      playerName: "Gianluigi Buffon",
      nationalityCode: "ITA",
      nationalityLabel: "Itália",
      preferredFoot: "right",
      primaryPosition: "GK",
      secondaryPositions: [],
      positionCategory: "GK",
      overall: 93,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      startingBid: 12_000_000,
      currentBid: 15_000_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: NOW_MS + 15 * 60_000,
      createdAtMs: NOW_MS - 50 * 60_000,
      specialSkills: ["goleiro_1x1"],
      bids: [
        makeBid({
          id: "b-gk",
          idempotencyKey: "k-gk",
          bidderClubId: USER_CLUB_ID,
          amount: 15_000_000,
        }),
      ],
    }),
    makeLot({
      id: "lot-def-nobids",
      playerId: "ply-rcarlos",
      playerName: "Roberto Carlos",
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      preferredFoot: "left",
      primaryPosition: "LB",
      secondaryPositions: ["LWB"],
      positionCategory: "DEF",
      overall: 89,
      sellerClubId: "juv",
      sellerClubName: "Juventus",
      isSystemPool: false,
      startingBid: 6_000_000,
      currentBid: 0,
      minIncrement: 250_000,
      reservePriceMet: false,
      endsAtMs: NOW_MS + 15 * 60_000 + 1,
      createdAtMs: NOW_MS - 5 * 60_000,
      specialSkills: ["lado_campo", "marcacao"],
      bids: [],
    }),
    makeLot({
      id: "lot-mid-outbid",
      playerId: "ply-kaka",
      playerName: "Kaká",
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      preferredFoot: "right",
      primaryPosition: "AMF",
      secondaryPositions: ["SS", "CMF"],
      positionCategory: "MID",
      overall: 91,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      startingBid: 14_000_000,
      currentBid: 18_000_000,
      minIncrement: 500_000,
      reservePriceMet: true,
      endsAtMs: NOW_MS + 3 * 3_600_000,
      createdAtMs: NOW_MS - 30 * 60_000,
      specialSkills: ["drible", "passador"],
      bids: [
        makeBid({
          id: "b-mid-2",
          idempotencyKey: "k-mid-2",
          bidderClubId: RIVAL_CLUB_ID,
          amount: 18_000_000,
          isInitialBid: false,
        }),
        makeBid({
          id: "b-mid-1",
          idempotencyKey: "k-mid-1",
          bidderClubId: USER_CLUB_ID,
          amount: 17_000_000,
          isInitialBid: true,
        }),
      ],
    }),
    makeLot({
      id: "lot-fwd-selling",
      playerId: "ply-tevez",
      playerName: "Carlos Tévez",
      nationalityCode: "ARG",
      nationalityLabel: "Argentina",
      preferredFoot: "right",
      primaryPosition: "SS",
      secondaryPositions: ["CF"],
      positionCategory: "FWD",
      overall: 85,
      sellerClubId: USER_CLUB_ID,
      sellerClubName: "Meu Clube FC",
      isSystemPool: false,
      startingBid: 7_000_000,
      currentBid: 8_000_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: NOW_MS + 12 * 3_600_000,
      createdAtMs: NOW_MS - 20 * 60_000,
      specialSkills: ["drible", "artilheiro"],
      bids: [
        makeBid({
          id: "b-fwd",
          idempotencyKey: "k-fwd",
          bidderClubId: RIVAL_CLUB_ID,
          amount: 8_000_000,
        }),
      ],
    }),
    makeLot({
      id: "lot-fwd-tie-ovr",
      playerId: "ply-adriano",
      playerName: "Adriano Imperador",
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      preferredFoot: "left",
      primaryPosition: "CF",
      secondaryPositions: [],
      positionCategory: "FWD",
      overall: 93,
      sellerClubId: "mil",
      sellerClubName: "AC Milan",
      isSystemPool: false,
      startingBid: 20_000_000,
      currentBid: 22_000_000,
      minIncrement: 500_000,
      reservePriceMet: true,
      endsAtMs: NOW_MS + 30 * 3_600_000,
      createdAtMs: NOW_MS - 40 * 60_000,
      specialSkills: ["artilheiro"],
      bids: [
        makeBid({
          id: "b-adr",
          idempotencyKey: "k-adr",
          bidderClubId: THIRD_CLUB_ID,
          amount: 22_000_000,
        }),
      ],
    }),
    makeLot({
      id: "lot-mid-finished",
      playerId: "ply-vieira",
      playerName: "Patrick Vieira",
      nationalityCode: "FRA",
      nationalityLabel: "França",
      preferredFoot: "right",
      primaryPosition: "DMF",
      secondaryPositions: ["CMF"],
      positionCategory: "MID",
      overall: 89,
      sellerClubId: "ars",
      sellerClubName: "Arsenal",
      isSystemPool: false,
      startingBid: 10_000_000,
      currentBid: 11_000_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: NOW_MS - 60_000,
      createdAtMs: NOW_MS - 90 * 60_000,
      specialSkills: ["marcacao"],
      bids: [
        makeBid({
          id: "b-vie",
          idempotencyKey: "k-vie",
          bidderClubId: USER_CLUB_ID,
          amount: 11_000_000,
        }),
      ],
    }),
  ];
}

describe("market-engine", () => {
  describe("computeMinNextBid", () => {
    it("returns integer startingBid when lot has no bids in both increment modes", () => {
      const lot = makeLot({
        startingBid: 9_500_000.89,
        currentBid: 0,
        bids: [],
      });
      const fixedPolicy = makePolicy({ minIncrementMode: "fixed_amount" });
      const pctPolicy = makePolicy({ minIncrementMode: "percentage" });

      const fixedResult = computeMinNextBid(lot, fixedPolicy);
      const pctResult = computeMinNextBid(lot, pctPolicy);

      assert.equal(fixedResult, 9_500_000);
      assert.equal(pctResult, 9_500_000);
      assert.equal(Number.isInteger(fixedResult), true);
      assert.equal(Number.isInteger(pctResult), true);
    });

    it("computes integer minimum next bid in fixed_amount mode using max(lot.minIncrement, policy.minIncrementFixed)", () => {
      const cases = [
        {
          label: "policy fixed increment wins",
          currentBid: 10_000_000,
          lotMinIncrement: 250_000,
          policyFixed: 500_000,
          expected: 10_500_000,
        },
        {
          label: "lot increment wins",
          currentBid: 10_000_000,
          lotMinIncrement: 750_000,
          policyFixed: 250_000,
          expected: 10_750_000,
        },
        {
          label: "truncates fractional inputs to integer",
          currentBid: 10_000_000,
          lotMinIncrement: 250_000.75,
          policyFixed: 100_000,
          expected: 10_250_000,
        },
      ] as const;

      for (const testCase of cases) {
        const lot = makeLot({
          currentBid: testCase.currentBid,
          minIncrement: testCase.lotMinIncrement,
          bids: [makeBid({ amount: testCase.currentBid })],
        });
        const policy = makePolicy({
          minIncrementMode: "fixed_amount",
          minIncrementFixed: testCase.policyFixed,
        });

        const result = computeMinNextBid(lot, policy);
        assert.equal(result, testCase.expected, testCase.label);
        assert.equal(Number.isInteger(result), true, testCase.label);
      }
    });

    it("computes integer minimum next bid in percentage mode with 50k ceiling rounding, 100k floor, and lot minIncrement override", () => {
      const cases = [
        {
          label: "rounds percentage increment up to multiple of 50_000",
          currentBid: 24_500_000,
          minIncrementPct: 5,
          lotMinIncrement: 500_000,
          expected: 25_750_000,
        },
        {
          label: "enforces 100_000 floor when percentage increment is smaller",
          currentBid: 1_000_000,
          minIncrementPct: 5,
          lotMinIncrement: 50_000,
          expected: 1_100_000,
        },
        {
          label: "respects higher lot.minIncrement over percentage increment",
          currentBid: 10_000_000,
          minIncrementPct: 5,
          lotMinIncrement: 1_000_000,
          expected: 11_000_000,
        },
        {
          label: "guarantees integer output with fractional percentage",
          currentBid: 12_345_678,
          minIncrementPct: 3.3,
          lotMinIncrement: 100_000,
          expected: 12_795_678,
        },
      ] as const;

      for (const testCase of cases) {
        const lot = makeLot({
          currentBid: testCase.currentBid,
          minIncrement: testCase.lotMinIncrement,
          bids: [makeBid({ amount: testCase.currentBid })],
        });
        const policy = makePolicy({
          minIncrementMode: "percentage",
          minIncrementPct: testCase.minIncrementPct,
        });

        const result = computeMinNextBid(lot, policy);
        assert.equal(result, testCase.expected, testCase.label);
        assert.equal(Number.isInteger(result), true, testCase.label);
      }
    });
  });

  describe("validateAndApplyBid", () => {
    it("rejects all invalid preconditions and multi-tenant violations with exact error codes", () => {
      const baseLot = makeLot({
        id: "lot-active",
        startingBid: 10_000_000,
        currentBid: 12_000_000,
        minIncrement: 250_000,
        endsAtMs: NOW_MS + 600_000,
        bids: [makeBid({ bidderClubId: RIVAL_CLUB_ID, amount: 12_000_000 })],
      });

      const rejectionCases: Array<{
        label: string;
        expectedCode: BidValidationErrorCode;
        params: Parameters<typeof validateAndApplyBid>[0];
      }> = [
        {
          label: "NO_CLUB_BOUND when bidderClubId is null",
          expectedCode: "NO_CLUB_BOUND",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: null,
            bidderClubName: "Sem Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-no-club",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "WINDOW_CLOSED when transfer window is closed",
          expectedCode: "WINDOW_CLOSED",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-closed",
            availableBudget: 50_000_000,
            policy: makePolicy({ windowStatus: "closed" }),
            nowMs: NOW_MS,
          },
        },
        {
          label: "LOT_NOT_FOUND when lotId does not exist",
          expectedCode: "LOT_NOT_FOUND",
          params: {
            lots: [baseLot],
            lotId: "lot-unknown",
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-missing",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "INVALID_TENANT when lot belongs to another federation",
          expectedCode: "INVALID_TENANT",
          params: {
            lots: [makeLot({ ...baseLot, federationId: "fed-other-tenant" })],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-tenant",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "INVALID_TENANT when policy belongs to another federation",
          expectedCode: "INVALID_TENANT",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-policy-tenant",
            availableBudget: 50_000_000,
            policy: makePolicy({ federationId: "fed-other-tenant" }),
            nowMs: NOW_MS,
          },
        },
        {
          label: "AUCTION_ENDED at exact closing timestamp (nowMs === endsAtMs)",
          expectedCode: "AUCTION_ENDED",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-ended-exact",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: baseLot.endsAtMs,
          },
        },
        {
          label: "AUCTION_ENDED after closing timestamp (nowMs > endsAtMs)",
          expectedCode: "AUCTION_ENDED",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-ended-after",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: baseLot.endsAtMs + 1,
          },
        },
        {
          label: "OWN_LISTING when sellerClubId matches bidderClubId",
          expectedCode: "OWN_LISTING",
          params: {
            lots: [makeLot({ ...baseLot, sellerClubId: USER_CLUB_ID })],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-own",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "ALREADY_LEADING when bidder already holds the top bid",
          expectedCode: "ALREADY_LEADING",
          params: {
            lots: [
              makeLot({
                ...baseLot,
                bids: [
                  makeBid({ bidderClubId: USER_CLUB_ID, amount: 12_000_000 }),
                ],
              }),
            ],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-leading",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "BELOW_MIN_BID at exact boundary minNextBid - 1",
          expectedCode: "BELOW_MIN_BID",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_249_999,
            idempotencyKey: "k-below-min",
            availableBudget: 50_000_000,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
        {
          label: "INSUFFICIENT_BUDGET at exact boundary availableBudget + 1",
          expectedCode: "INSUFFICIENT_BUDGET",
          params: {
            lots: [baseLot],
            lotId: baseLot.id,
            federationId: FEDERATION_ID,
            bidderClubId: USER_CLUB_ID,
            bidderClubName: "Meu Clube",
            bidderManagerName: "Técnico",
            amount: 12_250_000,
            idempotencyKey: "k-budget",
            availableBudget: 12_249_999,
            policy: makePolicy(),
            nowMs: NOW_MS,
          },
        },
      ];

      for (const testCase of rejectionCases) {
        const result = validateAndApplyBid(testCase.params);
        assert.equal(result.ok, false, testCase.label);
        if (!result.ok) {
          assert.equal(result.code, testCase.expectedCode, testCase.label);
        }
      }
    });

    it("rejects zero, negative, fractional, NaN, and Infinity bid amounts with NOT_INTEGER_AMOUNT", () => {
      const lot = makeLot({ startingBid: 10_000_000, bids: [] });
      const invalidAmounts = [
        0,
        -250_000,
        10_000_000.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
      ];

      for (const amount of invalidAmounts) {
        const result = validateAndApplyBid({
          lots: [lot],
          lotId: lot.id,
          federationId: FEDERATION_ID,
          bidderClubId: USER_CLUB_ID,
          bidderClubName: "Meu Clube",
          bidderManagerName: "Técnico",
          amount,
          idempotencyKey: `k-invalid-${String(amount)}`,
          availableBudget: 50_000_000,
          policy: makePolicy(),
          nowMs: NOW_MS,
        });
        assert.equal(
          result.ok,
          false,
          `Expected rejection for amount=${amount}`,
        );
        if (!result.ok) {
          assert.equal(result.code, "NOT_INTEGER_AMOUNT");
        }
      }
    });

    it("applies valid bids sequentially, increments sequence monotonically, prepends to bids, rejects tied amount, and keeps inputs immutable", () => {
      const targetLot = makeLot({
        id: "lot-target",
        startingBid: 10_000_000,
        currentBid: 0,
        minIncrement: 250_000,
        sequence: 1,
        endsAtMs: NOW_MS + 10 * 60_000,
        bids: [],
      });
      const untouchedLot = makeLot({ id: "lot-untouched", sequence: 7 });
      const initialLots = [targetLot, untouchedLot];
      const initialSnapshot = structuredClone(initialLots);
      const policy = makePolicy();

      const firstResult = validateAndApplyBid({
        lots: initialLots,
        lotId: targetLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico A",
        amount: 10_000_000,
        idempotencyKey: "idem-first",
        availableBudget: 10_000_000,
        policy,
        nowMs: NOW_MS,
      });

      assert.equal(firstResult.ok, true);
      if (!firstResult.ok) return;

      assert.equal(firstResult.wasDuplicate, false);
      assert.equal(firstResult.extendedBySec, 0);
      assert.equal(firstResult.updatedLot.currentBid, 10_000_000);
      assert.equal(firstResult.updatedLot.reservePriceMet, true);
      assert.equal(firstResult.updatedLot.sequence, 2);
      assert.equal(firstResult.updatedLot.bids.length, 1);
      assert.equal(firstResult.updatedLot.bids[0]?.id, "bid-lot-target-2");
      assert.equal(firstResult.updatedLot.bids[0]?.bidderClubId, USER_CLUB_ID);
      assert.equal(firstResult.updatedLot.bids[0]?.isInitialBid, true);
      assert.equal(firstResult.updatedLot.bids[0]?.createdAtMs, NOW_MS);
      assert.deepEqual(firstResult.lots[1], untouchedLot);

      const tiedResult = validateAndApplyBid({
        lots: firstResult.lots,
        lotId: targetLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: RIVAL_CLUB_ID,
        bidderClubName: "Rival FC",
        bidderManagerName: "Técnico B",
        amount: 10_000_000,
        idempotencyKey: "idem-tie",
        availableBudget: 30_000_000,
        policy,
        nowMs: NOW_MS + 1_000,
      });
      assert.equal(tiedResult.ok, false);
      if (!tiedResult.ok) {
        assert.equal(tiedResult.code, "BELOW_MIN_BID");
      }

      const secondResult = validateAndApplyBid({
        lots: firstResult.lots,
        lotId: targetLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: RIVAL_CLUB_ID,
        bidderClubName: "Rival FC",
        bidderManagerName: "Técnico B",
        amount: 10_250_000,
        idempotencyKey: "idem-second",
        availableBudget: 30_000_000,
        policy,
        nowMs: NOW_MS + 2_000,
      });

      assert.equal(secondResult.ok, true);
      if (!secondResult.ok) return;

      assert.equal(secondResult.updatedLot.currentBid, 10_250_000);
      assert.equal(secondResult.updatedLot.sequence, 3);
      assert.equal(secondResult.updatedLot.bids.length, 2);
      assert.equal(secondResult.updatedLot.bids[0]?.id, "bid-lot-target-3");
      assert.equal(secondResult.updatedLot.bids[0]?.bidderClubId, RIVAL_CLUB_ID);
      assert.equal(secondResult.updatedLot.bids[0]?.isInitialBid, false);
      assert.equal(secondResult.updatedLot.bids[1]?.bidderClubId, USER_CLUB_ID);

      assert.deepEqual(initialLots, initialSnapshot);
    });

    it("handles idempotent retries only for the same club without duplicating bids or incrementing sequence", () => {
      const lot = makeLot({
        id: "lot-idem",
        startingBid: 10_000_000,
        sequence: 1,
        endsAtMs: NOW_MS + 600_000,
        bids: [],
      });
      const policy = makePolicy();

      const first = validateAndApplyBid({
        lots: [lot],
        lotId: lot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico",
        amount: 10_000_000,
        idempotencyKey: "idem-key-unique",
        availableBudget: 50_000_000,
        policy,
        nowMs: NOW_MS,
      });
      assert.equal(first.ok, true);
      if (!first.ok) return;

      const retrySameClub = validateAndApplyBid({
        lots: first.lots,
        lotId: lot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico",
        amount: 10_000_000,
        idempotencyKey: "idem-key-unique",
        availableBudget: 50_000_000,
        policy,
        nowMs: NOW_MS + 3_000,
      });

      assert.equal(retrySameClub.ok, true);
      if (!retrySameClub.ok) return;

      assert.equal(retrySameClub.wasDuplicate, true);
      assert.equal(retrySameClub.extendedBySec, 0);
      assert.equal(retrySameClub.updatedLot.sequence, 2);
      assert.equal(retrySameClub.updatedLot.bids.length, 1);

      // Outro clube usando a mesma chave não é tratado como duplicidade silenciosa
      const otherClubSameKey = validateAndApplyBid({
        lots: first.lots,
        lotId: lot.id,
        federationId: FEDERATION_ID,
        bidderClubId: RIVAL_CLUB_ID,
        bidderClubName: "Rival FC",
        bidderManagerName: "Rival",
        amount: 10_000_000,
        idempotencyKey: "idem-key-unique",
        availableBudget: 50_000_000,
        policy,
        nowMs: NOW_MS + 4_000,
      });
      assert.equal(otherClubSameKey.ok, false);
      if (!otherClubSameKey.ok) {
        assert.equal(otherClubSameKey.code, "BELOW_MIN_BID");
      }
    });

    it("triggers anti-sniping extension at and inside the final window, and does not extend outside or when disabled", () => {
      const windowSec = 120;
      const extensionSec = 120;
      const baseEndsAtMs = NOW_MS + windowSec * 1_000;

      const exactBoundaryLot = makeLot({
        id: "lot-snipe-exact",
        endsAtMs: baseEndsAtMs,
        antiSnipingWindowSec: windowSec,
        antiSnipingExtensionSec: extensionSec,
      });
      const exactRes = validateAndApplyBid({
        lots: [exactBoundaryLot],
        lotId: exactBoundaryLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico",
        amount: 10_000_000,
        idempotencyKey: "k-snipe-exact",
        availableBudget: 50_000_000,
        policy: makePolicy({ antiSnipingEnabled: true }),
        nowMs: NOW_MS,
      });
      assert.equal(exactRes.ok, true);
      if (!exactRes.ok) return;
      assert.equal(exactRes.extendedBySec, extensionSec);
      assert.equal(
        exactRes.updatedLot.endsAtMs,
        baseEndsAtMs + extensionSec * 1_000,
      );

      const outsideLot = makeLot({
        id: "lot-snipe-outside",
        endsAtMs: baseEndsAtMs + 1,
        antiSnipingWindowSec: windowSec,
        antiSnipingExtensionSec: extensionSec,
      });
      const outsideRes = validateAndApplyBid({
        lots: [outsideLot],
        lotId: outsideLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico",
        amount: 10_000_000,
        idempotencyKey: "k-snipe-outside",
        availableBudget: 50_000_000,
        policy: makePolicy({ antiSnipingEnabled: true }),
        nowMs: NOW_MS,
      });
      assert.equal(outsideRes.ok, true);
      if (!outsideRes.ok) return;
      assert.equal(outsideRes.extendedBySec, 0);
      assert.equal(outsideRes.updatedLot.endsAtMs, baseEndsAtMs + 1);

      const disabledLot = makeLot({
        id: "lot-snipe-disabled",
        endsAtMs: NOW_MS + 30_000,
        antiSnipingWindowSec: windowSec,
        antiSnipingExtensionSec: extensionSec,
      });
      const disabledRes = validateAndApplyBid({
        lots: [disabledLot],
        lotId: disabledLot.id,
        federationId: FEDERATION_ID,
        bidderClubId: USER_CLUB_ID,
        bidderClubName: "Meu Clube",
        bidderManagerName: "Técnico",
        amount: 10_000_000,
        idempotencyKey: "k-snipe-disabled",
        availableBudget: 50_000_000,
        policy: makePolicy({ antiSnipingEnabled: false }),
        nowMs: NOW_MS,
      });
      assert.equal(disabledRes.ok, true);
      if (!disabledRes.ok) return;
      assert.equal(disabledRes.extendedBySec, 0);
      assert.equal(disabledRes.updatedLot.endsAtMs, NOW_MS + 30_000);
    });
  });

  describe("computeMarketKpiSummary", () => {
    it("reserves escrow only for active leading auctions when reserveBalanceOnBid is true and computes all counters accurately", () => {
      const lots: MarketAuctionLot[] = [
        makeLot({
          id: "kpi-lead-active",
          currentBid: 15_000_000,
          endsAtMs: NOW_MS + 600_000,
          bids: [makeBid({ bidderClubId: USER_CLUB_ID, amount: 15_000_000 })],
        }),
        makeLot({
          id: "kpi-lead-closing",
          currentBid: 5_000_000,
          endsAtMs: NOW_MS + 60_000,
          bids: [makeBid({ bidderClubId: USER_CLUB_ID, amount: 5_000_000 })],
        }),
        makeLot({
          id: "kpi-lead-finished",
          currentBid: 8_000_000,
          endsAtMs: NOW_MS,
          bids: [makeBid({ bidderClubId: USER_CLUB_ID, amount: 8_000_000 })],
        }),
        makeLot({
          id: "kpi-outbid",
          currentBid: 12_000_000,
          endsAtMs: NOW_MS + 900_000,
          bids: [
            makeBid({ bidderClubId: RIVAL_CLUB_ID, amount: 12_000_000 }),
            makeBid({ bidderClubId: USER_CLUB_ID, amount: 11_000_000 }),
          ],
        }),
        makeLot({
          id: "kpi-selling",
          sellerClubId: USER_CLUB_ID,
          currentBid: 7_000_000,
          endsAtMs: NOW_MS + 900_000,
          bids: [makeBid({ bidderClubId: RIVAL_CLUB_ID, amount: 7_000_000 })],
        }),
        makeLot({
          id: "kpi-neutral",
          endsAtMs: NOW_MS + 900_000,
          bids: [],
        }),
      ];

      const summary = computeMarketKpiSummary({
        lots,
        userClubId: USER_CLUB_ID,
        watchlistIds: new Set(["kpi-lead-active", "kpi-outbid", "stale-id"]),
        accountingBalance: 50_000_000,
        reserveBalanceOnBid: true,
        nowMs: NOW_MS,
      });

      assert.equal(summary.accountingBalance, 50_000_000);
      assert.equal(summary.reservedInBids, 20_000_000);
      assert.equal(summary.availableBudget, 30_000_000);
      assert.equal(summary.liquidityPercent, 60);
      assert.equal(summary.openLotsCount, 5);
      assert.equal(summary.leadingBidsCount, 3);
      assert.equal(summary.outbidCount, 1);
      assert.equal(summary.myBidsCount, 4);
      assert.equal(summary.mySalesCount, 1);
      assert.equal(summary.watchlistCount, 2);
    });

    it("does not reserve balance when reserveBalanceOnBid is false and clamps budget/liquidity at zero on edge balances", () => {
      const activeLeading = makeLot({
        id: "kpi-escrow-off",
        currentBid: 20_000_000,
        endsAtMs: NOW_MS + 600_000,
        bids: [makeBid({ bidderClubId: USER_CLUB_ID, amount: 20_000_000 })],
      });

      const noEscrow = computeMarketKpiSummary({
        lots: [activeLeading],
        userClubId: USER_CLUB_ID,
        watchlistIds: new Set(),
        accountingBalance: 50_000_000,
        reserveBalanceOnBid: false,
        nowMs: NOW_MS,
      });
      assert.equal(noEscrow.reservedInBids, 0);
      assert.equal(noEscrow.availableBudget, 50_000_000);
      assert.equal(noEscrow.liquidityPercent, 100);

      const overReserved = computeMarketKpiSummary({
        lots: [activeLeading],
        userClubId: USER_CLUB_ID,
        watchlistIds: new Set(),
        accountingBalance: 10_000_000,
        reserveBalanceOnBid: true,
        nowMs: NOW_MS,
      });
      assert.equal(overReserved.reservedInBids, 20_000_000);
      assert.equal(overReserved.availableBudget, 0);
      assert.equal(overReserved.liquidityPercent, 0);

      const zeroBalance = computeMarketKpiSummary({
        lots: [activeLeading],
        userClubId: null,
        watchlistIds: new Set(),
        accountingBalance: 0,
        reserveBalanceOnBid: true,
        nowMs: NOW_MS,
      });
      assert.equal(zeroBalance.reservedInBids, 0);
      assert.equal(zeroBalance.availableBudget, 0);
      assert.equal(zeroBalance.liquidityPercent, 0);
      assert.equal(zeroBalance.leadingBidsCount, 0);
      assert.equal(zeroBalance.myBidsCount, 0);
    });
  });

  describe("filterAndSortAuctionLots", () => {
    it("filters accurately across all four tabs (open, my_bids, my_sales, watchlist)", () => {
      const lots = buildFilterCatalog();
      const policy = makePolicy();
      const watchlistIds = new Set([
        "lot-def-nobids",
        "lot-mid-finished",
        "lot-gk-active",
      ]);

      const runTab = (tab: "open" | "my_bids" | "my_sales" | "watchlist") =>
        filterAndSortAuctionLots({
          lots,
          tab,
          filters: createDefaultMarketFilters(),
          sortKey: "ending_soon",
          userClubId: USER_CLUB_ID,
          watchlistIds,
          availableBudget: 100_000_000,
          policy,
          nowMs: NOW_MS,
        }).map((lot) => lot.id);

      assert.deepEqual(runTab("open"), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-mid-outbid",
        "lot-fwd-selling",
        "lot-fwd-tie-ovr",
      ]);
      assert.deepEqual(runTab("my_bids"), [
        "lot-gk-active",
        "lot-mid-outbid",
        "lot-mid-finished",
      ]);
      assert.deepEqual(runTab("my_sales"), ["lot-fwd-selling"]);
      assert.deepEqual(runTab("watchlist"), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-mid-finished",
      ]);
    });

    it("filters by text query, sector, tactical positions (including secondary), overall range, price range, preferred foot, time remaining, special skills, and onlyAffordable", () => {
      const lots = buildFilterCatalog();
      const policy = makePolicy();
      const allIds = new Set(lots.map((lot) => lot.id));

      const run = (
        overrides: Partial<ReturnType<typeof createDefaultMarketFilters>>,
        options?: {
          tab?: "open" | "watchlist";
          availableBudget?: number;
        },
      ) =>
        filterAndSortAuctionLots({
          lots,
          tab: options?.tab ?? "open",
          filters: { ...createDefaultMarketFilters(), ...overrides },
          sortKey: "ending_soon",
          userClubId: USER_CLUB_ID,
          watchlistIds: allIds,
          availableBudget: options?.availableBudget ?? 100_000_000,
          policy,
          nowMs: NOW_MS,
        }).map((lot) => lot.id);

      assert.deepEqual(run({ query: "  buffon  " }), ["lot-gk-active"]);
      assert.deepEqual(run({ query: "argentina" }), ["lot-fwd-selling"]);
      assert.deepEqual(run({ query: "lwb" }), ["lot-def-nobids"]);
      assert.deepEqual(run({ query: "juventus" }), ["lot-def-nobids"]);
      assert.deepEqual(run({ query: "fra" }, { tab: "watchlist" }), [
        "lot-mid-finished",
      ]);

      assert.deepEqual(run({ sector: "GK" }), ["lot-gk-active"]);
      assert.deepEqual(run({ sector: "DEF" }), ["lot-def-nobids"]);
      assert.deepEqual(run({ sector: "MID" }), ["lot-mid-outbid"]);
      assert.deepEqual(run({ sector: "FWD" }), [
        "lot-fwd-selling",
        "lot-fwd-tie-ovr",
      ]);

      assert.deepEqual(run({ positions: ["LWB", "SS"] }), [
        "lot-def-nobids",
        "lot-mid-outbid",
        "lot-fwd-selling",
      ]);

      assert.deepEqual(run({ overallRange: [89, 91] }), [
        "lot-def-nobids",
        "lot-mid-outbid",
      ]);

      assert.deepEqual(run({ minBid: 6_000_000, maxBid: 15_000_000 }), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-fwd-selling",
      ]);

      assert.deepEqual(run({ preferredFoot: "left" }), [
        "lot-def-nobids",
        "lot-fwd-tie-ovr",
      ]);
      assert.deepEqual(run({ preferredFoot: "right" }), [
        "lot-gk-active",
        "lot-mid-outbid",
        "lot-fwd-selling",
      ]);

      assert.deepEqual(run({ timeRemaining: "15m" }, { tab: "watchlist" }), [
        "lot-gk-active",
      ]);
      assert.deepEqual(run({ timeRemaining: "1h" }, { tab: "watchlist" }), [
        "lot-gk-active",
        "lot-def-nobids",
      ]);
      assert.deepEqual(run({ timeRemaining: "6h" }, { tab: "watchlist" }), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-mid-outbid",
      ]);
      assert.deepEqual(run({ timeRemaining: "24h" }, { tab: "watchlist" }), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-mid-outbid",
        "lot-fwd-selling",
      ]);

      assert.deepEqual(run({ specialSkills: ["drible", "artilheiro"] }), [
        "lot-fwd-selling",
      ]);

      assert.deepEqual(
        run({ onlyAffordable: true }, { availableBudget: 10_000_000 }),
        ["lot-gk-active", "lot-def-nobids", "lot-fwd-selling"],
      );
      assert.deepEqual(
        run({ onlyAffordable: true }, { availableBudget: 5_000_000 }),
        ["lot-gk-active", "lot-fwd-selling"],
      );
    });

    it("sorts accurately across all 5 sort keys without mutating the input array", () => {
      const lots = buildFilterCatalog();
      const snapshot = structuredClone(lots);
      const policy = makePolicy();
      const allIds = new Set(lots.map((lot) => lot.id));

      const sortOpen = (sortKey: MarketSortKey) =>
        filterAndSortAuctionLots({
          lots,
          tab: "open",
          filters: createDefaultMarketFilters(),
          sortKey,
          userClubId: USER_CLUB_ID,
          watchlistIds: allIds,
          availableBudget: 100_000_000,
          policy,
          nowMs: NOW_MS,
        }).map((lot) => lot.id);

      assert.deepEqual(sortOpen("ending_soon"), [
        "lot-gk-active",
        "lot-def-nobids",
        "lot-mid-outbid",
        "lot-fwd-selling",
        "lot-fwd-tie-ovr",
      ]);
      assert.deepEqual(sortOpen("newest"), [
        "lot-def-nobids",
        "lot-fwd-selling",
        "lot-mid-outbid",
        "lot-fwd-tie-ovr",
        "lot-gk-active",
      ]);
      assert.deepEqual(sortOpen("highest_ovr"), [
        "lot-gk-active",
        "lot-fwd-tie-ovr",
        "lot-mid-outbid",
        "lot-def-nobids",
        "lot-fwd-selling",
      ]);
      assert.deepEqual(sortOpen("highest_bid"), [
        "lot-fwd-tie-ovr",
        "lot-mid-outbid",
        "lot-gk-active",
        "lot-fwd-selling",
        "lot-def-nobids",
      ]);
      assert.deepEqual(sortOpen("lowest_bid"), [
        "lot-def-nobids",
        "lot-fwd-selling",
        "lot-gk-active",
        "lot-mid-outbid",
        "lot-fwd-tie-ovr",
      ]);

      const endingWithFinished = filterAndSortAuctionLots({
        lots,
        tab: "watchlist",
        filters: createDefaultMarketFilters(),
        sortKey: "ending_soon",
        userClubId: USER_CLUB_ID,
        watchlistIds: new Set(["lot-mid-finished", "lot-gk-active"]),
        availableBudget: 100_000_000,
        policy,
        nowMs: NOW_MS,
      }).map((lot) => lot.id);
      assert.deepEqual(endingWithFinished, [
        "lot-gk-active",
        "lot-mid-finished",
      ]);

      assert.deepEqual(lots, snapshot);
    });
  });

  describe("getPositionHighlightStats", () => {
    it("returns 3 coherent PES 6 attributes for each sector (GK, DEF, MID, FWD)", () => {
      const attributes = makeAttributes({
        goalkeepingSkills: 96,
        response: 95,
        jump: 91,
        defense: 94,
        balance: 92,
        topSpeed: 88,
        shortPassAccuracy: 93,
        technique: 90,
        stamina: 87,
        attack: 97,
        shotAccuracy: 89,
      });

      const cases = [
        {
          sector: "GK" as const,
          expectedKeys: ["goalkeepingSkills", "response", "jump"],
          expectedShortLabels: ["GOL", "RSP", "SAL"],
          expectedValues: [96, 95, 91],
        },
        {
          sector: "DEF" as const,
          expectedKeys: ["defense", "balance", "topSpeed"],
          expectedShortLabels: ["DEF", "EQU", "VEL"],
          expectedValues: [94, 92, 88],
        },
        {
          sector: "MID" as const,
          expectedKeys: ["shortPassAccuracy", "technique", "stamina"],
          expectedShortLabels: ["PPC", "TEC", "RES"],
          expectedValues: [93, 90, 87],
        },
        {
          sector: "FWD" as const,
          expectedKeys: ["attack", "shotAccuracy", "topSpeed"],
          expectedShortLabels: ["ATA", "PCH", "VEL"],
          expectedValues: [97, 89, 88],
        },
      ];

      for (const testCase of cases) {
        const stats = getPositionHighlightStats(testCase.sector, attributes);
        assert.equal(stats.length, 3, testCase.sector);
        assert.deepEqual(
          stats.map((item) => item.key),
          testCase.expectedKeys,
          testCase.sector,
        );
        assert.deepEqual(
          stats.map((item) => item.shortLabel),
          testCase.expectedShortLabels,
          testCase.sector,
        );
        assert.deepEqual(
          stats.map((item) => item.value),
          testCase.expectedValues,
          testCase.sector,
        );
        for (const item of stats) {
          assert.ok(item.label.length > 0, `${testCase.sector}:${item.key}`);
        }
      }
    });
  });

  describe("formatAuctionCountdown & formatRelativeBidTime", () => {
    it("formats auction countdowns with ceiling semantics and HH:MM:SS above 1 hour", () => {
      const cases: ReadonlyArray<[number, string]> = [
        [-10_000, "Encerrado"],
        [0, "Encerrado"],
        [1, "00:01"],
        [999, "00:01"],
        [1_001, "00:02"],
        [59_000, "00:59"],
        [60_000, "01:00"],
        [94_000, "01:34"],
        [3_599_000, "59:59"],
        [3_600_000, "01:00:00"],
        [3_661_000, "01:01:01"],
        [36_000_000, "10:00:00"],
      ];

      for (const [remainingMs, expected] of cases) {
        assert.equal(
          formatAuctionCountdown(remainingMs),
          expected,
          `remainingMs=${remainingMs}`,
        );
      }
    });

    it("formats relative bid times deterministically across seconds, minutes, hours, and clock skew", () => {
      const cases: ReadonlyArray<[number, string]> = [
        [NOW_MS + 10_000, "agora"],
        [NOW_MS, "agora"],
        [NOW_MS - 4_999, "agora"],
        [NOW_MS - 5_000, "há 5s"],
        [NOW_MS - 59_999, "há 59s"],
        [NOW_MS - 60_000, "há 1min"],
        [NOW_MS - (59 * 60_000 + 59_000), "há 59min"],
        [NOW_MS - 3_600_000, "há 1h"],
        [NOW_MS - (5 * 3_600_000 + 40 * 60_000), "há 5h"],
      ];

      for (const [createdAtMs, expected] of cases) {
        assert.equal(
          formatRelativeBidTime(createdAtMs, NOW_MS),
          expected,
          `deltaMs=${NOW_MS - createdAtMs}`,
        );
      }
    });
  });
});
