import {
  MAX_OVR,
  MIN_OVR,
  formatCompactCurrency,
  type OvrReferenceValueTier,
  type OvrSalaryTier,
  type SalaryCapExceedAction,
} from "@repo/contracts";
import {
  checkInitialDraftSetupFeasibility,
  computeOpeningAuctionBid,
  createDraftFeasibilityEvaluator,
  type DraftFeasibilityEvaluator,
  type DraftFeasibilityWitness,
  type FeasibilityClubDemand,
  type FeasibilityPlayerInput,
} from "./draft-feasibility-solver";
import {
  computeDraftSnapshotFingerprint,
  createSeededRng,
  deriveNextSeed,
  resolveClubOrder,
  simulateBalancedDraft,
} from "./draft-engine";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_DRAFT_SEED,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CONFIG_VERSION,
  DRAFT_ENGINE_VERSION,
  formatOvrAverage,
  resolveDraftPositionCategory,
  type PositionCategory,
  type ClubOverallRuleCompliance,
  type DraftClub,
  type DraftClubOrderMode,
  type DraftConfig,
  type DraftDivisionContext,
  type DraftDivisionPriority,
  type DraftMode,
  type DraftOverallRule,
  type DraftPlayer,
  type DraftPositionCounts,
  type DraftPreAllocation,
  type DraftSetupContext,
  type DraftSimulationResult,
  type DraftSurplusPolicy,
  type DraftTimeoutPolicy,
  type OpeningAuctionPricingPolicy,
  type OpeningBidMode,
} from "./draft-types";

export type DraftRoomViewTab = "live" | "board" | "rosters" | "audit";

export type DraftRoomStatus = "lobby" | "live" | "paused" | "completed";

export type DraftRuleSeverity = "error" | "warning";

export type DraftPickRuleCode =
  | "DRAFT_ROOM_NOT_LIVE"
  | "DRAFT_CLUB_NOT_IN_ROOM"
  | "DRAFT_NOT_CLUB_TURN"
  | "DRAFT_PLAYER_NOT_IN_POOL"
  | "DRAFT_PLAYER_ALREADY_DRAFTED"
  | "DRAFT_PLAYER_INVALID_POSITION"
  | "DRAFT_SQUAD_FULL"
  | "DRAFT_POSITION_QUOTA_FULL"
  | "DRAFT_POSITION_ROUND_MISMATCH"
  | "DRAFT_OVERALL_BAND_FEASIBILITY"
  | "DRAFT_ROOM_GLOBAL_FEASIBILITY"
  | "DRAFT_AUCTION_NOMINATION_ACTIVE"
  | "DRAFT_AUCTION_NO_ACTIVE_LOT"
  | "DRAFT_AUCTION_LOT_EXPIRED"
  | "DRAFT_AUCTION_INVALID_AMOUNT"
  | "DRAFT_AUCTION_BID_TOO_LOW"
  | "DRAFT_AUCTION_INSUFFICIENT_BUDGET"
  | "DRAFT_AUCTION_ROOM_BUDGET_FEASIBILITY"
  | "DRAFT_AUCTION_SALARY_CAP_EXCEEDED"
  | "DRAFT_AUCTION_UNSUPPORTED_MODE"
  | "DRAFT_AUCTION_ALREADY_LEADING"
  | "DRAFT_OVR_BALANCE_ADVISORY";

export interface DraftRuleViolation {
  code: DraftPickRuleCode;
  severity: DraftRuleSeverity;
  messageKey: string;
  params: Record<string, string | number>;
  path?: string;
}

export interface DraftPickValidationResult {
  valid: boolean;
  errors: DraftRuleViolation[];
  warnings: DraftRuleViolation[];
  violations: DraftRuleViolation[];
  configVersion: number;
  evaluatedAtMs: number;
}

export interface DraftRoomConfigSnapshot {
  configVersion: number;
  engineVersion: string;
  federationId: string;
  draftMode: DraftMode;
  seed: string;
  clubOrderMode: DraftClubOrderMode;
  divisionPriority: DraftDivisionPriority;
  positionCounts: DraftPositionCounts;
  overallRules: DraftOverallRule[];
  balanceOvrEnabled: boolean;
  maxOvrSpreadTenths: number;
  pickTimerSeconds: number;
  timeoutPolicy: DraftTimeoutPolicy;
  surplusPolicy: DraftSurplusPolicy;
  allowPostDeployReroll: boolean;
  maxPostDeployRerolls: number;
  currencySymbol: string;
  /** Regime real de janelas de mercado da temporada (MKT-TRF-02, T03-07) */
  marketWindowRegime?: "always_open" | "fixed_windows" | "closed";
  openingBidByOvrReference: boolean;
  /** Contrato canônico FIN-VAL-01 / DRF-FIN-01 (A14-01) */
  openingBidMode?: OpeningBidMode;
  fixedOpeningBid?: number;
  openingBidOvrPercent?: number;
  ovrReferenceValueEnabled?: boolean;
  ovrReferenceValueTiers?: OvrReferenceValueTier[];
  /** Contrato canônico FIN-SAL-01 / FIN-CAP-01 / AUC-BID-04 (A14-02) */
  salariesEnabled?: boolean;
  ovrSalaryTiers?: OvrSalaryTier[];
  salaryCapEnabled?: boolean;
  salaryCapAmount?: number | null;
  salaryCapExceedAction?: SalaryCapExceedAction;
  minBidIncrement: number;
  minReservePerRemainingSlot: number;
  auctionLotTimerSeconds: number;
  auctionAntiSnipingWindowSec: number;
  auctionAntiSnipingExtensionSec: number;
  snapshotFingerprint: string;
}

export interface DraftRoomClub {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  orderIndex: number;
  managerId: string | null;
  managerName: string | null;
  initialBudget: number;
  remainingBudget: number;
  /** Saldo líquido livre (exposto na mesa do Leilão de Abertura — FIN-AUT-01, A14-08) */
  availableBalance?: number;
  /** Valor atualmente retido em escrow (exposto na mesa do Leilão de Abertura — FIN-ESC-01, A14-08) */
  escrowReserved?: number;
  /** Indica se o elenco pré-sorteado do clube foi mascarado server-side (FED-MEM-02, T05-02) */
  isRosterMasked?: boolean;
  isUserClub: boolean;
}

export type DraftTurnSlotStatus = "pending" | "active" | "picked" | "skipped";

export interface DraftTurnSlot {
  slotIndex: number;
  overallPickNumber: number;
  roundNumber: number;
  pickInRound: number;
  clubId: string;
  requiredCategory: PositionCategory | null;
  status: DraftTurnSlotStatus;
  pickId: string | null;
}

export type DraftPickSource =
  | "pre_allocated"
  | "manual_pick"
  | "auto_pick_shortlist"
  | "auto_pick_best"
  | "auto_pick_random"
  | "auction_win"
  | "balanced_draw";

export interface DraftPickRecord {
  id: string;
  federationId: string;
  sequence: number;
  overallPickNumber: number;
  roundNumber: number;
  clubId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  category: PositionCategory;
  overall: number;
  nationality: string;
  originalClub: string;
  source: DraftPickSource;
  pricePaid: number | null;
  pickedByName: string;
  pickedAtMs: number;
  configVersion: number;
}

export interface DraftOpeningAuctionBid {
  id: string;
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  bidderName: string;
  amount: number;
  createdAtMs: number;
  isInitialNomination: boolean;
}

export interface DraftOpeningAuctionLot {
  id: string;
  slotIndex: number;
  overallPickNumber: number;
  roundNumber: number;
  nominatedByClubId: string;
  playerId: string;
  playerName: string;
  playerPosition: string;
  category: PositionCategory;
  overall: number;
  nationality: string;
  originalClub: string;
  openingBid: number;
  currentBid: number;
  leadingClubId: string;
  minIncrement: number;
  endsAtMs: number;
  bids: DraftOpeningAuctionBid[];
}

export type DraftRoomAuditAction =
  | "room_initialized"
  | "room_started"
  | "room_paused"
  | "room_resumed"
  | "mode_changed"
  | "lobby_config_updated"
  | "pick_confirmed"
  | "auto_pick_executed"
  | "turn_skipped"
  | "auction_nominated"
  | "auction_bid_placed"
  | "auction_settled"
  | "balanced_rerolled"
  | "room_completed";

export interface DraftRoomAuditEntry {
  id: string;
  sequence: number;
  action: DraftRoomAuditAction;
  actorName: string;
  actorRole: "owner" | "admin" | "commissioner" | "member" | "system";
  summary: string;
  configVersion: number;
  timestampMs: number;
  ruleWarningsCount: number;
}

export interface DraftRoomState {
  federationId: string;
  federationName: string;
  seasonLabel: string;
  patchLabel: string;
  status: DraftRoomStatus;
  config: DraftRoomConfigSnapshot;
  clubs: DraftRoomClub[];
  pool: DraftPlayer[];
  preAllocations: DraftPreAllocation[];
  schedule: DraftTurnSlot[];
  currentSlotIndex: number;
  turnStartedAtMs: number | null;
  turnEndsAtMs: number | null;
  pausedRemainingMs: number | null;
  picks: DraftPickRecord[];
  activeAuction: DraftOpeningAuctionLot | null;
  balancedSimulation: DraftSimulationResult | null;
  rerollsUsed: number;
  shortlistsByClubId: Record<string, string[]>;
  auditLog: DraftRoomAuditEntry[];
  sequence: number;
  version: number;
}

export interface DraftRoomActor {
  name: string;
  role: "owner" | "admin" | "commissioner" | "member" | "system";
}

export interface DraftActionResult {
  ok: boolean;
  code?: string;
  messageKey?: string;
  state: DraftRoomState;
  validation?: DraftPickValidationResult;
  message: string;
}

export interface ClubDraftRoomSummary {
  club: DraftRoomClub;
  picks: DraftPickRecord[];
  totalPlayers: number;
  targetPlayers: number;
  remainingSlots: number;
  averageOvr: number;
  startingElevenAvgOvr: number;
  positionCounts: Record<PositionCategory, number>;
  positionTargets: Record<PositionCategory, number>;
  positionRemaining: Record<PositionCategory, number>;
  overallRuleCompliance: ClubOverallRuleCompliance[];
  allRulesSatisfied: boolean;
  maxAllowedBid: number;
}

export interface DraftRoomKpiSummary {
  totalScheduledSlots: number;
  completedSlots: number;
  skippedSlots: number;
  remainingSlots: number;
  progressPercent: number;
  currentRound: number;
  totalRounds: number;
  availablePoolCount: number;
  totalPoolCount: number;
  surplusProjected: number;
  activeClub: DraftRoomClub | null;
  activeSlot: DraftTurnSlot | null;
  ovrSpread: number;
  clubsCompliantCount: number;
  totalClubs: number;
}

export interface DraftRoomViewDescriptor {
  key: DraftRoomViewTab;
  label: string;
  shortLabel: string;
  description: string;
}

export const DRAFT_ROOM_VIEW_DESCRIPTORS: readonly DraftRoomViewDescriptor[] = [
  {
    key: "live",
    label: "Mesa ao Vivo",
    shortLabel: "Mesa",
    description:
      "Relógio do turno, pool de atletas PES 6 com validação em tempo real e fila de prioridades.",
  },
  {
    key: "board",
    label: "Quadro de Picks",
    shortLabel: "Quadro",
    description:
      "Matriz completa rodada × clube com ordem snake, seleções confirmadas e próximos turnos.",
  },
  {
    key: "rosters",
    label: "Elencos & Regras",
    shortLabel: "Elencos",
    description:
      "Comparativo de força média (OVR), cotas posicionais e faixas de Overall de cada clube.",
  },
  {
    key: "audit",
    label: "Auditoria & Snapshot",
    shortLabel: "Auditoria",
    description:
      "Snapshot imutável da configuração, seed reproduzível e log completo de cada decisão.",
  },
];

export const DRAFT_ROOM_STATUS_LABELS: Record<DraftRoomStatus, string> = {
  lobby: "Aguardando Abertura",
  live: "Draft ao Vivo",
  paused: "Timer Pausado",
  completed: "Draft Concluído",
};

export const DRAFT_PICK_SOURCE_LABELS: Record<DraftPickSource, string> = {
  pre_allocated: "Base Pré-Alocada",
  manual_pick: "Escolha Manual",
  auto_pick_shortlist: "Auto-pick (Fila)",
  auto_pick_best: "Auto-pick (Melhor OVR)",
  auto_pick_random: "Auto-pick (Aleatório)",
  auction_win: "Leilão de Abertura",
  balanced_draw: "Sorteio Balanceado",
};

export const POSITION_CATEGORY_ORDER: readonly PositionCategory[] = [
  "GK",
  "DEF",
  "MID",
  "FWD",
];

export const POSITION_CATEGORY_LABELS: Record<PositionCategory, string> = {
  GK: "Goleiros",
  DEF: "Defensores",
  MID: "Meio-Campistas",
  FWD: "Atacantes",
};

const CATEGORY_TO_COUNT_FIELD: Record<
  PositionCategory,
  keyof DraftPositionCounts
> = {
  GK: "goalkeepers",
  DEF: "defenders",
  MID: "midfielders",
  FWD: "forwards",
};

const DEFAULT_MIN_RESERVE_PER_SLOT = DEFAULT_FIXED_OPENING_BID;

/**
 * Resolve a política canônica de precificação do Leilão de Abertura a partir do snapshot da sala.
 * Regra: FIN-VAL-01, DRF-FIN-01 (A14-01) — sem qualquer tabela hardcoded oculta.
 */
export function resolveRoomOpeningBidPolicy(
  config: Pick<
    DraftRoomConfigSnapshot,
    | "openingBidMode"
    | "fixedOpeningBid"
    | "openingBidOvrPercent"
    | "ovrReferenceValueEnabled"
    | "ovrReferenceValueTiers"
    | "openingBidByOvrReference"
    | "minReservePerRemainingSlot"
  >,
): {
  policy: OpeningAuctionPricingPolicy;
  useOvrReferencePricing: boolean;
  effectiveFloorPerSlot: number;
} {
  const fixedFloor = Math.max(
    1,
    Math.trunc(
      config.fixedOpeningBid ??
        config.minReservePerRemainingSlot ??
        DEFAULT_MIN_RESERVE_PER_SLOT,
    ),
  );
  const tiers = config.ovrReferenceValueTiers ?? [];
  const hasActiveTable =
    config.ovrReferenceValueEnabled === true && tiers.length > 0;

  const requestedMode: OpeningBidMode =
    config.openingBidMode ??
    (config.openingBidByOvrReference && hasActiveTable
      ? "ovr_reference_pct"
      : "fixed");

  const useOvrReferencePricing =
    requestedMode === "ovr_reference_pct" && hasActiveTable;

  return {
    policy: {
      openingBidMode: useOvrReferencePricing ? "ovr_reference_pct" : "fixed",
      fixedOpeningBid: fixedFloor,
      openingBidOvrPercent:
        config.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT,
      ovrReferenceValueEnabled: hasActiveTable,
      ovrReferenceValueTiers: tiers,
    },
    useOvrReferencePricing,
    effectiveFloorPerSlot: useOvrReferencePricing ? 1 : fixedFloor,
  };
}

export function isDraftRoomViewTab(
  value: string | null | undefined,
): value is DraftRoomViewTab {
  return (
    value === "live" ||
    value === "board" ||
    value === "rosters" ||
    value === "audit"
  );
}

export interface PendingDraftRoomTabSelection {
  federationId: string;
  tab: DraftRoomViewTab;
  previousQueryTab: string | null;
}

/**
 * Resolve a aba ativa da Sala de Draft a partir da URL e de uma eventual
 * transição pendente. Quando não há `?tab` explícito na URL, drafts já
 * concluídos abrem no Quadro de Picks (`board`) e os demais na Mesa ao Vivo (`live`).
 */
export function resolveDraftRoomActiveTab(params: {
  federationId: string;
  liveQueryTab: string | null | undefined;
  pendingTab: PendingDraftRoomTabSelection | null;
  roomStatus: DraftRoomStatus | null;
  hasSchedule?: boolean;
}): DraftRoomViewTab {
  const {
    federationId,
    liveQueryTab,
    pendingTab,
    roomStatus,
    hasSchedule = true,
  } = params;
  const normalizedQueryTab = liveQueryTab ?? null;

  if (
    pendingTab &&
    pendingTab.federationId === federationId &&
    normalizedQueryTab === pendingTab.previousQueryTab
  ) {
    return pendingTab.tab;
  }

  if (isDraftRoomViewTab(normalizedQueryTab)) {
    return normalizedQueryTab;
  }

  if (roomStatus === "completed") {
    return hasSchedule ? "board" : "rosters";
  }

  return "live";
}

export function getTotalTargetPlayers(counts: DraftPositionCounts): number {
  return (
    counts.goalkeepers + counts.defenders + counts.midfielders + counts.forwards
  );
}

/**
 * Regra: FIN-VAL-01, DRF-FIN-01, FIN-LED-03 (A08-03, A14-01) — calcula o lance inicial
 * sem qualquer tabela hardcoded (`1M..14M` removida).
 * Quando `useOvrReference === true` e `ovrReferenceOptions` traz a tabela ativa da temporada,
 * aplica `openingBidOvrPercent` (`10..100`, default `50`) em BigInt (`half_up`) com mínimo `>= 1`.
 * Caso contrário, retorna estritamente o piso fixo `>= 1`.
 */
