import axios from "axios";
import { api } from "./api";
import type {
  ClubFinanceState,
  ClubPayrollSummary,
  FederationFinancePolicy,
  FinanceAuditEntry,
  FinanceRole,
  FinancialLedgerEntry,
  LeagueClubFinanceRow,
  LedgerBalanceSummary,
  LedgerCategoryGroup,
  LedgerDirection,
  LedgerEntryCategory,
  PayrollContractOrigin,
  PayrollPlayerRow,
} from "../types/finances";
import type { PositionCategory } from "../types/players";

export interface FinanceSeasonOptionApi {
  id: string;
  number: number;
  name: string;
  status: string;
  isLiveDraftPending: boolean;
}

export interface FinanceDivisionApi {
  id: string;
  name: string;
  acronym: string;
  divisionLevel: number;
  color: string;
  clubsCount: number;
}

export interface LeagueClubFinanceRowApi {
  clubId: string;
  clubName: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  managerName: string | null;
  managerUsername: string | null;
  isCurrentUserClub: boolean;
  isEconomyFrozen: boolean;
  isMasked: boolean;
  canInspect: boolean;
  accountingBalance: number | null;
  availableBalance: number | null;
  escrowReserved: number | null;
  estimatedRoundPayroll: number | null;
  transferMargin: number | null;
  salaryCapUsagePercent: number | null;
  averageOvr: number | null;
  squadCount: number;
  currentRoundNumber: number;
  standingPosition: number | null;
}

export interface FederationFinancesOverviewApiResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    currencySymbol: string;
    currencyPreset: string;
    economyModel: string | null;
    patchUsed: string;
    organizerName: string;
  };
  viewer: {
    role: FinanceRole;
    clubId: string | null;
    canWriteTreasury: boolean;
    canInspectAllClubs: boolean;
    defaultInspectClubId: string | null;
  };
  activeSeason: FinanceSeasonOptionApi | null;
  selectedSeason: FinanceSeasonOptionApi | null;
  seasons: FinanceSeasonOptionApi[];
  divisions: FinanceDivisionApi[];
  policy: FederationFinancePolicy;
  clubs: LeagueClubFinanceRowApi[];
  recentAuditLogs: FinanceAuditEntry[];
}

export interface ClubFinancialAccountApi {
  id: string;
  federationId: string;
  clubId: string;
  accountingBalance: number;
  availableBalance: number;
  escrowReserved: number;
  maxBidPower: number;
  lastSequence: number;
  currentRoundNumber: number;
  version: number;
  updatedAtIso: string;
}

export interface FinancialLedgerEntryApi {
  id: string;
  federationId: string;
  clubId: string;
  seasonId: string;
  sequence: number;
  direction: LedgerDirection;
  amount: number;
  signedAmount: number;
  escrowDelta: number;
  runningBalance: number;
  category: LedgerEntryCategory;
  description: string;
  causeRef: string;
  counterpartyLabel: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: FinanceRole | "system";
  idempotencyKey: string;
  reversedEntryId: string | null;
  isReversed: boolean;
  roundNumber: number | null;
  createdAtIso: string;
  metadata: Record<string, unknown>;
}

export interface ClubPayrollPlayerApi {
  playerId: string;
  shirtNumber: number;
  name: string;
  position: string;
  positionCategory: PositionCategory;
  overall: number;
  age: number;
  roundSalary: number;
  seasonSalary: number;
  remainingSeasonSalary: number;
  payrollSharePercent: number;
  marketValue: number;
  contractOrigin: PayrollContractOrigin;
  isOnLoan: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
}

export interface ClubPayrollSummaryApi {
  players: ClubPayrollPlayerApi[];
  totalPlayersCount: number;
  totalRoundSalary: number;
  totalSeasonSalary: number;
  remainingSeasonSalary: number;
  salaryCapAmount: number;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
  sectorBreakdown: Array<{
    category: PositionCategory;
    label: string;
    playersCount: number;
    roundSalary: number;
    sharePercent: number;
    averageOverall: number;
  }>;
  topEarners: ClubPayrollPlayerApi[];
}

