import { getPositionCategory } from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import {
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
} from "../../../../federations/new/finances/_components/finances-types";
import type {
  PlayerPreferredFoot,
  TacticalRoleCode,
} from "../../../../federations/[federationId]/squad/_components/squad-engine";
import {
  PES6_ATTRIBUTE_MAP,
  type Pes6AttributeKey,
  type Pes6Attributes,
  type Pes6SpecialSkillId,
} from "../../../../federations/[federationId]/training/_components/training-engine";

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

export const MARKET_MIN_OVERALL = 60;
export const MARKET_MAX_OVERALL = 99;
export const MARKET_MAX_BID_AMOUNT = 500_000_000;

export const MARKET_VIEW_DESCRIPTORS: ReadonlyArray<{
  key: MarketViewTab;
  label: string;
  shortLabel: string;
}> = [
  { key: "open", label: "Mercado Aberto", shortLabel: "Mercado" },
  { key: "my_bids", label: "Meus Lances", shortLabel: "Lances" },
  { key: "my_sales", label: "Minhas Vendas", shortLabel: "Vendas" },
  { key: "watchlist", label: "Lista de Observação", shortLabel: "Observação" },
];

export const MARKET_SORT_OPTIONS: ReadonlyArray<{
  value: MarketSortKey;
  label: string;
}> = [
  { value: "ending_soon", label: "Fim Próximo" },
  { value: "highest_ovr", label: "Maior Overall" },
  { value: "lowest_bid", label: "Menor Lance" },
  { value: "highest_bid", label: "Maior Lance" },
  { value: "newest", label: "Mais Recentes" },
];

export function createDefaultMarketFilters(): MarketFilterState {
  return {
    query: "",
    sector: "ALL",
    positions: [],
    overallRange: [MARKET_MIN_OVERALL, MARKET_MAX_OVERALL],
    minBid: null,
    maxBid: null,
    preferredFoot: "any",
    timeRemaining: "any",
    specialSkills: [],
    onlyAffordable: false,
  };
}

export function isMarketViewTab(
  value: string | null | undefined,
): value is MarketViewTab {
  return (
    value === "open" ||
    value === "my_bids" ||
    value === "my_sales" ||
    value === "watchlist"
  );
}

export function formatMarketCurrency(amount: number, symbol: string): string {
  return formatCurrencyAmount(amount, symbol);
}

export function formatMarketCompactCurrency(
  amount: number,
  symbol: string,
): string {
  return formatCompactCurrencyAmount(amount, symbol);
}

export function formatAuctionCountdown(remainingMs: number): string {
  if (remainingMs <= 0) {
    return "Encerrado";
  }

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (value: number) => String(value).padStart(2, "0");

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatRelativeBidTime(
  createdAtMs: number,
  nowMs: number,
): string {
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 5) return "agora";
  if (diffSec < 60) return `há ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin}min`;
  const diffHours = Math.floor(diffMin / 60);
  return `há ${diffHours}h`;
}

export function getPlayerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) return "PL";
  if (parts.length === 1) return (parts[0] ?? "PL").slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export function getEffectiveLotPrice(lot: MarketAuctionLot): number {
  return lot.bids.length > 0 ? lot.currentBid : lot.startingBid;
}

export function getWinningBid(lot: MarketAuctionLot): AuctionBidRecord | null {
  return lot.bids[0] ?? null;
}

export function getLotEffectiveStatus(
  lot: MarketAuctionLot,
  nowMs: number,
): AuctionLotStatus {
  const remainingMs = lot.endsAtMs - nowMs;
  if (remainingMs <= 0) return "finished";
  if (remainingMs <= lot.antiSnipingWindowSec * 1000) return "closing_soon";
  return "active";
}

export function getLotUserRelation(
  lot: MarketAuctionLot,
  userClubId: string | null,
): AuctionUserRelation {
  if (!userClubId) return "none";
  if (lot.sellerClubId === userClubId) return "selling";
  const topBid = getWinningBid(lot);
  if (topBid && topBid.bidderClubId === userClubId) return "leading";
  const hasUserBid = lot.bids.some((bid) => bid.bidderClubId === userClubId);
  if (hasUserBid) return "outbid";
  return "none";
}

export function computeMinNextBid(
  lot: MarketAuctionLot,
  policy: MarketPolicy,
): number {
  if (lot.bids.length === 0) {
    return Math.trunc(lot.startingBid);
  }
  const policyIncrement =
    policy.minIncrementMode === "percentage"
      ? Math.max(
          100_000,
          Math.ceil((lot.currentBid * policy.minIncrementPct) / 100 / 50_000) *
            50_000,
        )
      : policy.minIncrementFixed;
  const effectiveIncrement = Math.max(lot.minIncrement, policyIncrement);
  return Math.trunc(lot.currentBid + effectiveIncrement);
}

/**
 * Seleciona os 3 atributos autênticos do PES 6 mais relevantes para o setor do atleta.
 */
