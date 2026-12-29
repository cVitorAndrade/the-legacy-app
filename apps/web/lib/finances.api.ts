import axios from "axios";
import { FINANCE_MAX_LEDGER_SEARCH_LENGTH } from "@repo/contracts";
import { api } from "./api";
import type {
  AllowedAdminAdjustmentCategory,
  CategoryBreakdownItem,
  ClubFinanceState,
  ClubMarketValueBasis,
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
  RoundCashflowPoint,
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
  totalSeasonRounds: number;
  lastBilledRoundNumber: number;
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
  isRosterMasked: boolean;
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
    timezone: string;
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
  resolvedMarketValue: number | null;
  contractOrigin: PayrollContractOrigin;
  isOnLoan: boolean;
  isLoanedOut: boolean;
  loanFromClubId: string | null;
  tierLabel: string;
  contractTierLabel: string;
  projectedNextSeasonSalary: number;
  projectedTierLabel: string;
  hasRenewalSalaryChange: boolean;
}

export interface ClubPayrollSummaryApi {
  players: ClubPayrollPlayerApi[];
  totalPlayersCount: number;
  totalRoundSalary: number;
  totalSeasonSalary: number;
  remainingSeasonSalary: number;
  salaryCapAmount: number;
  resolvedSalaryCapAmount: number | null;
  salaryCapUsagePercent: number;
  salaryCapHeadroom: number;
  resolvedSalaryCapHeadroom: number | null;
  isOverSalaryCap: boolean;
  payrollCoverageRounds: number | null;
  totalMarketValue: number;
  resolvedTotalMarketValue: number | null;
  marketValueBasis: ClubMarketValueBasis;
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
  isRosterMasked: boolean;
  participatedInSeason: boolean;
  seasonRoundNumber: number;
  policy: FederationFinancePolicy;
  account: ClubFinancialAccountApi;
  summary: {
    availableBalance: number;
    escrowReserved: number;
    accountingBalance: number;
    maxBidPower: number;
    openingBalance: number;
    carryOverBalance: number;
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
  categoryBreakdown: CategoryBreakdownItem[];
  cashflowTimeline: RoundCashflowPoint[];
  payroll: ClubPayrollSummaryApi;
  auditLogs: FinanceAuditEntry[];
}

export interface ClubLedgerFilterQuery {
  seasonId?: string | null;
  direction?: LedgerDirection;
  group?: LedgerCategoryGroup;
  roundNumber?: number;
  search?: string;
}

export interface ExportClubFinanceLedgerCsvApiResponse {
  csvContent: string;
  filename: string;
  truncated: boolean;
}

export interface PostAdminAdjustmentApiPayload {
  direction: LedgerDirection;
  category: AllowedAdminAdjustmentCategory;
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
  divisionCompetitionId?: string;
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
  divisionCompetitionId: string | null;
  billedDivisionIds: string[];
  skippedOutOfRangeDivisionsCount: number;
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
    case "FINANCE_SEASON_NOT_ACTIVE":
      return "Esta operação financeira exige que a temporada esteja em andamento (ativa).";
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
    case "MONETARY_RANGE_OVERFLOW":
      return "Operação bloqueada: o valor ou saldo resultante ultrapassa o limite monetário seguro permitido.";
    case "ENTRY_NOT_FOUND":
      return "Lançamento financeiro não encontrado no extrato deste clube.";
    case "ENTRY_NOT_REVERSIBLE":
      return "Esta categoria de lançamento não permite estorno manual na tesouraria. Use um Ajuste Administrativo auditado quando necessário.";
    case "ALREADY_REVERSED":
      return "Este lançamento já possui um estorno registrado no ledger.";
    case "IDEMPOTENCY_KEY_CONFLICT":
      return "Esta chave de idempotência já foi utilizada com dados diferentes. Recarregue e tente novamente.";
    case "LEDGER_SEQUENCE_CONFLICT":
      return "Conflito concorrente no livro-razão. Repita a operação para preservar a consistência.";
    case "ACCOUNT_VERSION_CONFLICT":
      return "A conta financeira foi atualizada concorrentemente. Recarregue os dados e tente novamente.";
    case "FINANCE_VISIBILITY_RESTRICTED":
      return "A política desta federação restringe o extrato e o saldo de outros clubes apenas ao próprio técnico e à administração (owner/admin).";
    case "PAYROLL_ALREADY_BILLED":
      return "A folha salarial desta rodada já foi cobrada anteriormente.";
    case "SALARIES_DISABLED":
      return "Salários e receita fixa por rodada estão desativados na política desta federação.";
    case "INVALID_AMOUNT":
      return "Informe um valor monetário inteiro positivo dentro do limite permitido.";
    case "INVALID_REASON":
      return "Informe uma justificativa válida (entre 4 e 240 caracteres).";
    case "INVALID_CATEGORY":
      return "Categoria de lançamento inválida para esta operação.";
    case "INVALID_DIRECTION":
      return "A direção selecionada (crédito/débito) não é permitida para esta categoria.";
    case "INVALID_ROUND_NUMBER":
      return "Número de rodada inválido para o limite de rodadas da divisão selecionada.";
    case "INVALID_DIVISION_SCOPE":
      return "Divisão inválida para cobrança de folha nesta temporada.";
    case "INVALID_IDEMPOTENCY_KEY":
      return "Chave de idempotência ausente ou inválida.";
    case "INVALID_TRANSFER_CLUBS":
      return "Clube de origem e destino da transferência devem ser distintos.";
    case "VALIDATION_ERROR":
      return "Verifique os campos informados antes de enviar a operação.";
    case "RATE_LIMIT_EXCEEDED":
      return "Muitas requisições financeiras em sequência. Aguarde alguns instantes e tente novamente.";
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
    const rawData: unknown = error.response?.data;
    let payload: { code?: unknown } | undefined;
    if (typeof rawData === "string") {
      try {
        const parsed: unknown = JSON.parse(rawData);
        if (parsed && typeof parsed === "object") {
          payload = parsed as { code?: unknown };
        }
      } catch {
        payload = undefined;
      }
    } else if (rawData && typeof rawData === "object") {
      payload = rawData as { code?: unknown };
    }
    const code = typeof payload?.code === "string" ? payload.code : null;
    return {
      statusCode,
      code,
      message: mapFinanceApiErrorMessage(code, fallback),
    };
  }
  return { statusCode: null, code: null, message: fallback };
}