export interface ClubFinanceLedgerApiResponse {
  club: {
    id: string;
    name: string;
    abbreviation: string;
    logoUrl: string;
    divisionId: string;
    divisionName: string;
    divisionLevel: number;
    isEconomyFrozen: boolean;
    managerName: string | null;
    managerUsername: string | null;
  };
  policy: FederationFinancePolicy;
  account: ClubFinancialAccountApi;
  summary: {
    availableBalance: number;
    escrowReserved: number;
    accountingBalance: number;
    maxBidPower: number;
    openingBalance: number;
    totalOperationalCredits: number;
    totalOperationalDebits: number;
    netSeasonFlow: number;
    entriesCount: number;
    reversalsCount: number;
    integrityVerified: boolean;
    ledgerChecksum: string;
  };
  entries: FinancialLedgerEntryApi[];
  totalFilteredCount: number;
  nextCursorSequence: number | null;
  payroll: ClubPayrollSummaryApi;
  auditLogs: FinanceAuditEntry[];
}

export interface PostAdminAdjustmentApiPayload {
  direction: LedgerDirection;
  category:
    | "admin_adjustment"
    | "fine"
    | "match_bonus"
    | "season_prize"
    | "cup_prize";
  amount: number;
  description: string;
  causeRef?: string;
  counterpartyLabel?: string;
  idempotencyKey: string;
}

export interface PostAdminAdjustmentApiResponse {
  idempotentHit: boolean;
  entry: FinancialLedgerEntryApi;
  account: ClubFinancialAccountApi;
}

export interface ReverseLedgerEntryApiPayload {
  reason: string;
  idempotencyKey?: string;
}

export interface ReverseLedgerEntryApiResponse {
  idempotentHit: boolean;
  entry: FinancialLedgerEntryApi;
  account: ClubFinancialAccountApi;
}

export interface BillPayrollRoundApiPayload {
  roundNumber: number;
  clubId?: string;
  idempotencyKey?: string;
}

export interface BilledClubPayrollResultApi {
  clubId: string;
  clubName: string;
  status: "billed" | "already_billed" | "skipped_frozen" | "no_entries";
  postedEntryIds: string[];
  totalCredits: number;
  totalDebits: number;
  netDelta: number;
  availableBalanceAfter: number;
}

export interface BillPayrollRoundApiResponse {
  idempotentHit: boolean;
  seasonId: string;
  roundNumber: number;
  billedClubsCount: number;
  alreadyBilledClubsCount: number;
  skippedFrozenClubsCount: number;
  totalEntriesPosted: number;
  clubs: BilledClubPayrollResultApi[];
}

export interface ReconciliationDiffApi {
  isConsistent: boolean;
  expectedAvailableBalance: number;
  expectedEscrowReserved: number;
  expectedAccountingBalance: number;
  expectedLastSequence: number;
  actualAvailableBalance: number;
  actualEscrowReserved: number;
  actualAccountingBalance: number;
  actualLastSequence: number;
  availableBalanceDiff: number;
  escrowReservedDiff: number;
  accountingBalanceDiff: number;
  sequenceDiff: number;
}

export interface ReconcileClubAccountApiResponse {
  repaired: boolean;
  diff: ReconciliationDiffApi;
  account: ClubFinancialAccountApi;
}

export interface FinanceApiErrorInfo {
  statusCode: number | null;
  code: string | null;
  message: string;
}