export function getPositionHighlightStats(
  category: PositionCategory,
  attributes: Pes6Attributes,
): HighlightStatItem[] {
  const keysByCategory: Record<PositionCategory, readonly Pes6AttributeKey[]> =
    {
      GK: ["goalkeepingSkills", "response", "jump"],
      DEF: ["defense", "balance", "topSpeed"],
      MID: ["shortPassAccuracy", "technique", "stamina"],
      FWD: ["attack", "shotAccuracy", "topSpeed"],
    };

  return keysByCategory[category].map((key) => {
    const descriptor = PES6_ATTRIBUTE_MAP[key];
    return {
      key,
      shortLabel: descriptor.shortLabel,
      label: descriptor.label,
      value: attributes[key],
    };
  });
}

export function countActiveAdvancedFilters(filters: MarketFilterState): number {
  let count = 0;
  if (
    filters.overallRange[0] > MARKET_MIN_OVERALL ||
    filters.overallRange[1] < MARKET_MAX_OVERALL
  ) {
    count += 1;
  }
  if (filters.minBid !== null && filters.minBid > 0) count += 1;
  if (filters.maxBid !== null && filters.maxBid > 0) count += 1;
  if (filters.positions.length > 0) count += 1;
  if (filters.preferredFoot !== "any") count += 1;
  if (filters.timeRemaining !== "any") count += 1;
  if (filters.specialSkills.length > 0) count += 1;
  return count;
}

const TIME_FILTER_MS: Record<Exclude<MarketTimeFilter, "any">, number> = {
  "15m": 15 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
};

export function filterAndSortAuctionLots(params: {
  lots: readonly MarketAuctionLot[];
  tab: MarketViewTab;
  filters: MarketFilterState;
  sortKey: MarketSortKey;
  userClubId: string | null;
  watchlistIds: ReadonlySet<string>;
  availableBudget: number;
  policy: MarketPolicy;
  nowMs: number;
}): MarketAuctionLot[] {
  const {
    lots,
    tab,
    filters,
    sortKey,
    userClubId,
    watchlistIds,
    availableBudget,
    policy,
    nowMs,
  } = params;

  const normalizedQuery = filters.query.trim().toLowerCase();

  const filtered = lots.filter((lot) => {
    const relation = getLotUserRelation(lot, userClubId);
    const status = getLotEffectiveStatus(lot, nowMs);

    // 1. Filtro por aba
    if (tab === "open") {
      if (status === "finished") return false;
    } else if (tab === "my_bids") {
      if (relation !== "leading" && relation !== "outbid") return false;
    } else if (tab === "my_sales") {
      if (relation !== "selling") return false;
    } else if (tab === "watchlist") {
      if (!watchlistIds.has(lot.id)) return false;
    }

    // 2. Busca textual (nome, país, posição ou clube vendedor)
    if (normalizedQuery.length > 0) {
      const searchable = [
        lot.playerName,
        lot.nationalityLabel,
        lot.nationalityCode,
        lot.primaryPosition,
        ...lot.secondaryPositions,
        lot.sellerClubName,
      ]
        .join(" ")
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) return false;
    }

    // 3. Setor rápido
    if (filters.sector !== "ALL" && lot.positionCategory !== filters.sector) {
      return false;
    }

    // 4. Posições táticas específicas (sidebar)
    if (filters.positions.length > 0) {
      const lotRoles = new Set<TacticalRoleCode>([
        lot.primaryPosition,
        ...lot.secondaryPositions,
      ]);
      const matchesAnyRole = filters.positions.some((role) =>
        lotRoles.has(role),
      );
      if (!matchesAnyRole) return false;
    }

    // 5. Faixa de Overall
    if (
      lot.overall < filters.overallRange[0] ||
      lot.overall > filters.overallRange[1]
    ) {
      return false;
    }

    // 6. Faixa de preço
    const price = getEffectiveLotPrice(lot);
    if (filters.minBid !== null && price < filters.minBid) return false;
    if (filters.maxBid !== null && price > filters.maxBid) return false;

    // 7. Pé preferido
    if (
      filters.preferredFoot !== "any" &&
      lot.preferredFoot !== filters.preferredFoot
    ) {
      return false;
    }

    // 8. Tempo restante
    if (filters.timeRemaining !== "any") {
      const remainingMs = lot.endsAtMs - nowMs;
      if (remainingMs <= 0 || remainingMs > TIME_FILTER_MS[filters.timeRemaining]) {
        return false;
      }
    }

    // 9. Estrelas de habilidade (atleta precisa possuir todas as selecionadas)
    if (filters.specialSkills.length > 0) {
      const lotSkills = new Set(lot.specialSkills);
      const hasAllSkills = filters.specialSkills.every((skill) =>
        lotSkills.has(skill),
      );
      if (!hasAllSkills) return false;
    }

    // 10. Dentro do saldo disponível
    if (filters.onlyAffordable) {
      const minNext = computeMinNextBid(lot, policy);
      if (
        relation !== "leading" &&
        relation !== "selling" &&
        minNext > availableBudget
      ) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sortKey) {
      case "ending_soon": {
        const aEnded = a.endsAtMs <= nowMs ? 1 : 0;
        const bEnded = b.endsAtMs <= nowMs ? 1 : 0;
        if (aEnded !== bEnded) return aEnded - bEnded;
        return a.endsAtMs - b.endsAtMs;
      }
      case "newest":
        return b.createdAtMs - a.createdAtMs;
      case "highest_ovr":
        return b.overall - a.overall || a.endsAtMs - b.endsAtMs;
      case "highest_bid":
        return getEffectiveLotPrice(b) - getEffectiveLotPrice(a);
      case "lowest_bid":
        return getEffectiveLotPrice(a) - getEffectiveLotPrice(b);
    }
  });
}