export function computeOpeningBidByOvr(
  overall: number,
  useOvrReference: boolean,
  minReservePerSlot: number = DEFAULT_MIN_RESERVE_PER_SLOT,
  ovrReferenceOptions?: {
    ovrReferenceValueEnabled?: boolean;
    ovrReferenceValueTiers?: readonly OvrReferenceValueTier[];
    openingBidOvrPercent?: number;
  },
): number {
  const safeFloor = Math.max(1, Math.trunc(minReservePerSlot));
  return computeOpeningAuctionBid(overall, {
    openingBidMode: useOvrReference ? "ovr_reference_pct" : "fixed",
    fixedOpeningBid: safeFloor,
    openingBidOvrPercent:
      ovrReferenceOptions?.openingBidOvrPercent ??
      DEFAULT_OPENING_BID_OVR_PERCENT,
    ovrReferenceValueEnabled:
      ovrReferenceOptions?.ovrReferenceValueEnabled ?? false,
    ovrReferenceValueTiers: ovrReferenceOptions?.ovrReferenceValueTiers,
  });
}

export function formatDraftCountdown(remainingMs: number): string {
  const safeSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatDraftCurrency(amount: number, symbol = "€"): string {
  return formatCompactCurrency(amount, symbol);
}

function getCategoryLabelSafe(raw: string | number | undefined): string {
  if (raw === "GK" || raw === "DEF" || raw === "MID" || raw === "FWD") {
    return POSITION_CATEGORY_LABELS[raw];
  }
  return String(raw ?? "");
}

function getStatusLabelSafe(raw: string | number | undefined): string {
  if (
    raw === "lobby" ||
    raw === "live" ||
    raw === "paused" ||
    raw === "completed"
  ) {
    return DRAFT_ROOM_STATUS_LABELS[raw];
  }
  return String(raw ?? "pausado");
}

/**
 * Traduz qualquer violação estruturada (`messageKey` + `params`) para pt-BR na UI,
 * mantendo o motor livre de textos soltos acoplados nos parâmetros.
 */
export function formatDraftRuleViolation(violation: DraftRuleViolation): {
  title: string;
  detail: string;
} {
  const p = violation.params;
  const currency =
    typeof p.currencySymbol === "string" ? p.currencySymbol : "€";

  switch (violation.messageKey) {
    case "draft.room.not_live":
      return {
        title: "Sala fora de andamento",
        detail: `O draft está no estado "${getStatusLabelSafe(p.status)}" e não aceita escolhas agora.`,
      };
    case "draft.room.club_not_in_room":
      return {
        title: "Clube não pertence a esta sala",
        detail: `O clube informado ("${String(p.clubId ?? "")}") não está autorizado nesta federação.`,
      };
    case "draft.room.not_club_turn":
      return {
        title: "Não é o turno deste clube",
        detail: `A vez atual pertence a ${String(p.activeClubName ?? "outro clube")} (Pick #${String(p.pickNumber ?? "?")}).`,
      };
    case "draft.room.player_not_in_pool":
      return {
        title: "Atleta fora da pool oficial",
        detail:
          "Este atleta não pertence ao snapshot oficial do Option File carregado para o draft.",
      };
    case "draft.room.player_already_drafted":
      return {
        title: "Atleta já escolhido",
        detail: `${String(p.playerName ?? "O atleta")} já foi vinculado a ${String(p.ownerClubName ?? "outro clube")}.`,
      };
    case "draft.room.player_invalid_position":
      return {
        title: "Posição PES 6 não reconhecida",
        detail: `A posição "${String(p.position ?? "")}" não mapeia para GK, DEF, MID ou FWD.`,
      };
    case "draft.room.squad_full":
      return {
        title: "Elenco completo no draft",
        detail: `O clube já atingiu o limite de ${String(p.limit ?? 0)} atletas definidos no regulamento.`,
      };
    case "draft.room.position_quota_full":
      return {
        title: `Cota de ${String(p.category ?? "")} preenchida`,
        detail: `O clube já completou ${String(p.current ?? 0)}/${String(p.limit ?? 0)} vagas para ${getCategoryLabelSafe(p.category)}.`,
      };
    case "draft.room.position_round_mismatch":
      return {
        title: `Rodada exclusiva de ${String(p.requiredCategory ?? "")}`,
        detail: `No modo Snake Posicional, a rodada ${String(p.roundNumber ?? 1)} exige um atleta de ${getCategoryLabelSafe(p.requiredCategory)} (recebido: ${String(p.actualCategory ?? "")}).`,
      };
    case "draft.room.overall_band_feasibility": {
      const hasBandRange =
        typeof p.blockingRuleMin === "number" &&
        typeof p.blockingRuleMax === "number";
      const hasBlockingCat =
        typeof p.blockingCategory === "string" && p.blockingCategory.length > 0;

      if (hasBandRange && hasBlockingCat) {
        return {
          title: `Bloqueia ${getCategoryLabelSafe(p.blockingCategory)} × OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)}`,
          detail: `Escolher este atleta impede seu clube de cumprir a faixa OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)} com as vagas restantes de ${getCategoryLabelSafe(p.blockingCategory)} na pool.`,
        };
      }
      if (hasBandRange) {
        return {
          title: `Inviabiliza faixa OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)}`,
          detail: `Escolher OVR ${String(p.playerOverall ?? 0)} impede seu clube de fechar a faixa obrigatória OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)} nas posições restantes.`,
        };
      }
      if (hasBlockingCat) {
        return {
          title: `Sem atletas disponíveis em ${getCategoryLabelSafe(p.blockingCategory)}`,
          detail: `Escolher este atleta deixaria seu clube sem atletas suficientes de ${getCategoryLabelSafe(p.blockingCategory)} na pool para fechar o elenco.`,
        };
      }
      if (typeof p.unmetSlots === "number" && p.unmetSlots > 0) {
        return {
          title: "Inviabiliza faixas obrigatórias de Overall",
          detail: `Escolher OVR ${String(p.playerOverall ?? 0)} deixa ${String(p.remainingSlots ?? 0)} vaga(s), insuficiente para cumprir ${String(p.unmetSlots)} cota(s) restante(s) das faixas de OVR.`,
        };
      }
      return {
        title: "Inviabiliza fechamento das cotas do clube",
        detail:
          "Escolher este atleta impediria seu clube de cumprir todas as cotas de posição e faixas de Overall com os atletas restantes na pool.",
      };
    }
    case "draft.room.global_feasibility": {
      const hasBandRange =
        typeof p.blockingRuleMin === "number" &&
        typeof p.blockingRuleMax === "number";
      const hasBlockingCat =
        typeof p.blockingCategory === "string" && p.blockingCategory.length > 0;

      if (hasBandRange && hasBlockingCat) {
        return {
          title: `Escassez global (${String(p.blockingCategory)} × OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)})`,
          detail: `Esta escolha esgota a margem compartilhada da pool: os demais clubes ficariam sem combinação válida de ${getCategoryLabelSafe(p.blockingCategory)} na faixa OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)}.`,
        };
      }
      if (hasBandRange) {
        return {
          title: `Escassez global na faixa OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)}`,
          detail: `Esta escolha esgota a margem compartilhada da sala e impediria outros clubes de fechar a faixa OVR ${String(p.blockingRuleMin)}–${String(p.blockingRuleMax)} nas vagas restantes.`,
        };
      }
      if (hasBlockingCat) {
        return {
          title: `Escassez global em ${getCategoryLabelSafe(p.blockingCategory)}`,
          detail: `Esta escolha esgota a margem compartilhada da pool em ${getCategoryLabelSafe(p.blockingCategory)}, impedindo outros clubes de fechar o elenco.`,
        };
      }
      return {
        title: "Inviabiliza fechamento global da sala",
        detail:
          "Esta escolha criaria um impasse na pool compartilhada, impedindo que todos os clubes fechem posições e faixas de OVR ao final do draft.",
      };
    }
    case "draft.room.auction_nomination_active":
      return {
        title: "Leilão de abertura em andamento",
        detail: `Aguarde a liquidação do lote de ${String(p.activePlayerName ?? "atleta atual")} antes de nomear o próximo jogador.`,
      };
    case "draft.room.auction_no_active_lot":
      return {
        title: "Nenhum atleta nomeado na mesa",
        detail:
          "Aguarde o clube da vez nomear um atleta para iniciar os lances.",
      };
    case "draft.room.auction_lot_expired":
      return {
        title: "Tempo do lote encerrado",
        detail:
          "O prazo oficial deste lote no servidor já terminou; aguarde a liquidação.",
      };
    case "draft.room.auction_invalid_amount":
      return {
        title: "Valor monetário inválido",
        detail:
          "Informe um valor inteiro positivo válido (sem frações ou centavos) para o lance.",
      };
    case "draft.room.auction_bid_too_low":
      return {
        title: "Lance abaixo do mínimo exigido",
        detail: `O lance mínimo permitido agora é ${formatDraftCurrency(Number(p.minRequired ?? 0), currency)}.`,
      };
    case "draft.room.auction_insufficient_budget":
      return {
        title: "Saldo insuficiente considerando reserva obrigatória",
        detail: `Teto máximo de lance para manter reserva real das vagas e faixas restantes: ${formatDraftCurrency(Number(p.maxAllowed ?? 0), currency)}.`,
      };
    case "draft.room.auction_room_budget_feasibility":
      return {
        title: "Esgota opções acessíveis na sala do leilão",
        detail:
          "Esta operação deixaria outro clube sem atletas financeiramente acessíveis para completar suas cotas obrigatórias de posição e OVR.",
      };
    case "draft.room.auction_salary_cap_exceeded":
      return {
        title: "Teto salarial da federação excedido",
        detail: `Com este atleta a folha projetada mínima chega a ${formatDraftCurrency(Number(p.projectedMinTotalSalary ?? 0), currency)}/rodada, acima do teto salarial de ${formatDraftCurrency(Number(p.salaryCapAmount ?? 0), currency)}/rodada.`,
      };
    case "draft.room.auction_unsupported_mode":
      return {
        title: "Ação exclusiva do Leilão de Abertura",
        detail:
          "Nomeações, lances e liquidações de lote só são permitidos quando a sala está no modo Leilão de Abertura.",
      };
    case "draft.room.auction_already_leading":
      return {
        title: "Seu clube já lidera o lote",
        detail: "Você já possui o maior lance confirmado neste atleta.",
      };
    case "draft.room.ovr_balance_advisory":
      return {
        title: "Alerta de equilíbrio de Overall",
        detail: `Com este reforço a diferença de OVR projetada chega a ${formatOvrAverage(Number(p.projectedSpread ?? 0))} (meta configurada: ${formatOvrAverage(Number(p.limit ?? 0))}).`,
      };
    default:
      return {
        title: "Regra do draft não atendida",
        detail: `Código de validação: ${violation.code}.`,
      };
  }
}

function getClubPicks(
  picks: readonly DraftPickRecord[],
  clubId: string,
): DraftPickRecord[] {
  return picks.filter((pick) => pick.clubId === clubId);
}

function countClubPositions(
  clubPicks: readonly DraftPickRecord[],
): Record<PositionCategory, number> {
  const counts: Record<PositionCategory, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };
  for (const pick of clubPicks) {
    counts[pick.category] += 1;
  }
  return counts;
}

function getPositionTarget(
  counts: DraftPositionCounts,
  category: PositionCategory,
): number {
  return counts[CATEGORY_TO_COUNT_FIELD[category]];
}

/**
 * Regra: FIN-SAL-01 / FIN-CAP-01 / DRF-FIN-01 (A14-02) — resolve o salário por rodada
 * de um atleta pela tabela `ovrSalaryTiers` do snapshot da sala.
 */
export function resolveDraftPlayerSalaryByOvr(
  overall: number,
  config: Pick<DraftRoomConfigSnapshot, "salariesEnabled" | "ovrSalaryTiers">,
): number {
  if (config.salariesEnabled === false) {
    return 0;
  }
  const tiers = config.ovrSalaryTiers;
  if (!tiers || tiers.length === 0) {
    return 0;
  }
  const intOvr = Math.trunc(overall);
  for (const tier of tiers) {
    if (intOvr >= tier.minOverall && intOvr <= tier.maxOverall) {
      return Number.isSafeInteger(tier.salaryPerRound) &&
        tier.salaryPerRound >= 0
        ? tier.salaryPerRound
        : 0;
    }
  }
  const sorted = [...tiers].sort((a, b) => a.minOverall - b.minOverall);
  const fallback = sorted[0];
  if (
    fallback &&
    Number.isSafeInteger(fallback.salaryPerRound) &&
    fallback.salaryPerRound >= 0
  ) {
    return fallback.salaryPerRound;
  }
  return 0;
}

/**
 * Regra: DRF-FIN-01 / FIN-CAP-01 (A14-02) — calcula a folha salarial atual projetada
 * por rodada de um clube na Sala de Draft.
 */
export function computeClubProjectedDraftPayroll(
  clubPicks: readonly DraftPickRecord[],
  config: Pick<DraftRoomConfigSnapshot, "salariesEnabled" | "ovrSalaryTiers">,
): number {
  if (config.salariesEnabled === false) {
    return 0;
  }
  let total = 0;
  for (const pick of clubPicks) {
    total += resolveDraftPlayerSalaryByOvr(pick.overall, config);
  }
  return total;
}

/**
 * Regra: FIN-CAP-01 / AUC-BID-04 / DRF-FIN-01 (A14-02) — valida teto salarial com ação
 * `block_signings` no Leilão de Abertura, garantindo que o teto comporte o elenco atual,
 * o atleta candidato e o menor salário da tabela para todas as vagas restantes do elenco.
 */
function evaluateOpeningAuctionSalaryCap(
  state: DraftRoomState,
  clubPicks: readonly DraftPickRecord[],
  candidateOverall: number,
  totalTarget: number,
): DraftRuleViolation | null {
  if (state.config.draftMode !== "opening_auction") {
    return null;
  }
  if (
    state.config.salariesEnabled === false ||
    state.config.salaryCapEnabled !== true ||
    state.config.salaryCapExceedAction !== "block_signings"
  ) {
    return null;
  }
  const salaryCapAmount = state.config.salaryCapAmount;
  const tiers = state.config.ovrSalaryTiers;
  if (
    typeof salaryCapAmount !== "number" ||
    !Number.isSafeInteger(salaryCapAmount) ||
    salaryCapAmount <= 0 ||
    !tiers ||
    tiers.length === 0
  ) {
    return null;
  }

  const currentPayroll = computeClubProjectedDraftPayroll(
    clubPicks,
    state.config,
  );
  const candidateSalary = resolveDraftPlayerSalaryByOvr(
    candidateOverall,
    state.config,
  );
  const remainingSlotsAfter = Math.max(0, totalTarget - (clubPicks.length + 1));
  let minTierSalary = Number.POSITIVE_INFINITY;
  for (const tier of tiers) {
    if (
      Number.isSafeInteger(tier.salaryPerRound) &&
      tier.salaryPerRound >= 0 &&
      tier.salaryPerRound < minTierSalary
    ) {
      minTierSalary = tier.salaryPerRound;
    }
  }
  const safeMinTierSalary = Number.isFinite(minTierSalary) ? minTierSalary : 0;
  const projectedMinTotalSalary =
    currentPayroll + candidateSalary + remainingSlotsAfter * safeMinTierSalary;

  if (
    currentPayroll + candidateSalary > salaryCapAmount ||
    projectedMinTotalSalary > salaryCapAmount
  ) {
    return {
      code: "DRAFT_AUCTION_SALARY_CAP_EXCEEDED",
      severity: "error",
      messageKey: "draft.room.auction_salary_cap_exceeded",
      params: {
        currentPayroll,
        candidateSalary,
        projectedMinTotalSalary,
        remainingSlotsAfter,
        salaryCapAmount,
        currencySymbol: state.config.currencySymbol,
      },
      path: "club.salaryCap",
    };
  }
  return null;
}

/**
 * Regra: DRF-CFG-01 (T01-10) — aviso consultivo não-bloqueante de equilíbrio de OVR,
 * aplicado simetricamente tanto em picks/nomeações (`validateDraftPick`) quanto em
 * lances competitivos (`validateOpeningAuctionBid`).
 */