export function mapFinanceApiErrorMessage(
  code: string | null,
  fallback: string,
): string {
  switch (code) {
    case "FINANCE_ACCOUNT_NOT_FOUND":
      return "Conta financeira do clube não encontrada nesta federação.";
    case "FEDERATION_NOT_FOUND":
    case "FEDERATION_NOT_FOUND_OR_FORBIDDEN":
      return "Federação não encontrada ou você não possui acesso a este módulo financeiro.";
    case "FINANCE_SEASON_NOT_FOUND":
      return "Nenhuma temporada ativa encontrada para operações financeiras.";
    case "ECONOMY_DISABLED":
      return "A economia desta federação está desativada para lançamentos financeiros.";
    case "ECONOMY_FROZEN":
      return "A economia deste clube está congelada enquanto estiver sem técnico vinculado.";
    case "MANUAL_ADJUSTMENT_DISABLED":
      return "Lançamentos manuais pela administração estão desabilitados nesta federação.";
    case "NEGATIVE_LIMIT_EXCEEDED":
      return "Operação bloqueada: o débito ultrapassa o piso de saldo negativo permitido pela federação.";
    case "INSUFFICIENT_AVAILABLE_BALANCE":
      return "Saldo disponível insuficiente para concluir esta movimentação.";
    case "INSUFFICIENT_ESCROW_RESERVED":
      return "Saldo reservado em escrow insuficiente para liberar ou estornar este valor.";
    case "ENTRY_NOT_FOUND":
      return "Lançamento financeiro não encontrado no extrato deste clube.";
    case "ENTRY_NOT_REVERSIBLE":
      return "Lançamentos de abertura ou estornos não podem ser estornados novamente.";
    case "ALREADY_REVERSED":
      return "Este lançamento já possui um estorno registrado no ledger.";
    case "IDEMPOTENCY_KEY_CONFLICT":
      return "Esta chave de idempotência já foi utilizada com dados diferentes. Recarregue e tente novamente.";
    case "FINANCE_VISIBILITY_RESTRICTED":
      return "A política desta federação restringe o extrato e o saldo de outros clubes apenas ao próprio técnico e à administração.";
    case "PAYROLL_ALREADY_BILLED":
      return "A folha salarial desta rodada já foi cobrada anteriormente.";
    case "SALARIES_DISABLED":
      return "Salários e receita fixa por rodada estão desativados na política desta federação.";
    case "INVALID_AMOUNT":
      return "Informe um valor monetário inteiro positivo válido.";
    case "INVALID_REASON":
      return "Informe uma justificativa válida (entre 4 e 240 caracteres).";
    case "INVALID_CATEGORY":
      return "Categoria de lançamento inválida para esta operação.";
    case "INVALID_ROUND_NUMBER":
      return "Número de rodada inválido para cobrança de folha.";
    case "INVALID_IDEMPOTENCY_KEY":
      return "Chave de idempotência ausente ou inválida.";
    case "INVALID_TRANSFER_CLUBS":
      return "Clube de origem e destino da transferência devem ser distintos.";
    case "INSUFFICIENT_FEDERATION_ROLE":
      return "Apenas organizadores e administradores (owner/admin) podem executar escritas na tesouraria.";
    case "UNAUTHENTICATED":
      return "Sua sessão expirou. Faça login novamente para continuar.";
    default:
      return fallback;
  }
}

/**
 * Ramifica estritamente por `code` estável da API; nunca expõe `message` cru em erros inesperados/5xx.
 */
export function extractFinanceApiError(
  error: unknown,
  fallback: string,
): FinanceApiErrorInfo {
  if (axios.isAxiosError(error)) {
    const statusCode = error.response?.status ?? null;
    if (statusCode !== null && statusCode >= 500) {
      return { statusCode, code: null, message: fallback };
    }
    const payload = error.response?.data as
      | { code?: unknown }
      | undefined;
    const code = typeof payload?.code === "string" ? payload.code : null;
    return {
      statusCode,
      code,
      message: mapFinanceApiErrorMessage(code, fallback),
    };
  }
  return { statusCode: null, code: null, message: fallback };
}