export function computeMarketKpiSummary(params: {
  lots: readonly MarketAuctionLot[];
  userClubId: string | null;
  watchlistIds: ReadonlySet<string>;
  accountingBalance: number;
  reserveBalanceOnBid: boolean;
  nowMs: number;
}): MarketKpiSummary {
  const {
    lots,
    userClubId,
    watchlistIds,
    accountingBalance,
    reserveBalanceOnBid,
    nowMs,
  } = params;

  let openLotsCount = 0;
  let leadingBidsCount = 0;
  let outbidCount = 0;
  let mySalesCount = 0;
  let reservedInBids = 0;

  for (const lot of lots) {
    const status = getLotEffectiveStatus(lot, nowMs);
    const relation = getLotUserRelation(lot, userClubId);

    if (status !== "finished") {
      openLotsCount += 1;
    }

    if (relation === "leading") {
      leadingBidsCount += 1;
      if (reserveBalanceOnBid && status !== "finished") {
        reservedInBids += lot.currentBid;
      }
    } else if (relation === "outbid") {
      outbidCount += 1;
    } else if (relation === "selling") {
      mySalesCount += 1;
    }
  }

  const availableBudget = Math.max(0, accountingBalance - reservedInBids);
  const liquidityPercent =
    accountingBalance > 0
      ? Math.round((availableBudget / accountingBalance) * 100)
      : 0;

  const watchlistCount = lots.filter((lot) => watchlistIds.has(lot.id)).length;

  return {
    accountingBalance,
    reservedInBids,
    availableBudget,
    liquidityPercent,
    openLotsCount,
    myBidsCount: leadingBidsCount + outbidCount,
    leadingBidsCount,
    outbidCount,
    mySalesCount,
    watchlistCount,
  };
}

/**
 * Valida e aplica um lance de forma determinística e idempotente (espelhando
 * os invariantes do motor de leilão no servidor: tenant, relógio, incremento,
 * saldo livre, idempotência e anti-sniping).
 */
export function validateAndApplyBid(params: {
  lots: readonly MarketAuctionLot[];
  lotId: string;
  federationId: string;
  bidderClubId: string | null;
  bidderClubName: string;
  bidderManagerName: string;
  amount: number;
  idempotencyKey: string;
  availableBudget: number;
  policy: MarketPolicy;
  nowMs: number;
}): BidActionResult {
  const {
    lots,
    lotId,
    federationId,
    bidderClubId,
    bidderClubName,
    bidderManagerName,
    amount,
    idempotencyKey,
    availableBudget,
    policy,
    nowMs,
  } = params;

  if (!bidderClubId) {
    return {
      ok: false,
      code: "NO_CLUB_BOUND",
      message:
        "Vincule um clube ativo nesta federação para participar dos lances.",
    };
  }

  if (policy.windowStatus === "closed") {
    return {
      ok: false,
      code: "WINDOW_CLOSED",
      message: "A janela de transferências desta federação está fechada.",
    };
  }

  const targetLot = lots.find((lot) => lot.id === lotId);
  if (!targetLot) {
    return {
      ok: false,
      code: "LOT_NOT_FOUND",
      message: "Lote de leilão não encontrado.",
    };
  }

  if (targetLot.federationId !== federationId || policy.federationId !== federationId) {
    return {
      ok: false,
      code: "INVALID_TENANT",
      message: "Este lote pertence a outra federação.",
    };
  }

  // Idempotência: reenvio com a mesma chave pelo mesmo clube não duplica o lance
  const normalizedIdempotencyKey = idempotencyKey.trim();
  const existingDuplicate =
    normalizedIdempotencyKey.length > 0
      ? targetLot.bids.find(
          (bid) =>
            bid.idempotencyKey === normalizedIdempotencyKey &&
            bid.bidderClubId === bidderClubId,
        )
      : undefined;
  if (existingDuplicate) {
    return {
      ok: true,
      lots: [...lots],
      updatedLot: targetLot,
      extendedBySec: 0,
      wasDuplicate: true,
      message: "Lance já confirmado anteriormente pelo servidor.",
    };
  }

  if (nowMs >= targetLot.endsAtMs) {
    return {
      ok: false,
      code: "AUCTION_ENDED",
      message: "Este leilão já foi encerrado pelo relógio oficial.",
    };
  }

  if (targetLot.sellerClubId === bidderClubId) {
    return {
      ok: false,
      code: "OWN_LISTING",
      message: "Você não pode dar lances em atletas listados pelo seu clube.",
    };
  }

  const currentLeader = getWinningBid(targetLot);
  if (currentLeader && currentLeader.bidderClubId === bidderClubId) {
    return {
      ok: false,
      code: "ALREADY_LEADING",
      message: "Seu clube já detém o maior lance atual neste leilão.",
    };
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      ok: false,
      code: "NOT_INTEGER_AMOUNT",
      message: "Informe um valor inteiro válido para o lance.",
    };
  }

  const minNextBid = computeMinNextBid(targetLot, policy);
  if (amount < minNextBid) {
    return {
      ok: false,
      code: "BELOW_MIN_BID",
      message: `O lance mínimo permitido é ${formatMarketCurrency(minNextBid, policy.currencySymbol)}.`,
    };
  }

  if (amount > availableBudget) {
    return {
      ok: false,
      code: "INSUFFICIENT_BUDGET",
      message: `Saldo disponível insuficiente (${formatMarketCurrency(availableBudget, policy.currencySymbol)} livres após reservas).`,
    };
  }

  const remainingMs = targetLot.endsAtMs - nowMs;
  const shouldExtendAntiSniping =
    policy.antiSnipingEnabled &&
    remainingMs <= targetLot.antiSnipingWindowSec * 1000;
  const extendedBySec = shouldExtendAntiSniping
    ? targetLot.antiSnipingExtensionSec
    : 0;
  const nextEndsAtMs = targetLot.endsAtMs + extendedBySec * 1000;
  const nextSequence = targetLot.sequence + 1;

  const newBid: AuctionBidRecord = {
    id: `bid-${targetLot.id}-${nextSequence}`,
    idempotencyKey,
    bidderClubId,
    bidderClubName,
    bidderManagerName,
    amount,
    createdAtMs: nowMs,
    isCurrentUser: true,
    isInitialBid: targetLot.bids.length === 0,
  };

  const updatedLot: MarketAuctionLot = {
    ...targetLot,
    currentBid: amount,
    reservePriceMet: true,
    endsAtMs: nextEndsAtMs,
    sequence: nextSequence,
    bids: [newBid, ...targetLot.bids],
  };

  const nextLots = lots.map((lot) => (lot.id === lotId ? updatedLot : lot));

  const extensionNotice =
    extendedBySec > 0
      ? ` Anti-sniping acionado (+${Math.round(extendedBySec / 60)} min).`
      : "";

  return {
    ok: true,
    lots: nextLots,
    updatedLot,
    extendedBySec,
    wasDuplicate: false,
    message: `Lance de ${formatMarketCurrency(amount, policy.currencySymbol)} confirmado para ${targetLot.playerName}!${extensionNotice}`,
  };
}