function evaluateOvrBalanceAdvisory(
  state: DraftRoomState,
  clubId: string,
  clubPicks: readonly DraftPickRecord[],
  candidateOverall: number,
): DraftRuleViolation | null {
  if (
    !state.config.balanceOvrEnabled ||
    clubPicks.length < 2 ||
    state.clubs.length < 2
  ) {
    return null;
  }

  const projectedAvg =
    (clubPicks.reduce((sum, item) => sum + item.overall, 0) +
      candidateOverall) /
    (clubPicks.length + 1);
  const otherAvgs = state.clubs
    .filter((other) => other.id !== clubId)
    .map((other) => {
      const otherPicks = getClubPicks(state.picks, other.id);
      if (otherPicks.length === 0) return null;
      return (
        otherPicks.reduce((sum, item) => sum + item.overall, 0) /
        otherPicks.length
      );
    })
    .filter((value): value is number => value !== null);

  if (otherAvgs.length === 0) {
    return null;
  }

  const minOther = Math.min(...otherAvgs);
  const projectedSpread = Math.max(0, projectedAvg - minOther);
  const limit = state.config.maxOvrSpreadTenths / 10;
  if (projectedSpread > limit) {
    return {
      code: "DRAFT_OVR_BALANCE_ADVISORY",
      severity: "warning",
      messageKey: "draft.room.ovr_balance_advisory",
      params: {
        projectedSpread: Number(projectedSpread.toFixed(2)),
        limit: Number(limit.toFixed(2)),
      },
      path: "balanceOvr",
    };
  }
  return null;
}

function evaluateOverallRulesCompliance(
  overalls: readonly number[],
  rules: readonly DraftOverallRule[],
): ClubOverallRuleCompliance[] {
  return rules.map((rule) => {
    const actual = overalls.filter(
      (ovr) => ovr >= rule.range.min && ovr <= rule.range.max,
    ).length;
    return {
      ruleId: rule.id,
      min: rule.range.min,
      max: rule.range.max,
      required: rule.quantity,
      actual,
      satisfied: actual >= rule.quantity,
    };
  });
}

/**
 * Calcula quantas vagas futuras ainda são obrigatoriamente necessárias para satisfazer
 * todas as faixas de Overall configuradas, agrupando faixas sobrepostas por componentes
 * conexos para ser exato em faixas disjuntas e conservador em sobreposições.
 */
function countRequiredRemainingOverallSlots(
  projectedOveralls: readonly number[],
  rules: readonly DraftOverallRule[],
): number {
  if (rules.length === 0) return 0;
  const compliance = evaluateOverallRulesCompliance(projectedOveralls, rules);
  const visited = new Set<number>();
  let totalMinRequired = 0;

  for (let i = 0; i < rules.length; i += 1) {
    if (visited.has(i)) continue;
    const queue = [i];
    visited.add(i);
    let componentMaxDeficit = 0;

    while (queue.length > 0) {
      const idx = queue.shift()!;
      const rule = rules[idx]!;
      const item = compliance[idx]!;
      componentMaxDeficit = Math.max(
        componentMaxDeficit,
        Math.max(0, item.required - item.actual),
      );

      for (let j = 0; j < rules.length; j += 1) {
        if (visited.has(j)) continue;
        const other = rules[j]!;
        if (
          rule.range.min <= other.range.max &&
          other.range.min <= rule.range.max
        ) {
          visited.add(j);
          queue.push(j);
        }
      }
    }

    totalMinRequired += componentMaxDeficit;
  }

  return totalMinRequired;
}

/**
 * Gera a matriz determinística de turnos (Snake, Snake Posicional ou Nomeação de Leilão),
 * pulando automaticamente vagas já cobertas por pré-alocações daquele clube.
 */
export function buildDraftTurnSchedule(params: {
  clubs: readonly DraftRoomClub[];
  draftMode: DraftMode;
  positionCounts: DraftPositionCounts;
  preAllocations: readonly DraftPickRecord[];
}): DraftTurnSlot[] {
  const { clubs, draftMode, positionCounts, preAllocations } = params;
  if (clubs.length === 0) return [];

  const totalTargetPerClub = getTotalTargetPlayers(positionCounts);

  const preCountByClub = new Map<string, number>();
  const preCategoryByClub = new Map<string, Record<PositionCategory, number>>();
  for (const club of clubs) {
    preCountByClub.set(club.id, 0);
    preCategoryByClub.set(club.id, { GK: 0, DEF: 0, MID: 0, FWD: 0 });
  }
  for (const pre of preAllocations) {
    preCountByClub.set(pre.clubId, (preCountByClub.get(pre.clubId) ?? 0) + 1);
    const catMap = preCategoryByClub.get(pre.clubId);
    if (catMap) {
      catMap[pre.category] += 1;
    }
  }

  const schedule: DraftTurnSlot[] = [];
  let overallPickNumber = 1;

  if (draftMode === "position_snake") {
    let roundNumber = 1;
    for (const category of POSITION_CATEGORY_ORDER) {
      const categoryRounds = getPositionTarget(positionCounts, category);
      for (let r = 0; r < categoryRounds; r += 1) {
        const isReversed = roundNumber % 2 === 0;
        const orderedClubs = isReversed ? [...clubs].reverse() : [...clubs];
        let pickInRound = 1;

        for (const club of orderedClubs) {
          const catCounts = preCategoryByClub.get(club.id);
          const remainingPre = catCounts?.[category] ?? 0;
          if (remainingPre > 0 && catCounts) {
            catCounts[category] = remainingPre - 1;
            continue;
          }

          schedule.push({
            slotIndex: schedule.length,
            overallPickNumber,
            roundNumber,
            pickInRound,
            clubId: club.id,
            requiredCategory: category,
            status: "pending",
            pickId: null,
          });
          overallPickNumber += 1;
          pickInRound += 1;
        }
        roundNumber += 1;
      }
    }
    return schedule;
  }

  const useSnakeReversal = draftMode !== "opening_auction";
  for (let round = 1; round <= totalTargetPerClub; round += 1) {
    const isReversed = useSnakeReversal && round % 2 === 0;
    const orderedClubs = isReversed ? [...clubs].reverse() : [...clubs];
    let pickInRound = 1;

    for (const club of orderedClubs) {
      const remainingPre = preCountByClub.get(club.id) ?? 0;
      if (remainingPre > 0) {
        preCountByClub.set(club.id, remainingPre - 1);
        continue;
      }

      schedule.push({
        slotIndex: schedule.length,
        overallPickNumber,
        roundNumber: round,
        pickInRound,
        clubId: club.id,
        requiredCategory: null,
        status: "pending",
        pickId: null,
      });
      overallPickNumber += 1;
      pickInRound += 1;
    }
  }

  return schedule;
}

/**
 * Calcula cotas posicionais e faixas de OVR garantidamente factíveis para cenários
 * de catálogo onde o pool tem tamanho fixo.
 */
export function deriveFeasibleCatalogDraftRules(
  clubsCount: number,
  pool: readonly DraftPlayer[],
): {
  positionCounts: DraftPositionCounts;
  overallRules: DraftOverallRule[];
} {
  const safeClubs = Math.max(2, clubsCount);
  const byCategory: Record<PositionCategory, number> = {
    GK: 0,
    DEF: 0,
    MID: 0,
    FWD: 0,
  };
  for (const player of pool) {
    const cat = resolveDraftPositionCategory(player.position);
    if (cat) byCategory[cat] += 1;
  }

  const targetPreset: DraftPositionCounts =
    safeClubs <= 8
      ? { goalkeepers: 2, defenders: 5, midfielders: 6, forwards: 3 }
      : { goalkeepers: 1, defenders: 4, midfielders: 4, forwards: 2 };

  const positionCounts: DraftPositionCounts = {
    goalkeepers: Math.max(
      1,
      Math.min(targetPreset.goalkeepers, Math.floor(byCategory.GK / safeClubs)),
    ),
    defenders: Math.max(
      1,
      Math.min(targetPreset.defenders, Math.floor(byCategory.DEF / safeClubs)),
    ),
    midfielders: Math.max(
      1,
      Math.min(
        targetPreset.midfielders,
        Math.floor(byCategory.MID / safeClubs),
      ),
    ),
    forwards: Math.max(
      1,
      Math.min(targetPreset.forwards, Math.floor(byCategory.FWD / safeClubs)),
    ),
  };

  const totalTarget = getTotalTargetPlayers(positionCounts);

  // Regra: SQD-OVR-01, Premissa #10 (T01-09) — sem piso fixo 70; adapta faixas sobre 1..99 reais da pool
  const validOveralls = pool
    .filter((player) => resolveDraftPositionCategory(player.position) !== null)
    .map((player) => Math.min(MAX_OVR, Math.max(MIN_OVR, Math.trunc(player.overall))))
    .sort((a, b) => a - b);

  const minPoolOvr = validOveralls[0] ?? MIN_OVR;
  const maxPoolOvr = validOveralls[validOveralls.length - 1] ?? MAX_OVR;

  let bandTemplates: Array<{
    id: string;
    min: number;
    max: number;
    desired: number;
  }>;

  if (maxPoolOvr >= 75) {
    const lowFloor = minPoolOvr < 70 ? minPoolOvr : 70;
    bandTemplates = [
      { id: "ovr-elite", min: 90, max: MAX_OVR, desired: safeClubs <= 8 ? 2 : 1 },
      { id: "ovr-great", min: 85, max: 89, desired: safeClubs <= 8 ? 3 : 2 },
      { id: "ovr-good", min: 80, max: 84, desired: safeClubs <= 8 ? 3 : 2 },
      { id: "ovr-common", min: lowFloor, max: 79, desired: safeClubs <= 8 ? 4 : 3 },
    ];
  } else if (validOveralls.length > 0 && maxPoolOvr > minPoolOvr) {
    // Pool customizada abaixo de 75 OVR (ex.: liga amadora 40..68): gera faixas disjuntas por quantis reais
    const q75 = validOveralls[Math.floor(validOveralls.length * 0.75)]!;
    const q40 = validOveralls[Math.floor(validOveralls.length * 0.4)]!;
    const rawBands: Array<{ id: string; min: number; max: number; desired: number }> = [];
    if (q75 > q40 && q40 > minPoolOvr) {
      rawBands.push(
        { id: "ovr-tier-high", min: q75, max: maxPoolOvr, desired: safeClubs <= 8 ? 2 : 1 },
        { id: "ovr-tier-mid", min: q40, max: q75 - 1, desired: safeClubs <= 8 ? 3 : 2 },
        { id: "ovr-tier-base", min: minPoolOvr, max: q40 - 1, desired: safeClubs <= 8 ? 3 : 2 },
      );
    } else {
      const split = Math.max(minPoolOvr + 1, Math.ceil((minPoolOvr + maxPoolOvr) / 2));
      rawBands.push(
        { id: "ovr-tier-high", min: split, max: maxPoolOvr, desired: safeClubs <= 8 ? 2 : 1 },
        { id: "ovr-tier-base", min: minPoolOvr, max: split - 1, desired: safeClubs <= 8 ? 3 : 2 },
      );
    }
    bandTemplates = rawBands.filter((b) => b.min <= b.max);
  } else {
    bandTemplates = [];
  }

  const overallRules: DraftOverallRule[] = [];
  let assignedBandSlots = 0;
  for (const band of bandTemplates) {
    const supply = pool.filter(
      (player) => player.overall >= band.min && player.overall <= band.max,
    ).length;
    const maxFeasible = Math.floor(supply / safeClubs);
    const remainingCapacity = Math.max(0, totalTarget - 1 - assignedBandSlots);
    const quantity = Math.min(band.desired, maxFeasible, remainingCapacity);
    if (quantity > 0) {
      overallRules.push({
        id: band.id,
        range: { min: band.min, max: band.max },
        quantity,
      });
      assignedBandSlots += quantity;
    }
  }

  // Garante viabilidade conjunta (Posição × Faixas de OVR) na pool inicial
  const feasibilityPool: FeasibilityPlayerInput[] = [];
  for (const player of pool) {
    const cat = resolveDraftPositionCategory(player.position);
    if (!cat) continue;
    feasibilityPool.push({
      id: player.id,
      category: cat,
      overall: player.overall,
    });
  }

  const evaluateRulesJointFeasibility = (
    candidateRules: readonly DraftOverallRule[],
  ) => {
    const clubDemands: FeasibilityClubDemand[] = Array.from(
      { length: safeClubs },
      (_, idx) => ({
        clubId: `catalog-club-${idx + 1}`,
        remainingPositions: {
          GK: positionCounts.goalkeepers,
          DEF: positionCounts.defenders,
          MID: positionCounts.midfielders,
          FWD: positionCounts.forwards,
        },
        remainingOverallRules: Object.fromEntries(
          candidateRules.map((rule) => [rule.id, rule.quantity]),
        ),
        remainingSlots: totalTarget,
      }),
    );

    return checkInitialDraftSetupFeasibility({
      availablePool: feasibilityPool,
      clubs: clubDemands,
      overallRules: candidateRules,
    });
  };

  let guard = 0;
  while (overallRules.length > 0 && guard < 32) {
    const check = evaluateRulesJointFeasibility(overallRules);
    if (check.feasible) break;
    guard += 1;

    // Prioriza reduzir a regra efetivamente apontada pelo solver como gargalo
    let culpritIdx = check.blockingRule
      ? overallRules.findIndex((rule) => rule.id === check.blockingRule?.id)
      : -1;
    if (culpritIdx === -1) {
      culpritIdx = overallRules.length - 1;
      let smallestSlack = Number.POSITIVE_INFINITY;
      for (let i = 0; i < overallRules.length; i += 1) {
        const rule = overallRules[i]!;
        const supply = feasibilityPool.filter(
          (p) => p.overall >= rule.range.min && p.overall <= rule.range.max,
        ).length;
        const slack = supply - rule.quantity * safeClubs;
        if (slack < smallestSlack) {
          smallestSlack = slack;
          culpritIdx = i;
        }
      }
    }
    const target = overallRules[culpritIdx]!;
    if (target.quantity > 1) {
      overallRules[culpritIdx] = { ...target, quantity: target.quantity - 1 };
    } else {
      overallRules.splice(culpritIdx, 1);
    }
  }

  return { positionCounts, overallRules };
}

const feasibilityEvaluatorCache = new WeakMap<
  DraftRoomState,
  DraftFeasibilityEvaluator
>();

const seededWitnessCache = new WeakMap<
  DraftRoomState,
  DraftFeasibilityWitness
>();

/**
 * Constrói (e memoriza por referência imutável de estado) o avaliador puro de
 * viabilidade conjunta `Posição × Faixas de OVR × Reserva Financeira` da sala.
 */
export function getDraftRoomFeasibilityEvaluator(
  state: DraftRoomState,
): DraftFeasibilityEvaluator {
  const cached = feasibilityEvaluatorCache.get(state);
  if (cached) return cached;

  const draftedIds = new Set(state.picks.map((pick) => pick.playerId));
  const { policy: pricingPolicy } = resolveRoomOpeningBidPolicy(state.config);
  const availablePool: FeasibilityPlayerInput[] = [];
  for (const player of state.pool) {
    if (draftedIds.has(player.id)) continue;
    const category = resolveDraftPositionCategory(player.position);
    if (!category) continue;
    availablePool.push({
      id: player.id,
      category,
      overall: player.overall,
      openingBid: computeOpeningAuctionBid(player.overall, pricingPolicy),
    });
  }

  const totalTarget = getTotalTargetPlayers(state.config.positionCounts);
  const clubDemands: FeasibilityClubDemand[] = state.clubs.map((club) => {
    const picks = getClubPicks(state.picks, club.id);
    const posCounts = countClubPositions(picks);
    const overalls = picks.map((p) => p.overall);
    const compliance = evaluateOverallRulesCompliance(
      overalls,
      state.config.overallRules,
    );

    const remainingPositions: Record<PositionCategory, number> = {
      GK: Math.max(0, state.config.positionCounts.goalkeepers - posCounts.GK),
      DEF: Math.max(0, state.config.positionCounts.defenders - posCounts.DEF),
      MID: Math.max(0, state.config.positionCounts.midfielders - posCounts.MID),
      FWD: Math.max(0, state.config.positionCounts.forwards - posCounts.FWD),
    };

    const remainingOverallRules: Record<string, number> = {};
    for (const item of compliance) {
      remainingOverallRules[item.ruleId] = Math.max(
        0,
        item.required - item.actual,
      );
    }

    return {
      clubId: club.id,
      remainingPositions,
      remainingOverallRules,
      remainingSlots: Math.max(0, totalTarget - picks.length),
    };
  });

  const evaluator = createDraftFeasibilityEvaluator({
    availablePool,
    clubs: clubDemands,
    overallRules: state.config.overallRules,
    seededWitness: seededWitnessCache.get(state) ?? null,
  });

  feasibilityEvaluatorCache.set(state, evaluator);
  return evaluator;
}

function buildBudgetsMap(state: DraftRoomState): Map<string, number> {
  return new Map(state.clubs.map((c) => [c.id, c.remainingBudget]));
}

export function computeClubMaxAllowedBid(
  state: DraftRoomState,
  club: DraftRoomClub,
  clubPicksCount: number,
  candidatePlayer?: FeasibilityPlayerInput,
): number {
  const totalTarget = getTotalTargetPlayers(state.config.positionCounts);
  if (clubPicksCount >= totalTarget) {
    return 0;
  }
  const remainingAfterThisPick = Math.max(
    0,
    totalTarget - (clubPicksCount + 1),
  );
  const { useOvrReferencePricing, effectiveFloorPerSlot } =
    resolveRoomOpeningBidPolicy(state.config);
  const flatReserve = remainingAfterThisPick * effectiveFloorPerSlot;

  if (
    state.config.draftMode !== "opening_auction" ||
    !useOvrReferencePricing ||
    remainingAfterThisPick === 0
  ) {
    return Math.max(0, club.remainingBudget - flatReserve);
  }

  const evaluator = getDraftRoomFeasibilityEvaluator(state);
  const dynamicReserve = candidatePlayer
    ? evaluator.computeClubMinReserveAfterPick(
        club.id,
        candidatePlayer,
        effectiveFloorPerSlot,
      )
    : evaluator.computeClubMinReserveAfterOneBestSlot(
        club.id,
        effectiveFloorPerSlot,
      );

  const effectiveReserve = Math.max(flatReserve, dynamicReserve ?? flatReserve);
  return Math.max(0, club.remainingBudget - effectiveReserve);
}

