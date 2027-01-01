import type {
  Pes6AttributeKey,
  Pes6Attributes,
  Pes6SpecialSkillId,
} from "./pes6";
import type { PositionCategory } from "./players";
import type { PlayerPreferredFoot, TacticalRoleCode } from "./squad";

/**
 * Regra: A19-08 — tipos compartilhados de Mercado & Leilões promovidos para `apps/web/types/market.ts`.
 */
export type MarketViewTab = "open" | "my_bids" | "my_sales" | "watchlist";

export type MarketSortKey =
  | "ending_soon"
  | "newest"
  | "highest_ovr"
  | "highest_bid"
  | "lowest_bid";

export type MarketPositionFilter = "ALL" | PositionCategory;

export type MarketTimeFilter = "any" | "15m" | "1h" | "6h" | "24h";

export type AuctionLotStatus = "active" | "closing_soon" | "finished";

export type AuctionUserRelation = "leading" | "outbid" | "selling" | "none";

export type MarketConnectionState =
  | "connected"
  | "syncing"
  | "reconnecting"
  | "disconnected";

export interface AuctionBidRecord {
  id: string;
  idempotencyKey: string;
  bidderClubId: string;
  bidderClubName: string;
  bidderManagerName: string;
  /** Valor inteiro na menor unidade exibida da moeda da federação */
  amount: number;
  createdAtMs: number;
  isCurrentUser: boolean;
  isInitialBid: boolean;
}

export interface MarketAuctionLot {
  id: string;
  federationId: string;
  playerId: string;
  playerName: string;
  shirtNumber: number;
  nationalityCode: string;
  nationalityLabel: string;
  age: number;
  heightCm: number;
  preferredFoot: PlayerPreferredFoot;
  primaryPosition: TacticalRoleCode;
  secondaryPositions: TacticalRoleCode[];
  positionCategory: PositionCategory;
  overall: number;
  sellerClubId: string | null;
  sellerClubName: string;
  isSystemPool: boolean;
  /** Preço inicial (inteiro) */
  startingBid: number;
  /** Maior lance confirmado atual (ou 0 se ainda não houver lances) */
  currentBid: number;
  /** Incremento mínimo configurado para este lote (inteiro) */
  minIncrement: number;
  reservePriceMet: boolean;
  /** Timestamp oficial de encerramento no servidor (ms UTC) */
  endsAtMs: number;
  createdAtMs: number;
  antiSnipingWindowSec: number;
  antiSnipingExtensionSec: number;
  attributes: Pes6Attributes;
  specialSkills: Pes6SpecialSkillId[];
  bids: AuctionBidRecord[];
  /** Número de sequência monotônico do leilão (eventos em tempo real) */
  sequence: number;
}

export interface MarketPolicy {
  federationId: string;
  currencySymbol: string;
  minIncrementMode: "fixed_amount" | "percentage";
  minIncrementFixed: number;
  minIncrementPct: number;
  antiSnipingEnabled: boolean;
  antiSnipingWindowSec: number;
  antiSnipingExtensionSec: number;
  reserveBalanceOnBid: boolean;
  windowStatus: "open" | "closing_soon" | "closed";
  windowEndsAtMs: number;
}

export interface MarketFilterState {
  query: string;
  sector: MarketPositionFilter;
  positions: TacticalRoleCode[];
  overallRange: [number, number];
  minBid: number | null;
  maxBid: number | null;
  preferredFoot: "any" | PlayerPreferredFoot;
  timeRemaining: MarketTimeFilter;
  specialSkills: Pes6SpecialSkillId[];
  onlyAffordable: boolean;
}

export interface MarketKpiSummary {
  accountingBalance: number;
  reservedInBids: number;
  availableBudget: number;
  liquidityPercent: number;
  openLotsCount: number;
  myBidsCount: number;
  leadingBidsCount: number;
  outbidCount: number;
  mySalesCount: number;
  watchlistCount: number;
}

export interface HighlightStatItem {
  key: Pes6AttributeKey;
  shortLabel: string;
  label: string;
  value: number;
}

export type BidValidationErrorCode =
  | "INVALID_TENANT"
  | "NO_CLUB_BOUND"
  | "LOT_NOT_FOUND"
  | "WINDOW_CLOSED"
  | "AUCTION_ENDED"
  | "OWN_LISTING"
  | "ALREADY_LEADING"
  | "NOT_INTEGER_AMOUNT"
  | "BELOW_MIN_BID"
  | "INSUFFICIENT_BUDGET";

export type BidActionResult =
  | {
      ok: true;
      lots: MarketAuctionLot[];
      updatedLot: MarketAuctionLot;
      extendedBySec: number;
      wasDuplicate: boolean;
      message: string;
    }
  | {
      ok: false;
      code: BidValidationErrorCode;
      message: string;
    };