function buildAttributes(
  base: number,
  overrides: Partial<Pes6Attributes>,
): Pes6Attributes {
  const clamped = (value: number) => Math.max(40, Math.min(99, value));
  return {
    topSpeed: clamped(overrides.topSpeed ?? base),
    acceleration: clamped(overrides.acceleration ?? base),
    agility: clamped(overrides.agility ?? base),
    balance: clamped(overrides.balance ?? base),
    jump: clamped(overrides.jump ?? base - 4),
    stamina: clamped(overrides.stamina ?? base),
    condition: clamped(overrides.condition ?? base - 2),
    attack: clamped(overrides.attack ?? base - 6),
    shotAccuracy: clamped(overrides.shotAccuracy ?? base - 8),
    shotPower: clamped(overrides.shotPower ?? base - 4),
    shotTechnique: clamped(overrides.shotTechnique ?? base - 8),
    header: clamped(overrides.header ?? base - 10),
    freeKickAccuracy: clamped(overrides.freeKickAccuracy ?? base - 12),
    curling: clamped(overrides.curling ?? base - 10),
    shortPassAccuracy: clamped(overrides.shortPassAccuracy ?? base - 2),
    shortPassSpeed: clamped(overrides.shortPassSpeed ?? base - 4),
    longPassAccuracy: clamped(overrides.longPassAccuracy ?? base - 5),
    longPassSpeed: clamped(overrides.longPassSpeed ?? base - 5),
    teamwork: clamped(overrides.teamwork ?? base),
    dribbleAccuracy: clamped(overrides.dribbleAccuracy ?? base - 4),
    dribbleSpeed: clamped(overrides.dribbleSpeed ?? base - 4),
    technique: clamped(overrides.technique ?? base - 2),
    weakFootFrequency: clamped(overrides.weakFootFrequency ?? 72),
    weakFootAccuracy: clamped(overrides.weakFootAccuracy ?? 70),
    defense: clamped(overrides.defense ?? base - 14),
    response: clamped(overrides.response ?? base),
    aggressiveness: clamped(overrides.aggressiveness ?? base - 4),
    mentality: clamped(overrides.mentality ?? base),
    goalkeepingSkills: clamped(overrides.goalkeepingSkills ?? 48),
  };
}

export function buildDefaultMarketPolicy(
  federationId: string,
  currencySymbol: string,
  windowStatus: "open" | "closing_soon" | "closed",
  nowMs: number,
): MarketPolicy {
  return {
    federationId,
    currencySymbol: currencySymbol.trim() || "€",
    minIncrementMode: "fixed_amount",
    minIncrementFixed: 250_000,
    minIncrementPct: 5,
    antiSnipingEnabled: true,
    antiSnipingWindowSec: 120,
    antiSnipingExtensionSec: 120,
    reserveBalanceOnBid: true,
    windowStatus,
    windowEndsAtMs: nowMs + 4 * 3600 * 1000 + 12 * 60 * 1000 + 58 * 1000,
  };
}

/**
 * Constrói o catálogo inicial determinístico de 12 leilões PES 6 cobrindo os
 * 4 setores (GK, DEF, MID, FWD) e todos os estados de disputa.
 */