/**
 * Resolve o slot relevante de validação posicional para o clube:
 * - Durante turno real (`ignoreTurnCheck: false`): usa o `activeSlot`.
 * - Em simulação antecipada (`ignoreTurnCheck: true`): usa o próximo slot `active | pending`
 *   pertencente ao próprio `clubId`, evitando falso negativo quando outro clube ainda
 *   encerra a rodada posicional anterior.
 */
function resolveSlotForPositionValidation(
  state: DraftRoomState,
  clubId: string,
  ignoreTurnCheck: boolean,
): DraftTurnSlot | null {
  if (!ignoreTurnCheck) {
    return state.schedule[state.currentSlotIndex] ?? null;
  }
  return (
    state.schedule.find(
      (slot) =>
        slot.clubId === clubId &&
        (slot.status === "active" || slot.status === "pending"),
    ) ?? null
  );
}

/**
 * Avalia TODAS as regras de negócio de uma escolha (ou nomeação) no Draft de forma
 * pura e determinística, devolvendo TODAS as violações e avisos (nunca para na primeira).
 */
export function validateDraftPick(
  state: DraftRoomState,
  input: {
    clubId: string;
    playerId: string;
    nowMs: number;
    ignoreTurnCheck?: boolean;
    ignoreRoomStatus?: boolean;
  },
): DraftPickValidationResult {
  const {
    clubId,
    playerId,
    nowMs,
    ignoreTurnCheck = false,
    ignoreRoomStatus = false,
  } = input;
  const violations: DraftRuleViolation[] = [];

  // 1. Estado da sala
  if (!ignoreRoomStatus && state.status !== "live") {
    violations.push({
      code: "DRAFT_ROOM_NOT_LIVE",
      severity: "error",
      messageKey: "draft.room.not_live",
      params: { status: state.status },
      path: "status",
    });
  }

  // 2. Autorização multi-tenant / pertencimento do clube na sala
  const club = state.clubs.find((c) => c.id === clubId) ?? null;
  if (!club) {
    violations.push({
      code: "DRAFT_CLUB_NOT_IN_ROOM",
      severity: "error",
      messageKey: "draft.room.club_not_in_room",
      params: { clubId, federationId: state.federationId },
      path: "clubId",
    });
  }

  // 3. Turno atual (exceto simulação dryRun quando solicitado)
  const activeSlot = state.schedule[state.currentSlotIndex] ?? null;
  if (!ignoreTurnCheck) {
    if (
      !activeSlot ||
      activeSlot.status !== "active" ||
      activeSlot.clubId !== clubId
    ) {
      const activeClub = activeSlot
        ? state.clubs.find((c) => c.id === activeSlot.clubId)
        : null;
      violations.push({
        code: "DRAFT_NOT_CLUB_TURN",
        severity: "error",
        messageKey: "draft.room.not_club_turn",
        params: {
          activeClubId: activeSlot?.clubId ?? "",
          activeClubName: activeClub?.name ?? "",
          pickNumber: activeSlot?.overallPickNumber ?? 0,
        },
        path: "turn",
      });
    }
  }

  // 4. Leilão de abertura: não pode nomear enquanto houver lote aberto
  if (
    state.config.draftMode === "opening_auction" &&
    state.activeAuction !== null
  ) {
    violations.push({
      code: "DRAFT_AUCTION_NOMINATION_ACTIVE",
      severity: "error",
      messageKey: "draft.room.auction_nomination_active",
      params: { activePlayerName: state.activeAuction.playerName },
      path: "activeAuction",
    });
  }

  // 5. Existência na pool e disponibilidade
  const player =
    state.pool.find((candidate) => candidate.id === playerId) ?? null;
  if (!player) {
    violations.push({
      code: "DRAFT_PLAYER_NOT_IN_POOL",
      severity: "error",
      messageKey: "draft.room.player_not_in_pool",
      params: { playerId },
      path: "playerId",
    });
  }

  const existingPick =
    state.picks.find((pick) => pick.playerId === playerId) ?? null;
  if (existingPick) {
    const ownerClub = state.clubs.find((c) => c.id === existingPick.clubId);
    violations.push({
      code: "DRAFT_PLAYER_ALREADY_DRAFTED",
      severity: "error",
      messageKey: "draft.room.player_already_drafted",
      params: {
        playerId,
        playerName: existingPick.playerName,
        ownerClubId: existingPick.clubId,
        ownerClubName: ownerClub?.name ?? existingPick.clubId,
      },
      path: "playerId",
    });
  }

  const category = player
    ? resolveDraftPositionCategory(player.position)
    : null;
  if (player && category === null) {
    violations.push({
      code: "DRAFT_PLAYER_INVALID_POSITION",
      severity: "error",
      messageKey: "draft.room.player_invalid_position",
      params: { playerId: player.id, position: player.position },
      path: "player.position",
    });
  }

  // 6. Limite total do elenco, cota posicional, rodada posicional, faixas de OVR e saldo
  if (club) {
    const clubPicks = getClubPicks(state.picks, club.id);
    const totalTarget = getTotalTargetPlayers(state.config.positionCounts);

    if (clubPicks.length >= totalTarget) {
      violations.push({
        code: "DRAFT_SQUAD_FULL",
        severity: "error",
        messageKey: "draft.room.squad_full",
        params: { current: clubPicks.length, limit: totalTarget },
        path: "club.squad",
      });
    }

    if (player && category) {
      // Regra: DRF-QUO-01
      const posCounts = countClubPositions(clubPicks);
      const posLimit = getPositionTarget(state.config.positionCounts, category);

      if (posCounts[category] >= posLimit) {
        violations.push({
          code: "DRAFT_POSITION_QUOTA_FULL",
          severity: "error",
          messageKey: "draft.room.position_quota_full",
          params: {
            category,
            current: posCounts[category],
            limit: posLimit,
          },
          path: `positionCounts.${category}`,
        });
      }

      // Validação de rodada posicional (Snake Posicional) usando o slot correto do clube
      const positionSlot = resolveSlotForPositionValidation(
        state,
        club.id,
        ignoreTurnCheck,
      );
      if (
        state.config.draftMode === "position_snake" &&
        positionSlot?.requiredCategory &&
        positionSlot.requiredCategory !== category
      ) {
        violations.push({
          code: "DRAFT_POSITION_ROUND_MISMATCH",
          severity: "error",
          messageKey: "draft.room.position_round_mismatch",
          params: {
            roundNumber: positionSlot.roundNumber,
            requiredCategory: positionSlot.requiredCategory,
            actualCategory: category,
          },
          path: "slot.requiredCategory",
        });
      }

      // Viabilidade matemática das faixas obrigatórias de Overall (escalar + conjunta Posição × OVR local e global)
      let pushedClubOverallViolation = false;
      if (
        state.config.overallRules.length > 0 &&
        clubPicks.length < totalTarget
      ) {
        const projectedOveralls = [
          ...clubPicks.map((item) => item.overall),
          player.overall,
        ];
        const remainingAfter = Math.max(
          0,
          totalTarget - projectedOveralls.length,
        );
        const unmetSlots = countRequiredRemainingOverallSlots(
          projectedOveralls,
          state.config.overallRules,
        );
        if (unmetSlots > remainingAfter) {
          pushedClubOverallViolation = true;
          violations.push({
            code: "DRAFT_OVERALL_BAND_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.overall_band_feasibility",
            params: {
              playerOverall: player.overall,
              remainingSlots: remainingAfter,
              unmetSlots,
            },
            path: "overallRules",
          });
        }
      }

      // Regra: DRF-OVR-01, DRF-VIA-01, FIN-VAL-01
      const {
        policy: pricingPolicy,
        useOvrReferencePricing,
        effectiveFloorPerSlot,
      } = resolveRoomOpeningBidPolicy(state.config);
      const openingBid = computeOpeningAuctionBid(
        player.overall,
        pricingPolicy,
      );
      const feasibilityPlayer: FeasibilityPlayerInput = {
        id: player.id,
        category,
        overall: player.overall,
        openingBid,
      };

      if (
        !existingPick &&
        clubPicks.length < totalTarget &&
        posCounts[category] < posLimit
      ) {
        const evaluator = getDraftRoomFeasibilityEvaluator(state);
        const feasibility = evaluator.checkHypotheticalPick(
          club.id,
          feasibilityPlayer,
        );

        if (!feasibility.clubFeasible) {
          if (!pushedClubOverallViolation) {
            const params: Record<string, string | number> = {
              playerOverall: player.overall,
              remainingSlots: Math.max(0, totalTarget - (clubPicks.length + 1)),
            };
            if (feasibility.clubBlockingCategory) {
              params.blockingCategory = feasibility.clubBlockingCategory;
            }
            if (feasibility.clubBlockingRule) {
              params.blockingRuleMin = feasibility.clubBlockingRule.range.min;
              params.blockingRuleMax = feasibility.clubBlockingRule.range.max;
            }
            violations.push({
              code: "DRAFT_OVERALL_BAND_FEASIBILITY",
              severity: "error",
              messageKey: "draft.room.overall_band_feasibility",
              params,
              path: "overallRules",
            });
          }
        } else if (
          !feasibility.roomFeasible &&
          evaluator.isCurrentStateFeasible()
        ) {
          const params: Record<string, string | number> = {
            playerOverall: player.overall,
          };
          if (feasibility.roomBlockingCategory) {
            params.blockingCategory = feasibility.roomBlockingCategory;
          }
          if (feasibility.roomBlockingRule) {
            params.blockingRuleMin = feasibility.roomBlockingRule.range.min;
            params.blockingRuleMax = feasibility.roomBlockingRule.range.max;
          }
          violations.push({
            code: "DRAFT_ROOM_GLOBAL_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.global_feasibility",
            params,
            path: "room.feasibility",
          });
        }
      }

      // Leilão de abertura: clube precisa ter saldo para o lance inicial + reserva real das vagas restantes
      if (
        state.config.draftMode === "opening_auction" &&
        !existingPick &&
        clubPicks.length < totalTarget &&
        posCounts[category] < posLimit
      ) {
        const evaluator = getDraftRoomFeasibilityEvaluator(state);
        const budgetCheck = evaluator.checkAuctionBudgetAfterWin({
          clubId: club.id,
          player: feasibilityPlayer,
          bidAmount: openingBid,
          budgetsByClubId: buildBudgetsMap(state),
          minReservePerSlot: effectiveFloorPerSlot,
          useOvrReferenceOpeningBid: useOvrReferencePricing,
        });
        if (!budgetCheck.clubAffordable) {
          violations.push({
            code: "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
            severity: "error",
            messageKey: "draft.room.auction_insufficient_budget",
            params: {
              openingBid,
              maxAllowed: budgetCheck.maxAllowedBid,
              currencySymbol: state.config.currencySymbol,
            },
            path: "club.remainingBudget",
          });
        } else if (!budgetCheck.roomAffordable) {
          violations.push({
            code: "DRAFT_AUCTION_ROOM_BUDGET_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.auction_room_budget_feasibility",
            params: {
              openingBid,
              currencySymbol: state.config.currencySymbol,
            },
            path: "room.budgetFeasibility",
          });
        }
      }

      // Regra: FIN-CAP-01 / AUC-BID-04 (A14-02) — bloqueia nomeação se estourar teto salarial (`block_signings`)
      if (
        state.config.draftMode === "opening_auction" &&
        !existingPick &&
        clubPicks.length < totalTarget
      ) {
        const salaryCapViolation = evaluateOpeningAuctionSalaryCap(
          state,
          clubPicks,
          player.overall,
          totalTarget,
        );
        if (salaryCapViolation) {
          violations.push(salaryCapViolation);
        }
      }

      // Aviso consultivo (não bloqueante) de equilíbrio de Overall (DRF-CFG-01, T01-10)
      const balanceAdvisory = evaluateOvrBalanceAdvisory(
        state,
        club.id,
        clubPicks,
        player.overall,
      );
      if (balanceAdvisory) {
        violations.push(balanceAdvisory);
      }
    }
  }

  const errors = violations.filter((item) => item.severity === "error");
  const warnings = violations.filter((item) => item.severity === "warning");

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    violations,
    configVersion: state.config.configVersion,
    evaluatedAtMs: nowMs,
  };
}

/**
 * Valida um lance no modo Leilão de Abertura retornando TODAS as violações
 * (incluindo prazo oficial `nowMs >= lot.endsAtMs`, inteiro seguro e pertencimento do clube).
 */