export async function getFederationFinancesOverviewClient(
  federationId: string,
  seasonId?: string | null,
): Promise<FederationFinancesOverviewApiResponse> {
  const params = seasonId ? { seasonId } : undefined;
  const { data } = await api.get<FederationFinancesOverviewApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances`,
    { params },
  );
  return data;
}

export async function getClubFinanceLedgerClient(
  federationId: string,
  clubId: string,
  query?: {
    seasonId?: string | null;
    direction?: LedgerDirection;
    group?: LedgerCategoryGroup;
    roundNumber?: number;
    search?: string;
    limit?: number;
    cursorSequence?: number;
  },
): Promise<ClubFinanceLedgerApiResponse> {
  const params: Record<string, string | number> = {};
  if (query?.seasonId) params.seasonId = query.seasonId;
  if (query?.direction) params.direction = query.direction;
  if (query?.group) params.group = query.group;
  if (query?.roundNumber !== undefined) params.roundNumber = query.roundNumber;
  if (query?.search?.trim()) params.search = query.search.trim();
  if (query?.limit !== undefined) params.limit = query.limit;
  if (query?.cursorSequence !== undefined) {
    params.cursorSequence = query.cursorSequence;
  }

  const { data } = await api.get<ClubFinanceLedgerApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}`,
    { params },
  );
  return data;
}

export async function postAdminAdjustmentClient(
  federationId: string,
  clubId: string,
  payload: PostAdminAdjustmentApiPayload,
): Promise<PostAdminAdjustmentApiResponse> {
  const { idempotencyKey, ...body } = payload;
  const { data } = await api.post<PostAdminAdjustmentApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}/adjustments`,
    { ...body, idempotencyKey },
    {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    },
  );
  return data;
}

export async function reverseLedgerEntryClient(
  federationId: string,
  clubId: string,
  entryId: string,
  payload: ReverseLedgerEntryApiPayload,
): Promise<ReverseLedgerEntryApiResponse> {
  const headers = payload.idempotencyKey
    ? { "Idempotency-Key": payload.idempotencyKey }
    : undefined;
  const { data } = await api.post<ReverseLedgerEntryApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}/entries/${encodeURIComponent(entryId)}/reverse`,
    payload,
    { headers },
  );
  return data;
}

export async function billPayrollRoundClient(
  federationId: string,
  payload: BillPayrollRoundApiPayload,
): Promise<BillPayrollRoundApiResponse> {
  const headers = payload.idempotencyKey
    ? { "Idempotency-Key": payload.idempotencyKey }
    : undefined;
  const { data } = await api.post<BillPayrollRoundApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/payroll/bill-round`,
    payload,
    { headers },
  );
  return data;
}

export async function reconcileClubAccountClient(
  federationId: string,
  clubId: string,
  payload: { repair?: boolean } = {},
): Promise<ReconcileClubAccountApiResponse> {
  const { data } = await api.post<ReconcileClubAccountApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}/reconcile`,
    payload,
  );
  return data;
}

// =============================================================================
// Projeções puras API -> View Models do módulo Financeiro
// =============================================================================

export function mapApiLedgerToClubFinanceState(
  response: ClubFinanceLedgerApiResponse,
): ClubFinanceState {
  const orderedAsc: FinancialLedgerEntry[] = [...response.entries]
    .sort((a, b) => a.sequence - b.sequence)
    .map((entry) => ({
      id: entry.id,
      federationId: entry.federationId,
      clubId: entry.clubId,
      seasonId: entry.seasonId,
      sequence: entry.sequence,
      direction: entry.direction,
      amount: entry.amount,
      signedAmount: entry.signedAmount,
      escrowDelta: entry.escrowDelta,
      category: entry.category,
      description: entry.description,
      causeRef: entry.causeRef,
      counterpartyLabel: entry.counterpartyLabel,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      idempotencyKey: entry.idempotencyKey,
      reversedEntryId: entry.reversedEntryId,
      isReversed: entry.isReversed,
      runningBalance: entry.runningBalance,
      roundNumber: entry.roundNumber,
      createdAtIso: entry.createdAtIso,
      metadata: entry.metadata,
    }));

  return {
    federationId: response.account.federationId,
    clubId: response.club.id,
    clubName: response.club.name,
    currencySymbol: response.policy.currencySymbol,
    currentRoundNumber: response.account.currentRoundNumber,
    entries: orderedAsc,
    auditLog: response.auditLogs,
    version: response.account.version,
  };
}