function buildLedgerQueryParams(
  query?: ClubLedgerFilterQuery & {
    limit?: number;
    cursorSequence?: number;
  },
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query?.seasonId) params.seasonId = query.seasonId;
  if (query?.direction) params.direction = query.direction;
  if (query?.group) params.group = query.group;
  if (query?.roundNumber !== undefined) params.roundNumber = query.roundNumber;
  if (query?.search?.trim()) {
    params.search = query.search
      .trim()
      .slice(0, FINANCE_MAX_LEDGER_SEARCH_LENGTH);
  }
  if (query?.limit !== undefined) params.limit = query.limit;
  if (query?.cursorSequence !== undefined) {
    params.cursorSequence = query.cursorSequence;
  }
  return params;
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
  query?: ClubLedgerFilterQuery & {
    limit?: number;
    cursorSequence?: number;
  },
): Promise<ClubFinanceLedgerApiResponse> {
  const params = buildLedgerQueryParams(query);
  const { data } = await api.get<ClubFinanceLedgerApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}`,
    { params },
  );
  return data;
}

function extractFilenameFromContentDisposition(
  headerValue: unknown,
  fallbackFilename: string,
): string {
  if (typeof headerValue !== "string") return fallbackFilename;
  const match = headerValue.match(/filename="?([^";]+)"?/i);
  const candidate = match?.[1]?.trim();
  return candidate && candidate.length > 0 ? candidate : fallbackFilename;
}

/**
 * Regra: A15-07 / A15-17 — exporta o conjunto filtrado completo diretamente do servidor em CSV UTF-8 com BOM.
 */
export async function exportClubFinanceLedgerCsvClient(
  federationId: string,
  clubId: string,
  query?: ClubLedgerFilterQuery,
): Promise<ExportClubFinanceLedgerCsvApiResponse> {
  const params = buildLedgerQueryParams(query);
  const response = await api.get<string>(
    `/federations/${encodeURIComponent(federationId)}/finances/clubs/${encodeURIComponent(clubId)}/export.csv`,
    {
      params,
      responseType: "text",
      headers: {
        Accept: "text/csv",
      },
    },
  );

  const rawCsv = typeof response.data === "string" ? response.data : "";
  const csvContent = rawCsv.startsWith("\uFEFF") ? rawCsv : `\uFEFF${rawCsv}`;
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  const contentDisposition =
    headers["content-disposition"] ?? headers["Content-Disposition"];
  const truncatedHeader =
    headers["x-export-truncated"] ?? headers["X-Export-Truncated"];

  return {
    csvContent,
    filename: extractFilenameFromContentDisposition(
      contentDisposition,
      `ledger-${clubId}.csv`,
    ),
    truncated: String(truncatedHeader ?? "").toLowerCase() === "true",
  };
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
    currentRoundNumber:
      typeof response.seasonRoundNumber === "number"
        ? response.seasonRoundNumber
        : response.account.currentRoundNumber,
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
    carryOverBalance: response.summary.carryOverBalance ?? 0,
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
    resolvedMarketValue:
      row.resolvedMarketValue !== undefined
        ? row.resolvedMarketValue
        : row.marketValue > 0
          ? row.marketValue
          : null,
    contractOrigin: row.contractOrigin,
    isOnLoan: row.isOnLoan,
    isLoanedOut: Boolean(row.isLoanedOut),
    loanFromClubId: row.loanFromClubId,
    tierLabel: row.tierLabel,
    contractTierLabel: row.contractTierLabel ?? row.tierLabel,
    projectedNextSeasonSalary:
      typeof row.projectedNextSeasonSalary === "number"
        ? row.projectedNextSeasonSalary
        : row.roundSalary,
    projectedTierLabel: row.projectedTierLabel ?? row.tierLabel,
    hasRenewalSalaryChange: Boolean(row.hasRenewalSalaryChange),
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
    resolvedSalaryCapAmount:
      payroll.resolvedSalaryCapAmount !== undefined
        ? payroll.resolvedSalaryCapAmount
        : payroll.salaryCapAmount > 0
          ? payroll.salaryCapAmount
          : null,
    salaryCapUsagePercent: payroll.salaryCapUsagePercent,
    salaryCapHeadroom: payroll.salaryCapHeadroom,
    resolvedSalaryCapHeadroom:
      payroll.resolvedSalaryCapHeadroom !== undefined
        ? payroll.resolvedSalaryCapHeadroom
        : payroll.salaryCapAmount > 0
          ? payroll.salaryCapHeadroom
          : null,
    isOverSalaryCap: payroll.isOverSalaryCap,
    payrollCoverageRounds: payroll.payrollCoverageRounds,
    totalMarketValue: payroll.totalMarketValue,
    resolvedTotalMarketValue:
      payroll.resolvedTotalMarketValue !== undefined
        ? payroll.resolvedTotalMarketValue
        : payroll.totalMarketValue > 0
          ? payroll.totalMarketValue
          : null,
    marketValueBasis:
      payroll.marketValueBasis ??
      (payroll.totalMarketValue > 0 ? "acquisition_cost" : "disabled"),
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
    isRosterMasked: Boolean(club.isRosterMasked),
    canInspect: club.canInspect,
    accountingBalance: club.accountingBalance,
    availableBalance: club.availableBalance,
    escrowReserved: club.escrowReserved,
    estimatedRoundPayroll: club.estimatedRoundPayroll,
    transferMargin: club.transferMargin,
    salaryCapUsagePercent: club.salaryCapUsagePercent,
    averageOvr: club.averageOvr,
    squadCount: club.squadCount ?? 0,
    standingPosition: club.standingPosition,
  }));
}