export function validateOpeningAuctionBid(
  state: DraftRoomState,
  input: {
    clubId: string;
    amount: number;
    nowMs: number;
  },
): DraftPickValidationResult {
  const { clubId, amount, nowMs } = input;
  const violations: DraftRuleViolation[] = [];

  if (state.config.draftMode !== "opening_auction") {
    violations.push({
      code: "DRAFT_AUCTION_UNSUPPORTED_MODE",
      severity: "error",
      messageKey: "draft.room.auction_unsupported_mode",
      params: { draftMode: state.config.draftMode },
      path: "config.draftMode",
    });
  }

  if (state.status !== "live") {
    violations.push({
      code: "DRAFT_ROOM_NOT_LIVE",
      severity: "error",
      messageKey: "draft.room.not_live",
      params: { status: state.status },
      path: "status",
    });
  }

  const club = state.clubs.find((item) => item.id === clubId) ?? null;
  if (!club) {
    violations.push({
      code: "DRAFT_CLUB_NOT_IN_ROOM",
      severity: "error",
      messageKey: "draft.room.club_not_in_room",
      params: { clubId, federationId: state.federationId },
      path: "clubId",
    });
  }

  const lot = state.activeAuction;
  if (!lot) {
    violations.push({
      code: "DRAFT_AUCTION_NO_ACTIVE_LOT",
      severity: "error",
      messageKey: "draft.room.auction_no_active_lot",
      params: {},
      path: "activeAuction",
    });
  } else if (nowMs >= lot.endsAtMs) {
    violations.push({
      code: "DRAFT_AUCTION_LOT_EXPIRED",
      severity: "error",
      messageKey: "draft.room.auction_lot_expired",
      params: { endsAtMs: lot.endsAtMs, nowMs },
      path: "activeAuction.endsAtMs",
    });
  }

  const isAmountValidInteger = Number.isSafeInteger(amount) && amount > 0;
  if (!isAmountValidInteger) {
    violations.push({
      code: "DRAFT_AUCTION_INVALID_AMOUNT",
      severity: "error",
      messageKey: "draft.room.auction_invalid_amount",
      params: { amount: Number.isFinite(amount) ? amount : 0 },
      path: "amount",
    });
  }

  if (club) {
    const clubPicks = getClubPicks(state.picks, club.id);
    const totalTarget = getTotalTargetPlayers(state.config.positionCounts);

    if (clubPicks.length >= totalTarget) {
      violations.push({
        code: "DRAFT_SQUAD_FULL",
        severity: "error",
        messageKey: "draft.room.squad_full",
        params: { current: clubPicks.length, limit: totalTarget },
        path: "club.squad",
      });
    }

    if (lot) {
      if (lot.leadingClubId === club.id) {
        violations.push({
          code: "DRAFT_AUCTION_ALREADY_LEADING",
          severity: "error",
          messageKey: "draft.room.auction_already_leading",
          params: { clubName: club.name },
          path: "activeAuction.leadingClubId",
        });
      }

      const minRequired = lot.currentBid + lot.minIncrement;
      if (isAmountValidInteger && amount < minRequired) {
        violations.push({
          code: "DRAFT_AUCTION_BID_TOO_LOW",
          severity: "error",
          messageKey: "draft.room.auction_bid_too_low",
          params: {
            amount,
            minRequired,
            currencySymbol: state.config.currencySymbol,
          },
          path: "amount",
        });
      }

      const posCounts = countClubPositions(clubPicks);
      const posLimit = getPositionTarget(
        state.config.positionCounts,
        lot.category,
      );
      if (posCounts[lot.category] >= posLimit) {
        violations.push({
          code: "DRAFT_POSITION_QUOTA_FULL",
          severity: "error",
          messageKey: "draft.room.position_quota_full",
          params: {
            category: lot.category,
            current: posCounts[lot.category],
            limit: posLimit,
          },
          path: `positionCounts.${lot.category}`,
        });
      }

      let pushedBidOverallViolation = false;
      if (
        state.config.overallRules.length > 0 &&
        clubPicks.length < totalTarget
      ) {
        const projectedOveralls = [
          ...clubPicks.map((item) => item.overall),
          lot.overall,
        ];
        const remainingAfter = Math.max(
          0,
          totalTarget - projectedOveralls.length,
        );
        const unmetSlots = countRequiredRemainingOverallSlots(
          projectedOveralls,
          state.config.overallRules,
        );
        if (unmetSlots > remainingAfter) {
          pushedBidOverallViolation = true;
          violations.push({
            code: "DRAFT_OVERALL_BAND_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.overall_band_feasibility",
            params: {
              playerOverall: lot.overall,
              remainingSlots: remainingAfter,
              unmetSlots,
            },
            path: "overallRules",
          });
        }
      }

      const {
        policy: pricingPolicy,
        useOvrReferencePricing,
        effectiveFloorPerSlot,
      } = resolveRoomOpeningBidPolicy(state.config);
      const lotFeasibilityPlayer: FeasibilityPlayerInput = {
        id: lot.playerId,
        category: lot.category,
        overall: lot.overall,
        openingBid: computeOpeningAuctionBid(lot.overall, pricingPolicy),
      };

      const evaluator = getDraftRoomFeasibilityEvaluator(state);
      if (
        clubPicks.length < totalTarget &&
        posCounts[lot.category] < posLimit
      ) {
        const feasibility = evaluator.checkHypotheticalPick(
          club.id,
          lotFeasibilityPlayer,
        );
        if (!feasibility.clubFeasible) {
          if (!pushedBidOverallViolation) {
            const params: Record<string, string | number> = {
              playerOverall: lot.overall,
              remainingSlots: Math.max(0, totalTarget - (clubPicks.length + 1)),
            };
            if (feasibility.clubBlockingCategory) {
              params.blockingCategory = feasibility.clubBlockingCategory;
            }
            if (feasibility.clubBlockingRule) {
              params.blockingRuleMin = feasibility.clubBlockingRule.range.min;
              params.blockingRuleMax = feasibility.clubBlockingRule.range.max;
            }
            violations.push({
              code: "DRAFT_OVERALL_BAND_FEASIBILITY",
              severity: "error",
              messageKey: "draft.room.overall_band_feasibility",
              params,
              path: "overallRules",
            });
          }
        } else if (
          !feasibility.roomFeasible &&
          evaluator.isCurrentStateFeasible()
        ) {
          const params: Record<string, string | number> = {
            playerOverall: lot.overall,
          };
          if (feasibility.roomBlockingCategory) {
            params.blockingCategory = feasibility.roomBlockingCategory;
          }
          if (feasibility.roomBlockingRule) {
            params.blockingRuleMin = feasibility.roomBlockingRule.range.min;
            params.blockingRuleMax = feasibility.roomBlockingRule.range.max;
          }
          violations.push({
            code: "DRAFT_ROOM_GLOBAL_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.global_feasibility",
            params,
            path: "room.feasibility",
          });
        }
      }

      // Regra: DRF-FIN-01, AUC-BID-03
      if (isAmountValidInteger) {
        const budgetCheck = evaluator.checkAuctionBudgetAfterWin({
          clubId: club.id,
          player: lotFeasibilityPlayer,
          bidAmount: amount,
          budgetsByClubId: buildBudgetsMap(state),
          minReservePerSlot: effectiveFloorPerSlot,
          useOvrReferenceOpeningBid: useOvrReferencePricing,
        });
        if (!budgetCheck.clubAffordable) {
          violations.push({
            code: "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
            severity: "error",
            messageKey: "draft.room.auction_insufficient_budget",
            params: {
              amount,
              maxAllowed: budgetCheck.maxAllowedBid,
              currencySymbol: state.config.currencySymbol,
            },
            path: "club.remainingBudget",
          });
        } else if (!budgetCheck.roomAffordable) {
          violations.push({
            code: "DRAFT_AUCTION_ROOM_BUDGET_FEASIBILITY",
            severity: "error",
            messageKey: "draft.room.auction_room_budget_feasibility",
            params: {
              amount,
              currencySymbol: state.config.currencySymbol,
            },
            path: "room.budgetFeasibility",
          });
        }
      }
      // Regra: FIN-CAP-01 / AUC-BID-04 (A14-02) — bloqueia lance se estourar teto salarial (`block_signings`)
      if (clubPicks.length < totalTarget) {
        const salaryCapViolation = evaluateOpeningAuctionSalaryCap(
          state,
          clubPicks,
          lot.overall,
          totalTarget,
        );
        if (salaryCapViolation) {
          violations.push(salaryCapViolation);
        }
      }

      // Regra: DRF-CFG-01 (T01-10) — aviso consultivo simétrico de equilíbrio de Overall em lances
      const balanceAdvisory = evaluateOvrBalanceAdvisory(
        state,
        club.id,
        clubPicks,
        lot.overall,
      );
      if (balanceAdvisory) {
        violations.push(balanceAdvisory);
      }
    }
  }

  const errors = violations.filter((item) => item.severity === "error");
  const warnings = violations.filter((item) => item.severity === "warning");

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    violations,
    configVersion: state.config.configVersion,
    evaluatedAtMs: nowMs,
  };
}

export function buildDraftSetupContextFromState(
  state: Pick<DraftRoomState, "clubs" | "pool" | "preAllocations" | "config">,
): DraftSetupContext {
  // Regra: CMP-DIV-01, T01-05 — preserva divisionId e clubIds explícitos (sem fatiamento posicional)
  const divisionsMap = new Map<string, DraftDivisionContext & { clubIds: string[] }>();
  for (const club of state.clubs) {
    const existing = divisionsMap.get(club.divisionId);
    if (!existing) {
      divisionsMap.set(club.divisionId, {
        id: club.divisionId,
        name: club.divisionName,
        acronym: `D${club.divisionLevel}`,
        divisionLevel: club.divisionLevel,
        clubsCount: 1,
        color: "",
        clubIds: [club.id],
      });
    } else {
      existing.clubsCount += 1;
      existing.clubIds.push(club.id);
    }
  }

  return {
    optFileName: "KONAMI-WIN32PES6OPT",
    positionCounts: state.config.positionCounts,
    selectedClubs: state.clubs.map((club) => ({
      id: club.id,
      name: club.name,
      abbreviation: club.abbreviation,
      logoUrl: club.logoUrl,
      divisionId: club.divisionId,
    })),
    selectedPlayers: state.pool,
    overallRules: state.config.overallRules,
    preAllocatedPlayers: state.preAllocations,
    divisions: Array.from(divisionsMap.values()),
    marketWindowRegime: state.config.marketWindowRegime ?? "always_open",
    currencySymbol: state.config.currencySymbol,
  };
}

function buildDraftConfigForSimulator(
  config: DraftRoomConfigSnapshot,
  clubIds: readonly string[],
): DraftConfig {
  return {
    configVersion: config.configVersion,
    draftMode: config.draftMode,
    executionTiming: "post_deploy",
    allowPostDeployReroll: config.allowPostDeployReroll,
    maxPostDeployRerolls: config.maxPostDeployRerolls,
    balanceOvrEnabled: config.balanceOvrEnabled,
    maxOvrSpreadTenths: config.maxOvrSpreadTenths,
    clubOrderMode: config.clubOrderMode,
    divisionPriority: config.divisionPriority,
    manualClubOrder: [...clubIds],
    surplusPolicy: config.surplusPolicy,
    seed: config.seed,
    pickTimerSeconds: config.pickTimerSeconds,
    timeoutPolicy: config.timeoutPolicy,
    openingBidByOvrReference: config.openingBidByOvrReference,
    openingBidMode: config.openingBidMode,
    fixedOpeningBid: config.fixedOpeningBid,
    openingBidOvrPercent: config.openingBidOvrPercent,
    minBidIncrement: config.minBidIncrement,
    auctionLotTimerSeconds: config.auctionLotTimerSeconds,
    auctionAntiSnipingWindowSec: config.auctionAntiSnipingWindowSec,
    auctionAntiSnipingExtensionSec: config.auctionAntiSnipingExtensionSec,
  };
}

function appendAuditEntry(
  state: DraftRoomState,
  entry: Omit<DraftRoomAuditEntry, "id" | "sequence" | "configVersion">,
  configVersionOverride?: number,
): { nextSequence: number; nextAuditLog: DraftRoomAuditEntry[] } {
  const nextSequence = state.sequence + 1;
  const fullEntry: DraftRoomAuditEntry = {
    id: `draft-audit-${state.federationId}-${nextSequence}`,
    sequence: nextSequence,
    configVersion: configVersionOverride ?? state.config.configVersion,
    ...entry,
  };
  return {
    nextSequence,
    nextAuditLog: [fullEntry, ...state.auditLog].slice(0, 120),
  };
}

function advanceScheduleAfterSlot(params: {
  schedule: readonly DraftTurnSlot[];
  completedSlotIndex: number;
  status: "picked" | "skipped";
  pickId: string | null;
  pickTimerSeconds: number;
  nowMs: number;
}): {
  nextSchedule: DraftTurnSlot[];
  nextSlotIndex: number;
  isCompleted: boolean;
  turnStartedAtMs: number | null;
  turnEndsAtMs: number | null;
} {
  const {
    schedule,
    completedSlotIndex,
    status,
    pickId,
    pickTimerSeconds,
    nowMs,
  } = params;

  const nextSchedule = schedule.map((slot, index) => {
    if (index === completedSlotIndex) {
      return {
        ...slot,
        status,
        pickId,
      };
    }
    return slot;
  });

  const nextIndex = nextSchedule.findIndex(
    (slot, index) => index > completedSlotIndex && slot.status === "pending",
  );

  if (nextIndex === -1) {
    return {
      nextSchedule,
      nextSlotIndex: nextSchedule.length,
      isCompleted: true,
      turnStartedAtMs: null,
      turnEndsAtMs: null,
    };
  }

  nextSchedule[nextIndex] = {
    ...nextSchedule[nextIndex]!,
    status: "active",
  };

  return {
    nextSchedule,
    nextSlotIndex: nextIndex,
    isCompleted: false,
    turnStartedAtMs: nowMs,
    turnEndsAtMs: nowMs + pickTimerSeconds * 1000,
  };
}

/**
 * Permite ao organizador trocar o modo da sala enquanto ainda está no Lobby
 * (antes do snapshot travar ao iniciar o draft).
 */
export function changeLobbyDraftMode(
  state: DraftRoomState,
  nextMode: DraftMode,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.status !== "lobby") {
    return {
      ok: false,
      code: "DRAFT_SNAPSHOT_LOCKED",
      messageKey: "draft.room.snapshot_locked",
      state,
      message:
        "A configuração do draft é um snapshot imutável após o início da sala.",
    };
  }
  if (state.config.draftMode === nextMode) {
    return { ok: true, state, message: "Modo já selecionado." };
  }

  const nextVersion = state.config.configVersion + 1;
  const setup = buildDraftSetupContextFromState(state);
  const nextFingerprint = computeDraftSnapshotFingerprint(setup, {
    configVersion: nextVersion,
    draftMode: nextMode,
    balanceOvrEnabled: state.config.balanceOvrEnabled,
    maxOvrSpreadTenths: state.config.maxOvrSpreadTenths,
    clubOrderMode: state.config.clubOrderMode,
    divisionPriority: state.config.divisionPriority,
    manualClubOrder: state.clubs.map((c) => c.id),
    seed: state.config.seed,
  });

  const nextConfig: DraftRoomConfigSnapshot = {
    ...state.config,
    configVersion: nextVersion,
    draftMode: nextMode,
    snapshotFingerprint: nextFingerprint,
  };

  const prePicks = state.picks.filter((p) => p.source === "pre_allocated");
  const nextSchedule = buildDraftTurnSchedule({
    clubs: state.clubs,
    draftMode: nextMode,
    positionCounts: nextConfig.positionCounts,
    preAllocations: prePicks,
  });

  const { nextSequence, nextAuditLog } = appendAuditEntry(
    state,
    {
      action: "mode_changed",
      actorName: actor.name,
      actorRole: actor.role,
      summary: `${actor.name} alterou o modo do Lobby para ${nextMode} (Snapshot v${nextVersion} • #${nextFingerprint.slice(0, 8)}).`,
      timestampMs: nowMs,
      ruleWarningsCount: 0,
    },
    nextVersion,
  );

  return {
    ok: true,
    state: {
      ...state,
      config: nextConfig,
      schedule: nextSchedule,
      currentSlotIndex: 0,
      balancedSimulation: null,
      rerollsUsed: 0,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: state.version + 1,
    },
    message: `Modo alterado com novo snapshot v${nextVersion}.`,
  };
}

/**
 * Abre a Sala de Draft (transição `lobby -> live`), travando o snapshot imutável.
 */
export function startDraftRoom(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.status !== "lobby") {
    return {
      ok: false,
      code: "DRAFT_INVALID_STATE_TRANSITION",
      messageKey: "draft.room.invalid_start_state",
      state,
      message: "A sala só pode ser iniciada a partir do estado de Lobby.",
    };
  }

  if (state.config.draftMode === "balanced_auto") {
    const setup = buildDraftSetupContextFromState(state);
    const simConfig = buildDraftConfigForSimulator(
      state.config,
      state.clubs.map((c) => c.id),
    );
    const simulation = simulateBalancedDraft(setup, simConfig);

    const { nextSequence, nextAuditLog } = appendAuditEntry(state, {
      action: "room_started",
      actorName: actor.name,
      actorRole: actor.role,
      summary: `${actor.name} abriu o Sorteio Balanceado ao vivo (seed ${state.config.seed} • desvio OVR ${formatOvrAverage(simulation.metrics.ovrSpread)}).`,
      timestampMs: nowMs,
      ruleWarningsCount: simulation.ruleAudits.filter(
        (item) => item.status === "warning",
      ).length,
    });

    return {
      ok: true,
      state: {
        ...state,
        status: "live",
        balancedSimulation: simulation,
        auditLog: nextAuditLog,
        sequence: nextSequence,
        version: state.version + 1,
      },
      message: `Sorteio balanceado executado ao vivo com seed ${state.config.seed}.`,
    };
  }

  if (state.schedule.length === 0) {
    return {
      ok: false,
      code: "DRAFT_EMPTY_SCHEDULE",
      messageKey: "draft.room.empty_schedule",
      state,
      message: "Não há turnos pendentes para iniciar o draft.",
    };
  }

  const nextSchedule = state.schedule.map((slot, index) =>
    index === 0 ? { ...slot, status: "active" as const } : slot,
  );
  const firstClub = state.clubs.find((c) => c.id === nextSchedule[0]?.clubId);

  const { nextSequence, nextAuditLog } = appendAuditEntry(state, {
    action: "room_started",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `${actor.name} abriu a Sala de Draft (v${state.config.configVersion}). Turno #1 com ${firstClub?.name ?? "Clube 1"}.`,
    timestampMs: nowMs,
    ruleWarningsCount: 0,
  });

  return {
    ok: true,
    state: {
      ...state,
      status: "live",
      schedule: nextSchedule,
      currentSlotIndex: 0,
      turnStartedAtMs: nowMs,
      turnEndsAtMs: nowMs + state.config.pickTimerSeconds * 1000,
      pausedRemainingMs: null,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: state.version + 1,
    },
    message: `Sala de Draft aberta! Turno #1 iniciado com ${firstClub?.name ?? "o primeiro clube"}.`,
  };
}

export function pauseDraftRoom(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.status !== "live") {
    return {
      ok: false,
      code: "DRAFT_INVALID_STATE_TRANSITION",
      messageKey: "draft.room.not_live",
      state,
      message: "Apenas uma sala ao vivo pode ser pausada.",
    };
  }

  const activeEndMs = state.activeAuction?.endsAtMs ?? state.turnEndsAtMs;
  const remainingMs =
    activeEndMs !== null ? Math.max(1000, activeEndMs - nowMs) : null;

  const { nextSequence, nextAuditLog } = appendAuditEntry(state, {
    action: "room_paused",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `${actor.name} pausou o relógio oficial da sala de draft.`,
    timestampMs: nowMs,
    ruleWarningsCount: 0,
  });

  return {
    ok: true,
    state: {
      ...state,
      status: "paused",
      pausedRemainingMs: remainingMs,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: state.version + 1,
    },
    message: "Relógio oficial do draft pausado pela comissão.",
  };
}

export function resumeDraftRoom(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.status !== "paused") {
    return {
      ok: false,
      code: "DRAFT_INVALID_STATE_TRANSITION",
      messageKey: "draft.room.not_paused",
      state,
      message: "A sala não está pausada no momento.",
    };
  }

  const restoredMs =
    state.pausedRemainingMs ?? state.config.pickTimerSeconds * 1000;
  const nextEndsAt = nowMs + restoredMs;

  const { nextSequence, nextAuditLog } = appendAuditEntry(state, {
    action: "room_resumed",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `${actor.name} retomou o relógio oficial da sala de draft.`,
    timestampMs: nowMs,
    ruleWarningsCount: 0,
  });

  return {
    ok: true,
    state: {
      ...state,
      status: "live",
      turnEndsAtMs: state.activeAuction ? state.turnEndsAtMs : nextEndsAt,
      activeAuction: state.activeAuction
        ? { ...state.activeAuction, endsAtMs: nextEndsAt }
        : null,
      pausedRemainingMs: null,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: state.version + 1,
    },
    message: "Relógio oficial retomado.",
  };
}