export function buildInitialMarketLots(params: {
  federationId: string;
  userClubId: string | null;
  userClubName: string;
  userManagerName: string;
  nowMs: number;
}): {
  lots: MarketAuctionLot[];
  initialWatchlistIds: string[];
} {
  const { federationId, userClubId, userClubName, userManagerName, nowMs } =
    params;

  const myClubId = userClubId ?? "club-demo-user";
  const myClubLabel = userClubName || "Seu Clube";
  const myManagerLabel = userManagerName || "Você";

  const min = (m: number) => m * 60 * 1000;
  const sec = (s: number) => s * 1000;

  const lots: MarketAuctionLot[] = [
    // 1. FWD — Urgente, usuário SUPERADO (ação imediata)
    {
      id: "auc-adriano-cf",
      federationId,
      playerId: "ply-adriano",
      playerName: "Adriano Imperador",
      shirtNumber: 10,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 24,
      heightCm: 189,
      preferredFoot: "left",
      primaryPosition: "CF",
      secondaryPositions: ["SS"],
      positionCategory: getPositionCategory("CF"),
      overall: 93,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 18_000_000,
      currentBid: 24_500_000,
      minIncrement: 500_000,
      reservePriceMet: true,
      endsAtMs: nowMs + sec(94),
      createdAtMs: nowMs - min(52),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(82, {
        attack: 95,
        shotPower: 99,
        shotAccuracy: 90,
        shotTechnique: 91,
        topSpeed: 90,
        acceleration: 89,
        balance: 98,
        dribbleAccuracy: 88,
        dribbleSpeed: 89,
        technique: 90,
        header: 86,
        stamina: 85,
        defense: 46,
      }),
      specialSkills: [
        "artilheiro",
        "matador_1x1",
        "chute_media_distancia",
        "pivo",
      ],
      sequence: 4,
      bids: [
        {
          id: "bid-adriano-4",
          idempotencyKey: "seed-adriano-4",
          bidderClubId: "mil",
          bidderClubName: "AC Milan",
          bidderManagerName: "Lucas Ferreira",
          amount: 24_500_000,
          createdAtMs: nowMs - sec(14),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-adriano-3",
          idempotencyKey: "seed-adriano-3",
          bidderClubId: myClubId,
          bidderClubName: myClubLabel,
          bidderManagerName: myManagerLabel,
          amount: 23_500_000,
          createdAtMs: nowMs - sec(48),
          isCurrentUser: true,
          isInitialBid: false,
        },
        {
          id: "bid-adriano-2",
          idempotencyKey: "seed-adriano-2",
          bidderClubId: "int",
          bidderClubName: "Inter de Milão",
          bidderManagerName: "Mateus Rocha",
          amount: 21_000_000,
          createdAtMs: nowMs - min(8),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-adriano-1",
          idempotencyKey: "seed-adriano-1",
          bidderClubId: "che",
          bidderClubName: "Chelsea",
          bidderManagerName: "Thiago Mendes",
          amount: 18_000_000,
          createdAtMs: nowMs - min(34),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 2. GK — Usuário LIDERANDO
    {
      id: "auc-buffon-gk",
      federationId,
      playerId: "ply-buffon",
      playerName: "Gianluigi Buffon",
      shirtNumber: 1,
      nationalityCode: "ITA",
      nationalityLabel: "Itália",
      age: 28,
      heightCm: 191,
      preferredFoot: "right",
      primaryPosition: "GK",
      secondaryPositions: [],
      positionCategory: getPositionCategory("GK"),
      overall: 93,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 12_000_000,
      currentBid: 15_250_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(6) + sec(20),
      createdAtMs: nowMs - min(45),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(64, {
        goalkeepingSkills: 96,
        response: 95,
        jump: 91,
        defense: 92,
        balance: 89,
        agility: 87,
        mentality: 93,
        condition: 90,
        longPassAccuracy: 79,
        longPassSpeed: 84,
      }),
      specialSkills: ["goleiro_1x1", "goleiro_pegador_penalti"],
      sequence: 3,
      bids: [
        {
          id: "bid-buffon-3",
          idempotencyKey: "seed-buffon-3",
          bidderClubId: myClubId,
          bidderClubName: myClubLabel,
          bidderManagerName: myManagerLabel,
          amount: 15_250_000,
          createdAtMs: nowMs - min(2),
          isCurrentUser: true,
          isInitialBid: false,
        },
        {
          id: "bid-buffon-2",
          idempotencyKey: "seed-buffon-2",
          bidderClubId: "bay",
          bidderClubName: "Bayern de Munique",
          bidderManagerName: "Gabriel Alves",
          amount: 14_500_000,
          createdAtMs: nowMs - min(11),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-buffon-1",
          idempotencyKey: "seed-buffon-1",
          bidderClubId: "ars",
          bidderClubName: "Arsenal",
          bidderManagerName: "Bruno Oliveira",
          amount: 12_000_000,
          createdAtMs: nowMs - min(28),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 3. DEF — Aberto em disputa
    {
      id: "auc-nesta-cb",
      federationId,
      playerId: "ply-nesta",
      playerName: "Alessandro Nesta",
      shirtNumber: 13,
      nationalityCode: "ITA",
      nationalityLabel: "Itália",
      age: 30,
      heightCm: 187,
      preferredFoot: "right",
      primaryPosition: "CB",
      secondaryPositions: ["SW"],
      positionCategory: getPositionCategory("CB"),
      overall: 92,
      sellerClubId: "juv",
      sellerClubName: "Juventus",
      isSystemPool: false,
      startingBid: 11_000_000,
      currentBid: 13_500_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(14) + sec(45),
      createdAtMs: nowMs - min(38),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(78, {
        defense: 96,
        balance: 92,
        topSpeed: 84,
        acceleration: 83,
        response: 93,
        jump: 90,
        header: 91,
        mentality: 92,
        shortPassAccuracy: 83,
        technique: 82,
        stamina: 86,
      }),
      specialSkills: ["marcacao", "cobertura", "linha_de_impedimento"],
      sequence: 2,
      bids: [
        {
          id: "bid-nesta-2",
          idempotencyKey: "seed-nesta-2",
          bidderClubId: "rma",
          bidderClubName: "Real Madrid",
          bidderManagerName: "Felipe Cardoso",
          amount: 13_500_000,
          createdAtMs: nowMs - min(4),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-nesta-1",
          idempotencyKey: "seed-nesta-1",
          bidderClubId: "bar",
          bidderClubName: "Barcelona",
          bidderManagerName: "Diego Santos",
          amount: 11_000_000,
          createdAtMs: nowMs - min(22),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 4. MID — Usuário LIDERANDO (craque)
    {
      id: "auc-kaka-amf",
      federationId,
      playerId: "ply-kaka",
      playerName: "Kaká",
      shirtNumber: 22,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 24,
      heightCm: 186,
      preferredFoot: "right",
      primaryPosition: "AMF",
      secondaryPositions: ["SS", "CMF"],
      positionCategory: getPositionCategory("AMF"),
      overall: 91,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 15_000_000,
      currentBid: 18_750_000,
      minIncrement: 500_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(21) + sec(10),
      createdAtMs: nowMs - min(30),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(83, {
        shortPassAccuracy: 91,
        longPassAccuracy: 88,
        technique: 93,
        dribbleAccuracy: 92,
        dribbleSpeed: 94,
        topSpeed: 92,
        acceleration: 93,
        stamina: 88,
        attack: 89,
        shotAccuracy: 88,
        shotPower: 87,
        defense: 54,
      }),
      specialSkills: [
        "drible",
        "criador_jogadas",
        "passador",
        "chute_media_distancia",
      ],
      sequence: 3,
      bids: [
        {
          id: "bid-kaka-3",
          idempotencyKey: "seed-kaka-3",
          bidderClubId: myClubId,
          bidderClubName: myClubLabel,
          bidderManagerName: myManagerLabel,
          amount: 18_750_000,
          createdAtMs: nowMs - min(5),
          isCurrentUser: true,
          isInitialBid: false,
        },
        {
          id: "bid-kaka-2",
          idempotencyKey: "seed-kaka-2",
          bidderClubId: "mun",
          bidderClubName: "Manchester Utd",
          bidderManagerName: "Rodrigo Lima",
          amount: 17_500_000,
          createdAtMs: nowMs - min(16),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-kaka-1",
          idempotencyKey: "seed-kaka-1",
          bidderClubId: "liv",
          bidderClubName: "Liverpool",
          bidderManagerName: "André Martins",
          amount: 15_000_000,
          createdAtMs: nowMs - min(27),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 5. DEF — Lateral ofensivo, sem lances ainda (oportunidade)
    {
      id: "auc-roberto-carlos-lb",
      federationId,
      playerId: "ply-rcarlos",
      playerName: "Roberto Carlos",
      shirtNumber: 3,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 33,
      heightCm: 168,
      preferredFoot: "left",
      primaryPosition: "LB",
      secondaryPositions: ["LWB", "LMF"],
      positionCategory: getPositionCategory("LB"),
      overall: 89,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 9_500_000,
      currentBid: 0,
      minIncrement: 250_000,
      reservePriceMet: false,
      endsAtMs: nowMs + min(34) + sec(15),
      createdAtMs: nowMs - min(12),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(82, {
        topSpeed: 96,
        acceleration: 95,
        stamina: 93,
        balance: 89,
        defense: 82,
        shotPower: 98,
        freeKickAccuracy: 88,
        curling: 94,
        longPassAccuracy: 86,
        longPassSpeed: 91,
        agility: 87,
      }),
      specialSkills: ["lado_campo", "chute_media_distancia", "chute_de_tres_dedos"],
      sequence: 1,
      bids: [],
    },

    // 6. MID — Volante destruidor, aberto em disputa
    {
      id: "auc-vieira-dmf",
      federationId,
      playerId: "ply-vieira",
      playerName: "Patrick Vieira",
      shirtNumber: 4,
      nationalityCode: "FRA",
      nationalityLabel: "França",
      age: 30,
      heightCm: 192,
      preferredFoot: "right",
      primaryPosition: "DMF",
      secondaryPositions: ["CMF"],
      positionCategory: getPositionCategory("DMF"),
      overall: 89,
      sellerClubId: "ars",
      sellerClubName: "Arsenal",
      isSystemPool: false,
      startingBid: 10_000_000,
      currentBid: 11_750_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(47) + sec(30),
      createdAtMs: nowMs - min(19),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(83, {
        defense: 90,
        balance: 94,
        stamina: 94,
        shortPassAccuracy: 86,
        technique: 85,
        response: 90,
        aggressiveness: 91,
        mentality: 92,
        header: 87,
        topSpeed: 84,
      }),
      specialSkills: ["marcacao", "cobertura", "centro"],
      sequence: 2,
      bids: [
        {
          id: "bid-vieira-2",
          idempotencyKey: "seed-vieira-2",
          bidderClubId: "che",
          bidderClubName: "Chelsea",
          bidderManagerName: "Thiago Mendes",
          amount: 11_750_000,
          createdAtMs: nowMs - min(9),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-vieira-1",
          idempotencyKey: "seed-vieira-1",
          bidderClubId: "mil",
          bidderClubName: "AC Milan",
          bidderManagerName: "Lucas Ferreira",
          amount: 10_000_000,
          createdAtMs: nowMs - min(15),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 7. FWD — Ponta esquerda veloz, usuário SUPERADO
    {
      id: "auc-robben-lwf",
      federationId,
      playerId: "ply-robben",
      playerName: "Arjen Robben",
      shirtNumber: 11,
      nationalityCode: "NED",
      nationalityLabel: "Holanda",
      age: 22,
      heightCm: 180,
      preferredFoot: "left",
      primaryPosition: "LWF",
      secondaryPositions: ["RWF", "LMF"],
      positionCategory: getPositionCategory("LWF"),
      overall: 88,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 8_500_000,
      currentBid: 10_250_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(8) + sec(12),
      createdAtMs: nowMs - min(25),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(80, {
        topSpeed: 96,
        acceleration: 97,
        agility: 93,
        dribbleAccuracy: 92,
        dribbleSpeed: 95,
        technique: 90,
        attack: 86,
        shotAccuracy: 84,
        curling: 89,
        stamina: 82,
        defense: 48,
      }),
      specialSkills: ["drible", "drible_tatico", "lado_campo"],
      sequence: 3,
      bids: [
        {
          id: "bid-robben-3",
          idempotencyKey: "seed-robben-3",
          bidderClubId: "bay",
          bidderClubName: "Bayern de Munique",
          bidderManagerName: "Gabriel Alves",
          amount: 10_250_000,
          createdAtMs: nowMs - min(1),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-robben-2",
          idempotencyKey: "seed-robben-2",
          bidderClubId: myClubId,
          bidderClubName: myClubLabel,
          bidderManagerName: myManagerLabel,
          amount: 9_750_000,
          createdAtMs: nowMs - min(6),
          isCurrentUser: true,
          isInitialBid: false,
        },
        {
          id: "bid-robben-1",
          idempotencyKey: "seed-robben-1",
          bidderClubId: "liv",
          bidderClubName: "Liverpool",
          bidderManagerName: "André Martins",
          amount: 8_500_000,
          createdAtMs: nowMs - min(20),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 8. MID — Maestro clássico, sem lances (recém-listado)
    {
      id: "auc-pirlo-cmf",
      federationId,
      playerId: "ply-pirlo",
      playerName: "Andrea Pirlo",
      shirtNumber: 21,
      nationalityCode: "ITA",
      nationalityLabel: "Itália",
      age: 27,
      heightCm: 177,
      preferredFoot: "right",
      primaryPosition: "CMF",
      secondaryPositions: ["DMF", "AMF"],
      positionCategory: getPositionCategory("CMF"),
      overall: 87,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 7_500_000,
      currentBid: 0,
      minIncrement: 250_000,
      reservePriceMet: false,
      endsAtMs: nowMs + min(92),
      createdAtMs: nowMs - min(4),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(78, {
        shortPassAccuracy: 95,
        shortPassSpeed: 90,
        longPassAccuracy: 96,
        longPassSpeed: 91,
        technique: 92,
        freeKickAccuracy: 93,
        curling: 94,
        stamina: 86,
        teamwork: 93,
        topSpeed: 74,
        defense: 72,
      }),
      specialSkills: ["criador_jogadas", "passador", "passe_de_primeira", "penaltis"],
      sequence: 1,
      bids: [],
    },

    // 9. GK — Goleiro custo-benefício (bom para saldo moderado)
    {
      id: "auc-julio-cesar-gk",
      federationId,
      playerId: "ply-jcesar",
      playerName: "Júlio César",
      shirtNumber: 12,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 26,
      heightCm: 186,
      preferredFoot: "left",
      primaryPosition: "GK",
      secondaryPositions: [],
      positionCategory: getPositionCategory("GK"),
      overall: 84,
      sellerClubId: "int",
      sellerClubName: "Inter de Milão",
      isSystemPool: false,
      startingBid: 4_200_000,
      currentBid: 4_700_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(65),
      createdAtMs: nowMs - min(14),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(62, {
        goalkeepingSkills: 88,
        response: 90,
        jump: 87,
        defense: 85,
        agility: 86,
        balance: 82,
        mentality: 84,
        condition: 82,
      }),
      specialSkills: ["goleiro_1x1"],
      sequence: 2,
      bids: [
        {
          id: "bid-jcesar-2",
          idempotencyKey: "seed-jcesar-2",
          bidderClubId: "pal",
          bidderClubName: "Palmeiras",
          bidderManagerName: "Caio Ribeiro",
          amount: 4_700_000,
          createdAtMs: nowMs - min(7),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-jcesar-1",
          idempotencyKey: "seed-jcesar-1",
          bidderClubId: "atm",
          bidderClubName: "Atlético de Madrid",
          bidderManagerName: "Vinícius Prado",
          amount: 4_200_000,
          createdAtMs: nowMs - min(12),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 10. DEF — Lateral direito acessível (custo-benefício)
    {
      id: "auc-maicon-rb",
      federationId,
      playerId: "ply-maicon",
      playerName: "Maicon",
      shirtNumber: 2,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 25,
      heightCm: 184,
      preferredFoot: "right",
      primaryPosition: "RB",
      secondaryPositions: ["RWB", "RMF"],
      positionCategory: getPositionCategory("RB"),
      overall: 82,
      sellerClubId: null,
      sellerClubName: "Pool Livre OPT",
      isSystemPool: true,
      startingBid: 3_500_000,
      currentBid: 0,
      minIncrement: 250_000,
      reservePriceMet: false,
      endsAtMs: nowMs + min(135),
      createdAtMs: nowMs - min(2),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(78, {
        defense: 80,
        balance: 86,
        topSpeed: 88,
        acceleration: 86,
        stamina: 91,
        shotPower: 86,
        longPassAccuracy: 81,
        shortPassAccuracy: 80,
      }),
      specialSkills: ["lado_campo"],
      sequence: 1,
      bids: [],
    },

    // 11. FWD — MINHA VENDA (listado pelo clube do usuário, já com lances)
    {
      id: "auc-tevez-ss",
      federationId,
      playerId: "ply-tevez",
      playerName: "Carlos Tévez",
      shirtNumber: 32,
      nationalityCode: "ARG",
      nationalityLabel: "Argentina",
      age: 22,
      heightCm: 173,
      preferredFoot: "right",
      primaryPosition: "SS",
      secondaryPositions: ["CF", "AMF"],
      positionCategory: getPositionCategory("SS"),
      overall: 85,
      sellerClubId: myClubId,
      sellerClubName: myClubLabel,
      isSystemPool: false,
      startingBid: 6_500_000,
      currentBid: 8_250_000,
      minIncrement: 250_000,
      reservePriceMet: true,
      endsAtMs: nowMs + min(29) + sec(40),
      createdAtMs: nowMs - min(40),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(81, {
        attack: 87,
        shotAccuracy: 84,
        shotPower: 86,
        topSpeed: 87,
        acceleration: 90,
        balance: 89,
        stamina: 91,
        aggressiveness: 92,
        dribbleAccuracy: 87,
        technique: 86,
        defense: 58,
      }),
      specialSkills: ["drible", "artilheiro", "reacao"],
      sequence: 2,
      bids: [
        {
          id: "bid-tevez-2",
          idempotencyKey: "seed-tevez-2",
          bidderClubId: "bar",
          bidderClubName: "Barcelona",
          bidderManagerName: "Diego Santos",
          amount: 8_250_000,
          createdAtMs: nowMs - min(5),
          isCurrentUser: false,
          isInitialBid: false,
        },
        {
          id: "bid-tevez-1",
          idempotencyKey: "seed-tevez-1",
          bidderClubId: "ars",
          bidderClubName: "Arsenal",
          bidderManagerName: "Bruno Oliveira",
          amount: 6_500_000,
          createdAtMs: nowMs - min(23),
          isCurrentUser: false,
          isInitialBid: true,
        },
      ],
    },

    // 12. MID — MINHA VENDA (sem lances ainda)
    {
      id: "auc-juninho-amf",
      federationId,
      playerId: "ply-juninho",
      playerName: "Juninho Pernambucano",
      shirtNumber: 8,
      nationalityCode: "BRA",
      nationalityLabel: "Brasil",
      age: 31,
      heightCm: 179,
      preferredFoot: "right",
      primaryPosition: "AMF",
      secondaryPositions: ["CMF", "RMF"],
      positionCategory: getPositionCategory("AMF"),
      overall: 84,
      sellerClubId: myClubId,
      sellerClubName: myClubLabel,
      isSystemPool: false,
      startingBid: 5_000_000,
      currentBid: 0,
      minIncrement: 250_000,
      reservePriceMet: false,
      endsAtMs: nowMs + min(115),
      createdAtMs: nowMs - min(18),
      antiSnipingWindowSec: 120,
      antiSnipingExtensionSec: 120,
      attributes: buildAttributes(78, {
        shortPassAccuracy: 88,
        longPassAccuracy: 90,
        technique: 88,
        stamina: 85,
        freeKickAccuracy: 99,
        curling: 97,
        shotPower: 91,
        shotAccuracy: 85,
        mentality: 87,
        defense: 64,
      }),
      specialSkills: ["chute_media_distancia", "passador", "penaltis"],
      sequence: 1,
      bids: [],
    },
  ];

  return {
    lots,
    initialWatchlistIds: [
      "auc-adriano-cf",
      "auc-nesta-cb",
      "auc-roberto-carlos-lb",
    ],
  };
}