export function mapApiLedgerToBalanceSummary(
  response: ClubFinanceLedgerApiResponse,
): LedgerBalanceSummary {
  const reversedEntryIds = new Set<string>();
  const runningBalanceById = new Map<string, number>();

  for (const entry of response.entries) {
    runningBalanceById.set(entry.id, entry.runningBalance);
    if (entry.isReversed) {
      reversedEntryIds.add(entry.id);
    }
    if (entry.reversedEntryId) {
      reversedEntryIds.add(entry.reversedEntryId);
    }
  }

  return {
    availableBalance: response.summary.availableBalance,
    escrowReserved: response.summary.escrowReserved,
    accountingBalance: response.summary.accountingBalance,
    maxBidPower: response.summary.maxBidPower,
    openingBalance: response.summary.openingBalance,
    totalOperationalCredits: response.summary.totalOperationalCredits,
    totalOperationalDebits: response.summary.totalOperationalDebits,
    netSeasonFlow: response.summary.netSeasonFlow,
    entriesCount: response.summary.entriesCount,
    reversalsCount: response.summary.reversalsCount,
    reversedEntryIds,
    runningBalanceById,
    integrityVerified: response.summary.integrityVerified,
    ledgerChecksum: response.summary.ledgerChecksum,
  };
}

export function mapApiPayrollToClubPayrollSummary(
  payroll: ClubPayrollSummaryApi,
): ClubPayrollSummary {
  const mapRow = (row: ClubPayrollPlayerApi): PayrollPlayerRow => ({
    playerId: row.playerId,
    shirtNumber: row.shirtNumber,
    name: row.name,
    position: row.position,
    positionCategory: row.positionCategory,
    overall: row.overall,
    age: row.age,
    roundSalary: row.roundSalary,
    seasonSalary: row.seasonSalary,
    remainingSeasonSalary: row.remainingSeasonSalary,
    payrollSharePercent: row.payrollSharePercent,
    marketValue: row.marketValue,
    contractOrigin: row.contractOrigin,
    isOnLoan: row.isOnLoan,
    loanFromClubId: row.loanFromClubId,
    tierLabel: row.tierLabel,
  });

  const players = payroll.players.map(mapRow);
  const topEarners =
    payroll.topEarners.length > 0
      ? payroll.topEarners.map(mapRow)
      : players.slice(0, 5);

  return {
    players,
    totalPlayersCount: payroll.totalPlayersCount,
    totalRoundSalary: payroll.totalRoundSalary,
    totalSeasonSalary: payroll.totalSeasonSalary,
    remainingSeasonSalary: payroll.remainingSeasonSalary,
    salaryCapAmount: payroll.salaryCapAmount,
    salaryCapUsagePercent: payroll.salaryCapUsagePercent,
    salaryCapHeadroom: payroll.salaryCapHeadroom,
    isOverSalaryCap: payroll.isOverSalaryCap,
    payrollCoverageRounds: payroll.payrollCoverageRounds,
    totalMarketValue: payroll.totalMarketValue,
    sectorBreakdown: payroll.sectorBreakdown,
    topEarners,
  };
}

export function mapApiOverviewClubsToLeagueRows(
  clubs: LeagueClubFinanceRowApi[],
): LeagueClubFinanceRow[] {
  return clubs.map((club) => ({
    clubId: club.clubId,
    clubName: club.clubName,
    abbreviation: club.abbreviation,
    logoUrl: club.logoUrl,
    divisionId: club.divisionId,
    divisionName: club.divisionName,
    divisionLevel: club.divisionLevel,
    managerName: club.managerName,
    isCurrentUserClub: club.isCurrentUserClub,
    isEconomyFrozen: club.isEconomyFrozen,
    isMasked: club.isMasked,
    canInspect: club.canInspect,
    accountingBalance: club.accountingBalance,
    availableBalance: club.availableBalance,
    escrowReserved: club.escrowReserved,
    estimatedRoundPayroll: club.estimatedRoundPayroll,
    transferMargin: club.transferMargin,
    salaryCapUsagePercent: club.salaryCapUsagePercent,
    averageOvr: club.averageOvr,
    standingPosition: club.standingPosition,
  }));
}