/**
 * Confirma uma escolha direta (Snake ou Snake Posicional) após revalidação integral.
 */
export function submitDraftPick(
  state: DraftRoomState,
  input: {
    clubId: string;
    playerId: string;
    actor: DraftRoomActor;
    source?: DraftPickSource;
    nowMs: number;
  },
): DraftActionResult {
  const { clubId, playerId, actor, source = "manual_pick", nowMs } = input;

  if (state.config.draftMode === "opening_auction") {
    return nominateAuctionPlayer(state, {
      clubId,
      playerId,
      actor,
      nowMs,
    });
  }

  const validation = validateDraftPick(state, {
    clubId,
    playerId,
    nowMs,
  });

  if (!validation.valid) {
    const first = validation.errors[0];
    const formatted = first ? formatDraftRuleViolation(first) : null;
    return {
      ok: false,
      code: first?.code,
      messageKey: first?.messageKey,
      state,
      validation,
      message:
        formatted?.detail ??
        "A escolha violou regras oficiais configuradas para o draft.",
    };
  }

  const activeSlot = state.schedule[state.currentSlotIndex]!;
  const player = state.pool.find((p) => p.id === playerId)!;
  const club = state.clubs.find((c) => c.id === clubId)!;
  const category = resolveDraftPositionCategory(player.position)!;
  const pickSequence = state.sequence + 1;
  const pickId = `pick-${state.federationId}-${activeSlot.overallPickNumber}-${pickSequence}`;

  const newPick: DraftPickRecord = {
    id: pickId,
    federationId: state.federationId,
    sequence: pickSequence,
    overallPickNumber: activeSlot.overallPickNumber,
    roundNumber: activeSlot.roundNumber,
    clubId,
    playerId: player.id,
    playerName: player.name,
    playerPosition: player.position,
    category,
    overall: player.overall,
    nationality: player.nationality,
    originalClub: player.originalClub,
    source,
    pricePaid: null,
    pickedByName: actor.name,
    pickedAtMs: nowMs,
    configVersion: state.config.configVersion,
  };

  const advanced = advanceScheduleAfterSlot({
    schedule: state.schedule,
    completedSlotIndex: state.currentSlotIndex,
    status: "picked",
    pickId,
    pickTimerSeconds: state.config.pickTimerSeconds,
    nowMs,
  });

  const nextShortlists: Record<string, string[]> = {};
  for (const [cid, list] of Object.entries(state.shortlistsByClubId)) {
    nextShortlists[cid] = list.filter((id) => id !== player.id);
  }

  const auditAction: DraftRoomAuditAction =
    source === "manual_pick" ? "pick_confirmed" : "auto_pick_executed";
  const auditEntry: DraftRoomAuditEntry = {
    id: `draft-audit-${state.federationId}-${pickSequence}`,
    sequence: pickSequence,
    action: auditAction,
    actorName: actor.name,
    actorRole: actor.role,
    summary: `Pick #${activeSlot.overallPickNumber} (R${activeSlot.roundNumber}): ${club.name} escolheu ${player.name} (${player.position} • OVR ${player.overall}) via ${DRAFT_PICK_SOURCE_LABELS[source]}.`,
    configVersion: state.config.configVersion,
    timestampMs: nowMs,
    ruleWarningsCount: validation.warnings.length,
  };

  const nextAuditLog = [auditEntry, ...state.auditLog].slice(0, 120);
  let nextSeq = pickSequence;
  if (advanced.isCompleted) {
    nextSeq += 1;
    nextAuditLog.unshift({
      id: `draft-audit-${state.federationId}-${nextSeq}`,
      sequence: nextSeq,
      action: "room_completed",
      actorName: "Motor Oficial de Draft",
      actorRole: "system",
      summary: `Todos os turnos do draft da ${state.seasonLabel} foram finalizados. Temporada pronta para liberação.`,
      configVersion: state.config.configVersion,
      timestampMs: nowMs,
      ruleWarningsCount: 0,
    });
  }

  const nextState: DraftRoomState = {
    ...state,
    status: advanced.isCompleted ? "completed" : "live",
    schedule: advanced.nextSchedule,
    currentSlotIndex: advanced.nextSlotIndex,
    turnStartedAtMs: advanced.turnStartedAtMs,
    turnEndsAtMs: advanced.turnEndsAtMs,
    picks: [...state.picks, newPick],
    shortlistsByClubId: nextShortlists,
    auditLog: nextAuditLog.slice(0, 120),
    sequence: nextSeq,
    version: state.version + 1,
  };

  // Propaga a testemunha já comprovada para o próximo estado (garantia indutiva O(1))
  if (!advanced.isCompleted) {
    const { policy: pricingPolicy } = resolveRoomOpeningBidPolicy(state.config);
    const nextWitness = getDraftRoomFeasibilityEvaluator(
      state,
    ).checkHypotheticalPick(clubId, {
      id: player.id,
      category,
      overall: player.overall,
      openingBid: computeOpeningAuctionBid(player.overall, pricingPolicy),
    }).witness;
    if (nextWitness) {
      seededWitnessCache.set(nextState, nextWitness);
    }
  }

  return {
    ok: true,
    validation,
    state: nextState,
    message: advanced.isCompleted
      ? `Draft finalizado! ${club.name} fechou a última escolha com ${player.name}.`
      : `Pick #${activeSlot.overallPickNumber} confirmado: ${player.name} (${player.position} • ${player.overall}) vai para ${club.name}.`,
  };
}

export interface AuctionNominationValidationResult {
  valid: boolean;
  openingBid: number;
  validation: DraftPickValidationResult;
  code?: string;
  messageKey?: string;
  message: string;
}

/**
 * Regra: DRF-FIN-01, DRF-VAL-01, FIN-VAL-01 (A14-16) — função pura única de validação
 * de nomeação no Leilão de Abertura (incluindo `openingBidOverride`), consumida pelo
 * backend (`DraftRoomOrchestratorService`) e por `nominateAuctionPlayer` preservando
 * o cache `WeakMap` do avaliador 2D.
 */
export function validateAuctionNomination(
  state: DraftRoomState,
  input: {
    clubId: string;
    playerId: string;
    openingBidOverride?: number;
    nowMs: number;
    ignoreTurnCheck?: boolean;
  },
): AuctionNominationValidationResult {
  const { clubId, playerId, openingBidOverride, nowMs, ignoreTurnCheck } =
    input;
  if (state.config.draftMode !== "opening_auction") {
    const violation: DraftRuleViolation = {
      code: "DRAFT_AUCTION_UNSUPPORTED_MODE",
      severity: "error",
      messageKey: "draft.room.auction_unsupported_mode",
      params: {},
      path: "draftMode",
    };
    return {
      valid: false,
      openingBid: 0,
      code: violation.code,
      messageKey: violation.messageKey,
      validation: {
        valid: false,
        errors: [violation],
        warnings: [],
        violations: [violation],
        configVersion: state.config.configVersion,
        evaluatedAtMs: nowMs,
      },
      message:
        "Nomeações de leilão só são permitidas quando a sala está no modo Leilão de Abertura.",
    };
  }

  const validation = validateDraftPick(state, {
    clubId,
    playerId,
    nowMs,
    ignoreTurnCheck,
  });

  const extraErrors: DraftRuleViolation[] = [];
  const club = state.clubs.find((c) => c.id === clubId) ?? null;
  const player = state.pool.find((p) => p.id === playerId) ?? null;

  const {
    policy: pricingPolicy,
    useOvrReferencePricing,
    effectiveFloorPerSlot,
  } = resolveRoomOpeningBidPolicy(state.config);

  let openingBid = player
    ? computeOpeningAuctionBid(player.overall, pricingPolicy)
    : 0;

  if (openingBidOverride !== undefined) {
    if (!Number.isSafeInteger(openingBidOverride) || openingBidOverride <= 0) {
      extraErrors.push({
        code: "DRAFT_AUCTION_INVALID_AMOUNT",
        severity: "error",
        messageKey: "draft.room.auction_invalid_amount",
        params: {
          amount: Number.isFinite(openingBidOverride) ? openingBidOverride : 0,
        },
        path: "openingBidOverride",
      });
    } else if (player && club) {
      if (openingBidOverride < openingBid) {
        extraErrors.push({
          code: "DRAFT_AUCTION_BID_TOO_LOW",
          severity: "error",
          messageKey: "draft.room.auction_bid_too_low",
          params: {
            amount: openingBidOverride,
            minRequired: openingBid,
            currencySymbol: state.config.currencySymbol,
          },
          path: "openingBidOverride",
        });
      }
      const playerCategory = resolveDraftPositionCategory(player.position);
      const overrideBudgetCheck = playerCategory
        ? getDraftRoomFeasibilityEvaluator(state).checkAuctionBudgetAfterWin({
            clubId: club.id,
            player: {
              id: player.id,
              category: playerCategory,
              overall: player.overall,
              openingBid,
            },
            bidAmount: openingBidOverride,
            budgetsByClubId: buildBudgetsMap(state),
            minReservePerSlot: effectiveFloorPerSlot,
            useOvrReferenceOpeningBid: useOvrReferencePricing,
          })
        : null;
      const maxAllowed =
        overrideBudgetCheck?.maxAllowedBid ??
        computeClubMaxAllowedBid(
          state,
          club,
          getClubPicks(state.picks, club.id).length,
        );
      if (
        openingBidOverride > maxAllowed &&
        !validation.errors.some(
          (err) => err.code === "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
        )
      ) {
        extraErrors.push({
          code: "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
          severity: "error",
          messageKey: "draft.room.auction_insufficient_budget",
          params: {
            amount: openingBidOverride,
            maxAllowed,
            currencySymbol: state.config.currencySymbol,
          },
          path: "openingBidOverride",
        });
      } else if (
        overrideBudgetCheck &&
        overrideBudgetCheck.clubAffordable &&
        !overrideBudgetCheck.roomAffordable &&
        !validation.errors.some(
          (err) => err.code === "DRAFT_AUCTION_ROOM_BUDGET_FEASIBILITY",
        )
      ) {
        extraErrors.push({
          code: "DRAFT_AUCTION_ROOM_BUDGET_FEASIBILITY",
          severity: "error",
          messageKey: "draft.room.auction_room_budget_feasibility",
          params: {
            amount: openingBidOverride,
            currencySymbol: state.config.currencySymbol,
          },
          path: "openingBidOverride",
        });
      }
      openingBid = openingBidOverride;
    }
  }

  const combinedErrors = [...validation.errors, ...extraErrors];
  const combinedViolations = [...validation.violations, ...extraErrors];
  const combinedValidation: DraftPickValidationResult = {
    ...validation,
    valid: combinedErrors.length === 0,
    errors: combinedErrors,
    violations: combinedViolations,
  };

  if (!combinedValidation.valid || !club || !player) {
    const first = combinedErrors[0];
    const formatted = first ? formatDraftRuleViolation(first) : null;
    return {
      valid: false,
      openingBid,
      code: first?.code,
      messageKey: first?.messageKey,
      validation: combinedValidation,
      message:
        formatted?.detail ?? "Não foi possível nomear este atleta para leilão.",
    };
  }

  return {
    valid: true,
    openingBid,
    validation: combinedValidation,
    message: "Nomeação válida.",
  };
}

/**
 * Nomeia um atleta no turno atual do modo Leilão de Abertura, registrando o lance inicial
 * com validação estrita de valor inteiro via `validateAuctionNomination`.
 */
export function nominateAuctionPlayer(
  state: DraftRoomState,
  input: {
    clubId: string;
    playerId: string;
    actor: DraftRoomActor;
    openingBidOverride?: number;
    nowMs: number;
  },
): DraftActionResult {
  const { clubId, playerId, actor, openingBidOverride, nowMs } = input;
  const check = validateAuctionNomination(state, {
    clubId,
    playerId,
    openingBidOverride,
    nowMs,
  });

  const club = state.clubs.find((c) => c.id === clubId) ?? null;
  const player = state.pool.find((p) => p.id === playerId) ?? null;

  if (!check.valid || !club || !player) {
    return {
      ok: false,
      code: check.code,
      messageKey: check.messageKey,
      state,
      validation: check.validation,
      message: check.message,
    };
  }

  const openingBid = check.openingBid;
  const combinedValidation = check.validation;

  const activeSlot = state.schedule[state.currentSlotIndex]!;
  const category = resolveDraftPositionCategory(player.position)!;
  const nextSeq = state.sequence + 1;

  const lot: DraftOpeningAuctionLot = {
    id: `draft-lot-${state.federationId}-${activeSlot.overallPickNumber}-${nextSeq}`,
    slotIndex: activeSlot.slotIndex,
    overallPickNumber: activeSlot.overallPickNumber,
    roundNumber: activeSlot.roundNumber,
    nominatedByClubId: club.id,
    playerId: player.id,
    playerName: player.name,
    playerPosition: player.position,
    category,
    overall: player.overall,
    nationality: player.nationality,
    originalClub: player.originalClub,
    openingBid,
    currentBid: openingBid,
    leadingClubId: club.id,
    minIncrement: state.config.minBidIncrement,
    endsAtMs: nowMs + state.config.auctionLotTimerSeconds * 1000,
    bids: [
      {
        id: `draft-bid-${nextSeq}`,
        clubId: club.id,
        clubName: club.name,
        clubAbbreviation: club.abbreviation,
        bidderName: actor.name,
        amount: openingBid,
        createdAtMs: nowMs,
        isInitialNomination: true,
      },
    ],
  };

  const auditEntry: DraftRoomAuditEntry = {
    id: `draft-audit-${state.federationId}-${nextSeq}`,
    sequence: nextSeq,
    action: "auction_nominated",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `${club.name} nomeou ${player.name} (${player.position} • OVR ${player.overall}) por ${formatDraftCurrency(openingBid, state.config.currencySymbol)}.`,
    configVersion: state.config.configVersion,
    timestampMs: nowMs,
    ruleWarningsCount: combinedValidation.warnings.length,
  };

  return {
    ok: true,
    validation: combinedValidation,
    state: {
      ...state,
      activeAuction: lot,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 120),
      sequence: nextSeq,
      version: state.version + 1,
    },
    message: `${player.name} foi nomeado na mesa por ${formatDraftCurrency(openingBid, state.config.currencySymbol)}!`,
  };
}

/**
 * Registra lance competitivo no lote ativo do Leilão de Abertura com validação estrita
 * de inteiro, verificação de expiração no servidor e anti-sniping não-encurtador.
 */
export function placeOpeningAuctionBid(
  state: DraftRoomState,
  input: {
    clubId: string;
    amount: number;
    actor: DraftRoomActor;
    nowMs: number;
  },
): DraftActionResult {
  const { clubId, amount, actor, nowMs } = input;
  const validation = validateOpeningAuctionBid(state, {
    clubId,
    amount,
    nowMs,
  });

  if (!validation.valid) {
    const first = validation.errors[0];
    const formatted = first ? formatDraftRuleViolation(first) : null;
    return {
      ok: false,
      code: first?.code,
      messageKey: first?.messageKey,
      state,
      validation,
      message: formatted?.detail ?? "Lance rejeitado pelas regras do leilão.",
    };
  }

  const lot = state.activeAuction!;
  const club = state.clubs.find((c) => c.id === clubId)!;
  const nextSeq = state.sequence + 1;

  // Regra: AUC-SNP-01
  const remainingMs = lot.endsAtMs - nowMs;
  const extendedEndsAtMs =
    remainingMs > 0 &&
    remainingMs <= state.config.auctionAntiSnipingWindowSec * 1000
      ? Math.max(
          lot.endsAtMs,
          nowMs + state.config.auctionAntiSnipingExtensionSec * 1000,
        )
      : lot.endsAtMs;

  const nextLot: DraftOpeningAuctionLot = {
    ...lot,
    currentBid: amount,
    leadingClubId: club.id,
    endsAtMs: extendedEndsAtMs,
    bids: [
      {
        id: `draft-bid-${nextSeq}`,
        clubId: club.id,
        clubName: club.name,
        clubAbbreviation: club.abbreviation,
        bidderName: actor.name,
        amount,
        createdAtMs: nowMs,
        isInitialNomination: false,
      },
      ...lot.bids,
    ],
  };

  const auditEntry: DraftRoomAuditEntry = {
    id: `draft-audit-${state.federationId}-${nextSeq}`,
    sequence: nextSeq,
    action: "auction_bid_placed",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `${club.name} cobriu ${lot.playerName} com lance de ${formatDraftCurrency(amount, state.config.currencySymbol)}.`,
    configVersion: state.config.configVersion,
    timestampMs: nowMs,
    ruleWarningsCount: validation.warnings.length,
  };

  return {
    ok: true,
    validation,
    state: {
      ...state,
      activeAuction: nextLot,
      auditLog: [auditEntry, ...state.auditLog].slice(0, 120),
      sequence: nextSeq,
      version: state.version + 1,
    },
    message: `Lance confirmado: ${club.name} lidera ${lot.playerName} com ${formatDraftCurrency(amount, state.config.currencySymbol)}.`,
  };
}

/**
 * Liquida atomicamente o lote ativo do Leilão de Abertura:
 * exige sala ao vivo, entrega o jogador ao vencedor, debita saldo inteiro e garante
 * geração de turno substituto caso clubes com vagas ainda restem após pulos de clubes cheios.
 */
/**
 * Regra: DRF-QUO-01, DRF-VIA-01, AUC-LIQ-02 (A14-16) — função pura única de avanço
 * do cronograma de nomeações no modo `opening_auction`.
 * - Pula slots futuros de clubes que já completaram o elenco;
 * - Quando os slots pendentes acabam mas há clubes incompletos e pool disponível,
 *   gera uma nova rodada inteira (`lastRound + 1`) com 1 slot por clube incompleto,
 *   evitando duplicação do mesmo clube na mesma `roundNumber` no Quadro de Picks.
 */
export function advanceOpeningAuctionSchedule(params: {
  schedule: readonly DraftTurnSlot[];
  completedSlotIndex: number;
  pickId: string | null;
  slotStatus?: "picked" | "skipped";
  clubOrder: readonly string[];
  targetSquadSize: number;
  picksCountByClub: ReadonlyMap<string, number>;
  remainingPoolCount: number;
}): {
  nextSchedule: DraftTurnSlot[];
  nextSlotIndex: number;
  isCompleted: boolean;
} {
  const completedStatus = params.slotStatus ?? "picked";
  const nextSchedule: DraftTurnSlot[] = params.schedule.map((slot, index) =>
    index === params.completedSlotIndex
      ? {
          ...slot,
          status: completedStatus,
          pickId: completedStatus === "skipped" ? null : params.pickId,
        }
      : { ...slot },
  );

  const incompleteClubs = params.clubOrder.filter(
    (clubId) =>
      (params.picksCountByClub.get(clubId) ?? 0) < params.targetSquadSize,
  );
  if (incompleteClubs.length === 0) {
    for (let i = params.completedSlotIndex + 1; i < nextSchedule.length; i += 1) {
      const slot = nextSchedule[i]!;
      if (slot.status === "pending") {
        nextSchedule[i] = { ...slot, status: "skipped", pickId: null };
      }
    }
    return {
      nextSchedule,
      nextSlotIndex: nextSchedule.length,
      isCompleted: true,
    };
  }

  // Pula automaticamente todos os slots futuros de clubes que já completaram a cota total
  for (let i = params.completedSlotIndex + 1; i < nextSchedule.length; i += 1) {
    const candidateSlot = nextSchedule[i]!;
    if (candidateSlot.status !== "pending") continue;
    const clubCount = params.picksCountByClub.get(candidateSlot.clubId) ?? 0;
    if (clubCount >= params.targetSquadSize) {
      nextSchedule[i] = { ...candidateSlot, status: "skipped", pickId: null };
    }
  }

  let nextSlotIndex = -1;
  for (let i = params.completedSlotIndex + 1; i < nextSchedule.length; i += 1) {
    if (nextSchedule[i]!.status === "pending") {
      nextSlotIndex = i;
      break;
    }
  }

  if (nextSlotIndex === -1 && params.remainingPoolCount > 0) {
    const lastSlot = nextSchedule[nextSchedule.length - 1];
    const nextRound = (lastSlot?.roundNumber ?? 0) + 1;
    let nextPickNumber = (lastSlot?.overallPickNumber ?? 0) + 1;
    nextSlotIndex = nextSchedule.length;
    let pickInRound = 1;

    for (const clubId of incompleteClubs) {
      nextSchedule.push({
        slotIndex: nextSchedule.length,
        overallPickNumber: nextPickNumber++,
        roundNumber: nextRound,
        pickInRound: pickInRound++,
        clubId,
        requiredCategory: null,
        status: "pending",
        pickId: null,
      });
    }
  }

  if (nextSlotIndex === -1) {
    return {
      nextSchedule,
      nextSlotIndex: nextSchedule.length,
      isCompleted: true,
    };
  }

  nextSchedule[nextSlotIndex] = {
    ...nextSchedule[nextSlotIndex]!,
    status: "active",
  };

  return {
    nextSchedule,
    nextSlotIndex,
    isCompleted: false,
  };
}

/**
 * Liquida o lote ativo do Leilão de Abertura, transferindo o atleta ao maior lance
 * e avançando o cronograma de nomeações via `advanceOpeningAuctionSchedule`.
 */
export function settleOpeningAuctionLot(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.config.draftMode !== "opening_auction") {
    return {
      ok: false,
      code: "DRAFT_AUCTION_UNSUPPORTED_MODE",
      messageKey: "draft.room.auction_unsupported_mode",
      state,
      message: "Liquidação de lotes só é permitida no modo Leilão de Abertura.",
    };
  }

  if (state.status !== "live") {
    return {
      ok: false,
      code: "DRAFT_ROOM_NOT_LIVE",
      messageKey: "draft.room.not_live",
      state,
      message: "Não é possível liquidar lotes enquanto a sala estiver pausada.",
    };
  }

  const lot = state.activeAuction;
  if (!lot) {
    return {
      ok: false,
      code: "DRAFT_AUCTION_NO_ACTIVE_LOT",
      messageKey: "draft.room.auction_no_active_lot",
      state,
      message: "Não há lote ativo na mesa para liquidar.",
    };
  }

  const winnerClub = state.clubs.find((c) => c.id === lot.leadingClubId);
  if (!winnerClub) {
    return {
      ok: false,
      code: "DRAFT_CLUB_NOT_IN_ROOM",
      messageKey: "draft.room.club_not_in_room",
      state,
      message: "Clube vencedor não encontrado no estado do draft.",
    };
  }

  if (state.picks.some((pick) => pick.playerId === lot.playerId)) {
    return {
      ok: false,
      code: "DRAFT_PLAYER_ALREADY_DRAFTED",
      messageKey: "draft.room.player_already_drafted",
      state,
      message: `${lot.playerName} já foi alocado em outro elenco.`,
    };
  }

  if (winnerClub.remainingBudget < lot.currentBid) {
    return {
      ok: false,
      code: "DRAFT_AUCTION_INSUFFICIENT_BUDGET",
      messageKey: "draft.room.auction_insufficient_budget",
      state,
      message: `${winnerClub.name} não possui saldo suficiente para liquidar ${lot.playerName}.`,
    };
  }

  const nextSeq = state.sequence + 1;
  const pickId = `pick-auc-${state.federationId}-${lot.overallPickNumber}-${nextSeq}`;

  const settledPick: DraftPickRecord = {
    id: pickId,
    federationId: state.federationId,
    sequence: nextSeq,
    overallPickNumber: lot.overallPickNumber,
    roundNumber: lot.roundNumber,
    clubId: winnerClub.id,
    playerId: lot.playerId,
    playerName: lot.playerName,
    playerPosition: lot.playerPosition,
    category: lot.category,
    overall: lot.overall,
    nationality: lot.nationality,
    originalClub: lot.originalClub,
    source: "auction_win",
    pricePaid: lot.currentBid,
    pickedByName: winnerClub.managerName ?? actor.name,
    pickedAtMs: nowMs,
    configVersion: state.config.configVersion,
  };

  const nextClubs = state.clubs.map((club) =>
    club.id === winnerClub.id
      ? {
          ...club,
          remainingBudget: Math.max(0, club.remainingBudget - lot.currentBid),
        }
      : club,
  );

  const nextPicks = [...state.picks, settledPick];
  const totalTarget = getTotalTargetPlayers(state.config.positionCounts);
  const picksCountByClub = new Map<string, number>();
  for (const club of nextClubs) {
    picksCountByClub.set(club.id, getClubPicks(nextPicks, club.id).length);
  }
  const draftedIdsAfter = new Set(nextPicks.map((p) => p.playerId));
  const remainingPoolCount = state.pool.filter(
    (p) => !draftedIdsAfter.has(p.id),
  ).length;

  const clubOrder = [...nextClubs]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((club) => club.id);

  const advancedSchedule = advanceOpeningAuctionSchedule({
    schedule: state.schedule,
    completedSlotIndex: state.currentSlotIndex,
    pickId,
    clubOrder,
    targetSquadSize: totalTarget,
    picksCountByClub,
    remainingPoolCount,
  });

  const nextSchedule = advancedSchedule.nextSchedule;
  const nextSlotIndex = advancedSchedule.nextSlotIndex;
  const isCompleted = advancedSchedule.isCompleted;

  const nextShortlists: Record<string, string[]> = {};
  for (const [cid, list] of Object.entries(state.shortlistsByClubId)) {
    nextShortlists[cid] = list.filter((id) => id !== lot.playerId);
  }

  const auditEntry: DraftRoomAuditEntry = {
    id: `draft-audit-${state.federationId}-${nextSeq}`,
    sequence: nextSeq,
    action: "auction_settled",
    actorName: actor.name,
    actorRole: actor.role,
    summary: `Martelo batido! ${winnerClub.name} arrematou ${lot.playerName} (${lot.playerPosition} • OVR ${lot.overall}) por ${formatDraftCurrency(lot.currentBid, state.config.currencySymbol)}.`,
    configVersion: state.config.configVersion,
    timestampMs: nowMs,
    ruleWarningsCount: 0,
  };

  const nextAuditLog = [auditEntry, ...state.auditLog].slice(0, 120);
  let finalSeq = nextSeq;
  if (isCompleted) {
    finalSeq += 1;
    nextAuditLog.unshift({
      id: `draft-audit-${state.federationId}-${finalSeq}`,
      sequence: finalSeq,
      action: "room_completed",
      actorName: "Motor de Leilão",
      actorRole: "system",
      summary: `Leilão de Abertura da ${state.seasonLabel} encerrado oficialmente. Todos os elencos foram fechados.`,
      configVersion: state.config.configVersion,
      timestampMs: nowMs,
      ruleWarningsCount: 0,
    });
  }

  const nextState: DraftRoomState = {
    ...state,
    status: isCompleted ? "completed" : "live",
    clubs: nextClubs,
    schedule: nextSchedule,
    currentSlotIndex: nextSlotIndex,
    turnStartedAtMs: isCompleted ? null : nowMs,
    turnEndsAtMs: isCompleted
      ? null
      : nowMs + state.config.pickTimerSeconds * 1000,
    picks: nextPicks,
    activeAuction: null,
    shortlistsByClubId: nextShortlists,
    auditLog: nextAuditLog.slice(0, 120),
    sequence: finalSeq,
    version: state.version + 1,
  };

  if (!isCompleted) {
    const { policy: pricingPolicy } = resolveRoomOpeningBidPolicy(state.config);
    const nextWitness = getDraftRoomFeasibilityEvaluator(
      state,
    ).checkHypotheticalPick(winnerClub.id, {
      id: lot.playerId,
      category: lot.category,
      overall: lot.overall,
      openingBid: computeOpeningAuctionBid(lot.overall, pricingPolicy),
    }).witness;
    if (nextWitness) {
      seededWitnessCache.set(nextState, nextWitness);
    }
  }

  return {
    ok: true,
    state: nextState,
    message: `Vendido! ${lot.playerName} arrematado por ${winnerClub.name} (${formatDraftCurrency(lot.currentBid, state.config.currencySymbol)}).`,
  };
}

/**
 * Seleciona deterministicamente o melhor candidato válido para um clube no turno atual,
 * priorizando a fila pessoal (shortlist) quando aplicável.
 */
export function selectAutoPickCandidate(
  state: DraftRoomState,
  clubId: string,
  policy: "best_fit" | "random_fit",
  nowMs: number,
): { player: DraftPlayer; source: DraftPickSource } | null {
  const draftedIds = new Set(state.picks.map((pick) => pick.playerId));
  const shortlist = state.shortlistsByClubId[clubId] ?? [];
  const poolById = new Map(state.pool.map((player) => [player.id, player]));

  for (const playerId of shortlist) {
    if (draftedIds.has(playerId)) continue;
    const candidate = poolById.get(playerId);
    if (!candidate) continue;
    const check = validateDraftPick(state, {
      clubId,
      playerId: candidate.id,
      nowMs,
      ignoreRoomStatus: true,
      ignoreTurnCheck: true,
    });
    if (check.valid) {
      return { player: candidate, source: "auto_pick_shortlist" };
    }
  }

  const availablePool = state.pool.filter(
    (candidate) => !draftedIds.has(candidate.id),
  );
  if (availablePool.length === 0) {
    return null;
  }

  // Regra: A14-13 — short-circuit por `overall DESC` em `best_fit`, evitando executar o solver
  // Min-Cost Max-Flow sobre todos os 5.000 jogadores da pool quando o primeiro elegível já serve.
  if (policy === "best_fit") {
    const orderedByOverall = [...availablePool].sort((a, b) => {
      if (b.overall !== a.overall) return b.overall - a.overall;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    for (const candidate of orderedByOverall) {
      const check = validateDraftPick(state, {
        clubId,
        playerId: candidate.id,
        nowMs,
        ignoreRoomStatus: true,
        ignoreTurnCheck: true,
      });
      if (check.valid) {
        return { player: candidate, source: "auto_pick_best" };
      }
    }
    return null;
  }

  // Regra: DRF-TMO-01 / A14-13 — embaralhamento determinístico Fisher-Yates com short-circuit
  // preserva distribuição uniforme sobre os candidatos válidos sem avaliar a pool inteira.
  const rng = createSeededRng(
    `${state.config.seed}:auto-random:${state.sequence}:${clubId}`,
  );
  const shuffled = [...availablePool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = tmp;
  }
  for (const candidate of shuffled) {
    const check = validateDraftPick(state, {
      clubId,
      playerId: candidate.id,
      nowMs,
      ignoreRoomStatus: true,
      ignoreTurnCheck: true,
    });
    if (check.valid) {
      return { player: candidate, source: "auto_pick_random" };
    }
  }
  return null;
}

function skipActiveTurnSlot(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
  reasonSummary: string,
): DraftActionResult {
  const activeSlot = state.schedule[state.currentSlotIndex]!;
  let advanced: {
    nextSchedule: DraftTurnSlot[];
    nextSlotIndex: number;
    isCompleted: boolean;
    turnStartedAtMs: number | null;
    turnEndsAtMs: number | null;
  };
  if (state.config.draftMode === "opening_auction") {
    const totalTarget = getTotalTargetPlayers(state.config.positionCounts);
    const picksCountByClub = new Map<string, number>();
    for (const club of state.clubs) {
      picksCountByClub.set(club.id, getClubPicks(state.picks, club.id).length);
    }
    const draftedIds = new Set(state.picks.map((pick) => pick.playerId));
    const remainingPoolCount = state.pool.filter(
      (player) => !draftedIds.has(player.id),
    ).length;
    const clubOrder = [...state.clubs]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((club) => club.id);
    const aucAdvanced = advanceOpeningAuctionSchedule({
      schedule: state.schedule,
      completedSlotIndex: state.currentSlotIndex,
      pickId: null,
      slotStatus: "skipped",
      clubOrder,
      targetSquadSize: totalTarget,
      picksCountByClub,
      remainingPoolCount,
    });
    advanced = {
      ...aucAdvanced,
      turnStartedAtMs: aucAdvanced.isCompleted ? null : nowMs,
      turnEndsAtMs: aucAdvanced.isCompleted
        ? null
        : nowMs + state.config.pickTimerSeconds * 1000,
    };
  } else {
    advanced = advanceScheduleAfterSlot({
      schedule: state.schedule,
      completedSlotIndex: state.currentSlotIndex,
      status: "skipped",
      pickId: null,
      pickTimerSeconds: state.config.pickTimerSeconds,
      nowMs,
    });
  }

  const { nextSequence, nextAuditLog } = appendAuditEntry(state, {
    action: "turn_skipped",
    actorName: actor.name,
    actorRole: actor.role,
    summary: reasonSummary,
    timestampMs: nowMs,
    ruleWarningsCount: 1,
  });

  let finalSeq = nextSequence;
  const finalAudit = [...nextAuditLog];
  if (advanced.isCompleted) {
    finalSeq += 1;
    finalAudit.unshift({
      id: `draft-audit-${state.federationId}-${finalSeq}`,
      sequence: finalSeq,
      action: "room_completed",
      actorName: "Motor Oficial de Draft",
      actorRole: "system",
      summary: `Todos os turnos do draft da ${state.seasonLabel} foram encerrados. Temporada pronta para liberação.`,
      configVersion: state.config.configVersion,
      timestampMs: nowMs,
      ruleWarningsCount: 0,
    });
  }

  return {
    ok: true,
    state: {
      ...state,
      status: advanced.isCompleted ? "completed" : "live",
      schedule: advanced.nextSchedule,
      currentSlotIndex: advanced.nextSlotIndex,
      turnStartedAtMs: advanced.turnStartedAtMs,
      turnEndsAtMs: advanced.turnEndsAtMs,
      auditLog: finalAudit.slice(0, 120),
      sequence: finalSeq,
      version: state.version + 1,
    },
    message: `Turno #${activeSlot.overallPickNumber} pulado.`,
  };
}

/**
 * Executa a política de timeout configurada quando o relógio do turno zera
 * (ou quando o organizador força o avanço do turno).
 */
export function resolveTurnTimeout(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
  options?: { forceAutoPick?: boolean },
): DraftActionResult {
  if (state.status !== "live") {
    return {
      ok: false,
      code: "DRAFT_ROOM_NOT_LIVE",
      messageKey: "draft.room.not_live",
      state,
      message: "O draft não está ao vivo para processar timeout.",
    };
  }

  if (state.config.draftMode === "opening_auction" && state.activeAuction) {
    return settleOpeningAuctionLot(state, actor, nowMs);
  }

  const activeSlot = state.schedule[state.currentSlotIndex];
  if (!activeSlot || activeSlot.status !== "active") {
    return {
      ok: false,
      code: "DRAFT_NO_ACTIVE_SLOT",
      messageKey: "draft.room.no_active_slot",
      state,
      message: "Não há turno ativo no momento.",
    };
  }

  const activeClub = state.clubs.find((c) => c.id === activeSlot.clubId);

  // Regra: DRF-TMO-01 — auto-pick garantido ao esgotar o relógio (auto_pick_best_fit | auto_pick_random_fit)
  const candidate = selectAutoPickCandidate(
    state,
    activeSlot.clubId,
    !options?.forceAutoPick &&
      state.config.timeoutPolicy === "auto_pick_random_fit"
      ? "random_fit"
      : "best_fit",
    nowMs,
  );

  if (!candidate) {
    return skipActiveTurnSlot(
      state,
      actor,
      nowMs,
      `Pick #${activeSlot.overallPickNumber} pulado: nenhum atleta elegível restante para ${activeClub?.name ?? activeSlot.clubId}.`,
    );
  }

  if (state.config.draftMode === "opening_auction") {
    return nominateAuctionPlayer(state, {
      clubId: activeSlot.clubId,
      playerId: candidate.player.id,
      actor,
      nowMs,
    });
  }

  return submitDraftPick(state, {
    clubId: activeSlot.clubId,
    playerId: candidate.player.id,
    actor,
    source: candidate.source,
    nowMs,
  });
}

/**
 * Re-sorteia a seed no modo Sorteio Balanceado Pós-Deploy respeitando `maxPostDeployRerolls`,
 * criando uma nova versão de snapshot (`configVersion + 1`) para rastreabilidade completa.
 */
export function rerollBalancedDraftRoom(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
  customSeed?: string,
): DraftActionResult {
  if (state.config.draftMode !== "balanced_auto") {
    return {
      ok: false,
      code: "DRAFT_REROLL_UNSUPPORTED_MODE",
      messageKey: "draft.room.reroll_unsupported_mode",
      state,
      message: "Re-sorteio por seed só existe no modo Sorteio Balanceado.",
    };
  }
  if (state.status !== "live") {
    return {
      ok: false,
      code: "DRAFT_ROOM_NOT_LIVE",
      messageKey: "draft.room.not_live",
      state,
      message: "Inicie o sorteio ao vivo antes de re-sortear a seed.",
    };
  }
  if (
    !state.config.allowPostDeployReroll ||
    state.rerollsUsed >= state.config.maxPostDeployRerolls
  ) {
    return {
      ok: false,
      code: "DRAFT_REROLL_LIMIT_REACHED",
      messageKey: "draft.room.reroll_limit_reached",
      state,
      message: `Limite de ${state.config.maxPostDeployRerolls} re-sorteio(s) pós-deploy atingido.`,
    };
  }

  const nextRerollCount = state.rerollsUsed + 1;
  const nextConfigVersion = state.config.configVersion + 1;
  const nextSeed =
    customSeed?.trim() || deriveNextSeed(state.config.seed, nextRerollCount);
  const setup = buildDraftSetupContextFromState(state);
  const nextConfig: DraftRoomConfigSnapshot = {
    ...state.config,
    configVersion: nextConfigVersion,
    seed: nextSeed,
    snapshotFingerprint: computeDraftSnapshotFingerprint(setup, {
      configVersion: nextConfigVersion,
      draftMode: state.config.draftMode,
      balanceOvrEnabled: state.config.balanceOvrEnabled,
      maxOvrSpreadTenths: state.config.maxOvrSpreadTenths,
      clubOrderMode: state.config.clubOrderMode,
      divisionPriority: state.config.divisionPriority,
      manualClubOrder: state.clubs.map((c) => c.id),
      seed: nextSeed,
    }),
  };

  const simConfig = buildDraftConfigForSimulator(
    nextConfig,
    state.clubs.map((c) => c.id),
  );
  const simulation = simulateBalancedDraft(setup, simConfig);

  const { nextSequence, nextAuditLog } = appendAuditEntry(
    state,
    {
      action: "balanced_rerolled",
      actorName: actor.name,
      actorRole: actor.role,
      summary: `${actor.name} executou re-sorteio #${nextRerollCount} com seed ${nextSeed} (v${nextConfigVersion} • desvio OVR ${formatOvrAverage(simulation.metrics.ovrSpread)}).`,
      timestampMs: nowMs,
      ruleWarningsCount: simulation.ruleAudits.filter(
        (item) => item.status === "warning",
      ).length,
    },
    nextConfigVersion,
  );

  return {
    ok: true,
    state: {
      ...state,
      config: nextConfig,
      balancedSimulation: simulation,
      rerollsUsed: nextRerollCount,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: state.version + 1,
    },
    message: `Re-sorteio #${nextRerollCount} concluído com seed ${nextSeed} (v${nextConfigVersion}).`,
  };
}

/**
 * Trava oficialmente o resultado do Sorteio Balanceado Pós-Deploy (ou encerra
 * a mesa preenchendo turnos restantes via auto-pick determinístico garantido).
 */
export function finalizeDraftRoom(
  state: DraftRoomState,
  actor: DraftRoomActor,
  nowMs: number,
): DraftActionResult {
  if (state.status === "completed") {
    return { ok: true, state, message: "O draft já está concluído." };
  }

  if (state.config.draftMode === "balanced_auto") {
    const setup = buildDraftSetupContextFromState(state);
    const simConfig = buildDraftConfigForSimulator(
      state.config,
      state.clubs.map((c) => c.id),
    );
    const simulation =
      state.balancedSimulation ?? simulateBalancedDraft(setup, simConfig);

    if (simulation.hasHardRuleFailures) {
      return {
        ok: false,
        code: "DRAFT_SIMULATION_HARD_FAILURES",
        messageKey: "draft.room.simulation_hard_failures",
        state,
        message:
          "A simulação atual possui falhas rígidas de regra. Re-sorteie antes de travar oficialmente.",
      };
    }

    const prePicks = state.picks.filter((p) => p.source === "pre_allocated");
    const completedPicks: DraftPickRecord[] = [...prePicks];
    const remainingPlayersByClub = new Map<
      string,
      Array<{ player: DraftPlayer; category: PositionCategory }>
    >();

    for (const clubResult of simulation.clubResults) {
      remainingPlayersByClub.set(
        clubResult.club.id,
        clubResult.players
          .filter((entry) => entry.source !== "pre_allocated")
          .sort((a, b) => b.player.overall - a.player.overall)
          .map((entry) => ({
            player: entry.player,
            category: entry.category,
          })),
      );
    }

    let seq = state.sequence;
    const filledSchedule: DraftTurnSlot[] = state.schedule.map((slot) => {
      const queue = remainingPlayersByClub.get(slot.clubId);
      const nextEntry = queue?.shift() ?? null;
      if (!nextEntry) {
        return { ...slot, status: "skipped" };
      }
      seq += 1;
      const pickId = `pick-bal-${state.federationId}-${slot.overallPickNumber}-${seq}`;
      completedPicks.push({
        id: pickId,
        federationId: state.federationId,
        sequence: seq,
        overallPickNumber: slot.overallPickNumber,
        roundNumber: slot.roundNumber,
        clubId: slot.clubId,
        playerId: nextEntry.player.id,
        playerName: nextEntry.player.name,
        playerPosition: nextEntry.player.position,
        category: nextEntry.category,
        overall: nextEntry.player.overall,
        nationality: nextEntry.player.nationality,
        originalClub: nextEntry.player.originalClub,
        source: "balanced_draw",
        pricePaid: null,
        pickedByName: actor.name,
        pickedAtMs: nowMs,
        configVersion: state.config.configVersion,
      });
      return { ...slot, status: "picked", pickId };
    });

    const auditSeq = seq + 1;
    const auditEntry: DraftRoomAuditEntry = {
      id: `draft-audit-${state.federationId}-${auditSeq}`,
      sequence: auditSeq,
      action: "room_completed",
      actorName: actor.name,
      actorRole: actor.role,
      summary: `${actor.name} travou oficialmente o Sorteio Balanceado (seed ${state.config.seed} • desvio ${formatOvrAverage(simulation.metrics.ovrSpread)}). Temporada liberada!`,
      configVersion: state.config.configVersion,
      timestampMs: nowMs,
      ruleWarningsCount: 0,
    };

    return {
      ok: true,
      state: {
        ...state,
        status: "completed",
        schedule: filledSchedule,
        currentSlotIndex: filledSchedule.length,
        turnStartedAtMs: null,
        turnEndsAtMs: null,
        pausedRemainingMs: null,
        picks: completedPicks,
        balancedSimulation: simulation,
        auditLog: [auditEntry, ...state.auditLog].slice(0, 120),
        sequence: auditSeq,
        version: state.version + 1,
      },
      message:
        "Draft oficial travado! Os elencos foram sincronizados e a temporada está liberada.",
    };
  }

  let working =
    state.status === "lobby"
      ? startDraftRoom(state, actor, nowMs).state
      : state.status === "paused"
        ? resumeDraftRoom(state, actor, nowMs).state
        : state;

  let guard = 0;
  const maxIterations = Math.max(500, working.schedule.length * 6);
  while (working.status === "live" && guard < maxIterations) {
    guard += 1;
    const step =
      working.config.draftMode === "opening_auction" && working.activeAuction
        ? settleOpeningAuctionLot(working, actor, nowMs + guard * 1000)
        : resolveTurnTimeout(working, actor, nowMs + guard * 1000, {
            forceAutoPick: true,
          });

    if (!step.ok || step.state === working) {
      break;
    }
    working = step.state;
  }

  if (working.status !== "completed") {
    const { nextSequence, nextAuditLog } = appendAuditEntry(working, {
      action: "room_completed",
      actorName: actor.name,
      actorRole: actor.role,
      summary: `${actor.name} encerrou oficialmente o draft da ${working.seasonLabel}.`,
      timestampMs: nowMs + (guard + 1) * 1000,
      ruleWarningsCount: 0,
    });
    working = {
      ...working,
      status: "completed",
      activeAuction: null,
      turnStartedAtMs: null,
      turnEndsAtMs: null,
      pausedRemainingMs: null,
      auditLog: nextAuditLog,
      sequence: nextSequence,
      version: working.version + 1,
    };
  }

  return {
    ok: true,
    state: working,
    message:
      "Draft concluído oficialmente! Todos os elencos foram sincronizados e a temporada está liberada.",
  };
}

export function toggleShortlistPlayer(
  state: DraftRoomState,
  clubId: string,
  playerId: string,
): DraftRoomState {
  const current = state.shortlistsByClubId[clubId] ?? [];
  const exists = current.includes(playerId);
  const nextList = exists
    ? current.filter((id) => id !== playerId)
    : [...current, playerId];

  return {
    ...state,
    shortlistsByClubId: {
      ...state.shortlistsByClubId,
      [clubId]: nextList,
    },
  };
}

export function moveShortlistPlayer(
  state: DraftRoomState,
  clubId: string,
  playerId: string,
  direction: "up" | "down",
): DraftRoomState {
  const current = [...(state.shortlistsByClubId[clubId] ?? [])];
  const idx = current.indexOf(playerId);
  if (idx === -1) return state;

  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= current.length) return state;

  const tmp = current[idx]!;
  current[idx] = current[swapIdx]!;
  current[swapIdx] = tmp;

  return {
    ...state,
    shortlistsByClubId: {
      ...state.shortlistsByClubId,
      [clubId]: current,
    },
  };
}

/**
 * Calcula resumo O(n) completo por clube para a barra lateral e aba Elencos & Regras.
 */
export function computeClubDraftSummaries(
  state: DraftRoomState,
): ClubDraftRoomSummary[] {
  const targetPlayers = getTotalTargetPlayers(state.config.positionCounts);
  const positionTargets: Record<PositionCategory, number> = {
    GK: state.config.positionCounts.goalkeepers,
    DEF: state.config.positionCounts.defenders,
    MID: state.config.positionCounts.midfielders,
    FWD: state.config.positionCounts.forwards,
  };

  return state.clubs.map((club) => {
    const picks = getClubPicks(state.picks, club.id);
    const positionCounts = countClubPositions(picks);
    const positionRemaining: Record<PositionCategory, number> = {
      GK: Math.max(0, positionTargets.GK - positionCounts.GK),
      DEF: Math.max(0, positionTargets.DEF - positionCounts.DEF),
      MID: Math.max(0, positionTargets.MID - positionCounts.MID),
      FWD: Math.max(0, positionTargets.FWD - positionCounts.FWD),
    };

    const overalls = picks.map((p) => p.overall);
    const avgOvr =
      overalls.length > 0
        ? Number(
            (overalls.reduce((s, v) => s + v, 0) / overalls.length).toFixed(2),
          )
        : 0;
    const topEleven = [...overalls].sort((a, b) => b - a).slice(0, 11);
    const startingElevenAvgOvr =
      topEleven.length > 0
        ? Number(
            (topEleven.reduce((s, v) => s + v, 0) / topEleven.length).toFixed(
              2,
            ),
          )
        : 0;

    const overallRuleCompliance = evaluateOverallRulesCompliance(
      overalls,
      state.config.overallRules,
    );

    const quotasDone = POSITION_CATEGORY_ORDER.every(
      (cat) => positionCounts[cat] >= positionTargets[cat],
    );
    const rulesDone = overallRuleCompliance.every((rule) => rule.satisfied);

    const { policy: pricingPolicy } = resolveRoomOpeningBidPolicy(state.config);
    const activeLotPlayer: FeasibilityPlayerInput | undefined =
      state.config.draftMode === "opening_auction" && state.activeAuction
        ? {
            id: state.activeAuction.playerId,
            category: state.activeAuction.category,
            overall: state.activeAuction.overall,
            openingBid: computeOpeningAuctionBid(
              state.activeAuction.overall,
              pricingPolicy,
            ),
          }
        : undefined;

    return {
      club,
      picks,
      totalPlayers: picks.length,
      targetPlayers,
      remainingSlots: Math.max(0, targetPlayers - picks.length),
      averageOvr: avgOvr,
      startingElevenAvgOvr,
      positionCounts,
      positionTargets,
      positionRemaining,
      overallRuleCompliance,
      allRulesSatisfied:
        picks.length >= targetPlayers && quotasDone && rulesDone,
      maxAllowedBid: computeClubMaxAllowedBid(
        state,
        club,
        picks.length,
        activeLotPlayer && positionRemaining[activeLotPlayer.category] > 0
          ? activeLotPlayer
          : undefined,
      ),
    };
  });
}

export function computeDraftRoomKpis(
  state: DraftRoomState,
  summaries: readonly ClubDraftRoomSummary[],
): DraftRoomKpiSummary {
  const totalScheduledSlots = state.schedule.length;
  const completedSlots = state.schedule.filter(
    (slot) => slot.status === "picked",
  ).length;
  const skippedSlots = state.schedule.filter(
    (slot) => slot.status === "skipped",
  ).length;
  const remainingSlots = Math.max(
    0,
    totalScheduledSlots - completedSlots - skippedSlots,
  );
  const progressPercent =
    totalScheduledSlots > 0
      ? Math.round(
          ((completedSlots + skippedSlots) / totalScheduledSlots) * 100,
        )
      : state.status === "completed"
        ? 100
        : 0;

  const activeSlot =
    state.status === "live" || state.status === "paused"
      ? (state.schedule[state.currentSlotIndex] ?? null)
      : null;
  const activeClub = activeSlot
    ? (state.clubs.find((c) => c.id === activeSlot.clubId) ?? null)
    : null;

  const totalRounds = state.schedule.reduce(
    (max, slot) => Math.max(max, slot.roundNumber),
    0,
  );
  const currentRound =
    activeSlot?.roundNumber ?? (state.status === "completed" ? totalRounds : 1);

  const draftedIds = new Set(state.picks.map((pick) => pick.playerId));
  const availablePoolCount = state.pool.filter(
    (player) => !draftedIds.has(player.id),
  ).length;
  const surplusProjected = Math.max(0, availablePoolCount - remainingSlots);

  const clubAvgs = summaries
    .filter((summary) => summary.totalPlayers > 0)
    .map((summary) => summary.averageOvr);
  const ovrSpread =
    clubAvgs.length >= 2
      ? Number((Math.max(...clubAvgs) - Math.min(...clubAvgs)).toFixed(2))
      : 0;

  const clubsCompliantCount = summaries.filter(
    (summary) => summary.allRulesSatisfied,
  ).length;

  return {
    totalScheduledSlots,
    completedSlots,
    skippedSlots,
    remainingSlots,
    progressPercent,
    currentRound,
    totalRounds,
    availablePoolCount,
    totalPoolCount: state.pool.length,
    surplusProjected,
    activeClub,
    activeSlot,
    ovrSpread,
    clubsCompliantCount,
    totalClubs: state.clubs.length,
  };
}
