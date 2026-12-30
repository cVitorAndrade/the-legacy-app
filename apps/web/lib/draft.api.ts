import axios from "axios";
import type { DraftRuleViolation } from "@repo/draft-core";
import { api } from "./api";
import type {
  ChangeLobbyDraftModePayload,
  DraftDryRunApiResponse,
  DraftRoomApiResponse,
  DraftRoomEventsApiResponse,
  ExtractedDraftApiError,
  NominateAuctionPlayerPayload,
  PlaceAuctionBidPayload,
  StartDraftRoomPayload,
  SubmitDraftPickPayload,
  UpdateDraftShortlistApiResponse,
  UpdateLobbyAuctionConfigPayload,
} from "../types/draft";

export const DRAFT_ROOM_UPDATED_EVENT = "the-legacy:draft-room-updated";

const DRAFT_ERROR_MESSAGES_BY_CODE = {
  FEDERATION_NOT_FOUND:
    "Federação não encontrada ou você não tem acesso a esta Sala de Draft.",
  DRAFT_FEDERATION_NOT_FOUND:
    "Federação não encontrada ou você não tem acesso a esta Sala de Draft.",
  DRAFT_SEASON_NOT_FOUND:
    "Temporada da federação não encontrada para a Sala de Draft.",
  DRAFT_CONTROL_FORBIDDEN:
    "Apenas organizadores (owner ou admin) podem controlar a abertura, pausa e encerramento da Sala de Draft.",
  DRAFT_CLUB_ACTION_FORBIDDEN:
    "Você não tem permissão para executar escolhas, lances ou editar a fila deste clube.",
  DRAFT_VACANT_CLUBS_NOT_ALLOWED:
    "Existem clubes sem técnico vinculado. Habilite a opção para abrir com clubes vagos ou aguarde os vínculos.",
  DRAFT_CLUB_DRAW_PENDING:
    "O sorteio de clubes (club_draw) ainda não possui nenhuma rodada travada. Trave o sorteio no Onboarding ou habilite a abertura com clubes vagos.",
  DRAFT_AUCTION_BUDGET_INFEASIBLE:
    "O orçamento atual de um ou mais clubes é insuficiente para fechar as cotas mínimas do Leilão de Abertura. Ajuste os aportes, o piso ou a tabela OVR no Lobby.",
  DRAFT_VACANT_CLUB_BID_FORBIDDEN:
    "Clubes vagos não podem dar lances competitivos manuais contra técnicos humanos no Leilão de Abertura.",
  DRAFT_ALREADY_COMPLETED:
    "O draft desta temporada já foi concluído e não aceita mais alterações.",
  DRAFT_SEASON_NOT_IN_DRAFT:
    "A temporada atual não está na fase de draft para esta operação.",
  DRAFT_PAUSE_UNSUPPORTED_MODE:
    "O modo Sorteio Balanceado não possui relógio de turno para ser pausado.",
  DRAFT_CLUB_NOT_IN_ROOM:
    "O clube informado não faz parte desta Sala de Draft.",
  DRAFT_CLUB_HAS_ESCROW:
    "Não é possível ajustar o orçamento de um clube que já possui saldo retido em escrow.",
  INVALID_OPENING_BID_CONFIG:
    "Configuração inválida do Leilão de Abertura. Verifique piso mínimo (>= 1), fator percentual (10%–100%) e temporizadores.",
  INVALID_OVR_REFERENCE_TIERS:
    "Tabela de Valor por OVR inválida. As faixas devem cobrir continuamente 1–99 sem buracos ou sobreposição e com valores positivos.",
  INVALID_CLUB_BUDGET_TARGET:
    "Valor de orçamento alvo inválido para ajuste de clube no Lobby.",
  DUPLICATE_CLUB_BUDGET_ADJUSTMENT:
    "Cada clube pode ser ajustado apenas uma vez por operação no Lobby.",
  FINANCE_ACCOUNT_NOT_FOUND:
    "Conta financeira de um dos clubes não foi encontrada nesta federação.",
  INVALID_DRAFT_SEED_TAG:
    "A tag opcional de auditoria da seed contém formato ou tamanho inválido.",
  MONETARY_RANGE_OVERFLOW:
    "O valor monetário informado ultrapassa o limite seguro permitido pela plataforma.",
  DRAFT_CONFIG_IMMUTABLE:
    "O formato da sala não pode mais ser alterado após a abertura do draft.",
  DRAFT_ALREADY_STARTED: "A Sala de Draft já foi aberta.",
  DRAFT_NOT_LIVE: "A Sala de Draft não está ao vivo no momento.",
  DRAFT_NOT_PAUSED: "A Sala de Draft não está pausada.",
  DRAFT_NOT_STARTED: "A Sala de Draft ainda não foi aberta.",
  DRAFT_NO_ACTIVE_SLOT: "Não há turno ativo no momento.",
  DRAFT_VALIDATION_FAILED:
    "A ação viola as regras oficiais do regulamento da Sala de Draft.",
  DRAFT_IDEMPOTENCY_CONFLICT:
    "Esta operação já foi enviada anteriormente com parâmetros diferentes. Atualize a sala.",
  DRAFT_PICK_CONFLICT:
    "Conflito simultâneo: este atleta ou turno acabou de ser confirmado por outra ação.",
  DRAFT_AUCTION_LOT_NOT_FOUND:
    "Nenhum lote de leilão de abertura está aberto neste momento.",
  DRAFT_AUCTION_LOT_CONFLICT:
    "Já existe um lote de leilão de abertura ativo nesta sala.",
  DRAFT_AUCTION_LOT_OPEN:
    "Liquide o lote de leilão aberto antes de concluir a sala.",
  DRAFT_SLOTS_PENDING:
    "Ainda existem turnos pendentes no quadro de picks antes de encerrar o draft.",
  DRAFT_REROLL_LIMIT_REACHED:
    "Limite máximo de re-sorteios pós-deploy atingido.",
  DRAFT_REROLL_UNSUPPORTED:
    "Re-sorteio só é permitido no modo Sorteio Balanceado ao vivo.",
  DRAFT_PICK_UNSUPPORTED_MODE:
    "Escolha direta por turno não é permitida no formato atual desta Sala de Draft.",
  DRAFT_AUCTION_UNSUPPORTED_MODE:
    "Nomeações e lances de leilão só são permitidos no modo Leilão de Abertura.",
  DRAFT_PREVIEW_MISSING:
    "Abra a sala para gerar a prévia do sorteio balanceado antes de confirmar.",
  DRAFT_SESSION_NOT_FOUND:
    "Sessão oficial da Sala de Draft não encontrada. Recarregue a página.",
  DRAFT_SESSION_ALREADY_EXISTS:
    "A Sala de Draft já foi inicializada por outra ação simultânea. Atualize a sala.",
  DRAFT_SQUAD_FULL:
    "O clube já atingiu o limite máximo de 32 atletas do PES 6.",
  DRAFT_CONFLICT:
    "Conflito simultâneo na Sala de Draft. Atualize os dados e tente novamente.",
  IDEMPOTENCY_KEY_CONFLICT:
    "Esta operação já foi registrada com parâmetros diferentes. Atualize a sala.",
  ECONOMY_FROZEN:
    "A economia deste clube está congelada até a definição do técnico responsável.",
  INSUFFICIENT_FEDERATION_ROLE:
    "Seu papel na federação não possui permissão para este controle da Sala de Draft.",
  INSUFFICIENT_AVAILABLE_BALANCE:
    "Saldo disponível insuficiente na tesouraria do clube para reter o escrow deste lance.",
  INVALID_IDEMPOTENCY_KEY:
    "Identificador de segurança da operação ausente ou inválido. Tente novamente.",
  UNAUTHENTICATED:
    "Sua sessão expirou. Faça login novamente para participar da Sala de Draft.",
  FORBIDDEN: "Você não tem permissão para esta operação na Sala de Draft.",
} as const;

type KnownDraftErrorCode = keyof typeof DRAFT_ERROR_MESSAGES_BY_CODE;

function lookupKnownDraftMessage(code: string): string | null {
  if (
    Object.prototype.hasOwnProperty.call(DRAFT_ERROR_MESSAGES_BY_CODE, code)
  ) {
    return DRAFT_ERROR_MESSAGES_BY_CODE[code as KnownDraftErrorCode];
  }
  return null;
}

function parseViolations(rawDetails: unknown): DraftRuleViolation[] {
  if (!rawDetails || typeof rawDetails !== "object") return [];
  const list = (rawDetails as { violations?: unknown }).violations;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is DraftRuleViolation =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as { code?: unknown }).code === "string" &&
      typeof (item as { messageKey?: unknown }).messageKey === "string",
  );
}

/**
 * Regra: estados-de-interface.md — traduz exclusivamente por `code` estável da API;
 * nunca expõe mensagens internas em erros 5xx ou desconhecidos.
 */
export function extractDraftApiError(error: unknown): ExtractedDraftApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const rawData = error.response?.data as
      | {
          code?: unknown;
          details?: unknown;
          error?: { code?: unknown; details?: unknown };
        }
      | undefined;

    const rawCode =
      typeof rawData?.code === "string"
        ? rawData.code
        : typeof rawData?.error?.code === "string"
          ? rawData.error.code
          : null;
    const violations = parseViolations(
      rawData?.details ?? rawData?.error?.details,
    );

    const knownMessage = rawCode ? lookupKnownDraftMessage(rawCode) : null;
    if (rawCode && knownMessage) {
      return {
        code: rawCode,
        status,
        message: knownMessage,
        violations,
      };
    }

    if (status === 401) {
      return {
        code: rawCode ?? "UNAUTHENTICATED",
        status,
        message: DRAFT_ERROR_MESSAGES_BY_CODE.UNAUTHENTICATED,
        violations,
      };
    }
    if (status === 403) {
      return {
        code: rawCode ?? "FORBIDDEN",
        status,
        message: DRAFT_ERROR_MESSAGES_BY_CODE.FORBIDDEN,
        violations,
      };
    }
    if (status === 404) {
      return {
        code: rawCode ?? "RESOURCE_NOT_FOUND",
        status,
        message: "Recurso da Sala de Draft não encontrado.",
        violations,
      };
    }
    if (status === 409) {
      return {
        code: rawCode ?? "DRAFT_CONFLICT",
        status,
        message:
          "A Sala de Draft foi atualizada simultaneamente. Sincronizando o estado mais recente.",
        violations,
      };
    }
    if (status === 400 || status === 422) {
      return {
        code: rawCode ?? "VALIDATION_ERROR",
        status,
        message:
          "Não foi possível confirmar esta ação pelas regras atuais da Sala de Draft.",
        violations,
      };
    }
    if (!error.response) {
      return {
        code: "NETWORK_ERROR",
        status: null,
        message:
          "Sem conexão com o servidor. Verifique sua rede para sincronizar a Sala de Draft.",
        violations: [],
      };
    }
    return {
      code: rawCode ?? "INTERNAL_ERROR",
      status,
      message:
        "Erro inesperado ao comunicar com o servidor da Sala de Draft. Tente novamente.",
      violations: [],
    };
  }

  return {
    code: "UNKNOWN_ERROR",
    status: null,
    message: "Erro inesperado ao processar operação da Sala de Draft.",
    violations: [],
  };
}

function idempotencyHeaders(idempotencyKey?: string) {
  return idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined;
}

export async function fetchDraftRoom(params: {
  federationId: string;
  seasonId?: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.get<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft`,
    {
      params: params.seasonId ? { seasonId: params.seasonId } : undefined,
    },
  );
  return data;
}

export async function fetchDraftRoomEvents(params: {
  federationId: string;
  afterSequence?: number;
  limit?: number;
}): Promise<DraftRoomEventsApiResponse> {
  const { data } = await api.get<DraftRoomEventsApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/events`,
    {
      params: {
        ...(params.afterSequence !== undefined
          ? { afterSequence: params.afterSequence }
          : {}),
        ...(params.limit !== undefined ? { limit: params.limit } : {}),
      },
    },
  );
  return data;
}

export async function dryRunDraftActionApi(params: {
  federationId: string;
  kind: "pick" | "bid";
  clubId?: string;
  playerId?: string;
  amount?: number;
}): Promise<DraftDryRunApiResponse> {
  const { data } = await api.post<DraftDryRunApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/dry-run`,
    {
      kind: params.kind,
      clubId: params.clubId,
      playerId: params.playerId,
      amount: params.amount,
    },
  );
  return data;
}

export async function changeLobbyDraftModeApi(params: {
  federationId: string;
  payload: ChangeLobbyDraftModePayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.patch<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/lobby/mode`,
    params.payload,
  );
  return data;
}

/**
 * Regra: DRF-FIN-01 / FIN-VAL-01 (A14-02) — ajustes administrativos de viabilidade
 * do Leilão de Abertura diretamente no Lobby antes de travar o snapshot.
 */
export async function updateLobbyAuctionConfigApi(params: {
  federationId: string;
  payload: UpdateLobbyAuctionConfigPayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.patch<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/lobby/auction-config`,
    params.payload,
  );
  return data;
}

export async function startDraftRoomApi(params: {
  federationId: string;
  payload: StartDraftRoomPayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/start`,
    params.payload,
  );
  return data;
}

export async function pauseDraftRoomApi(params: {
  federationId: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/pause`,
    {},
  );
  return data;
}

export async function resumeDraftRoomApi(params: {
  federationId: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/resume`,
    {},
  );
  return data;
}

export async function submitDraftPickApi(params: {
  federationId: string;
  payload: SubmitDraftPickPayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/picks`,
    {
      playerId: params.payload.playerId,
      ...(params.payload.clubId ? { clubId: params.payload.clubId } : {}),
    },
    { headers: idempotencyHeaders(params.payload.idempotencyKey) },
  );
  return data;
}

export async function nominateAuctionPlayerApi(params: {
  federationId: string;
  payload: NominateAuctionPlayerPayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/auction/nominate`,
    {
      playerId: params.payload.playerId,
      ...(params.payload.clubId ? { clubId: params.payload.clubId } : {}),
      ...(params.payload.openingBidOverride !== undefined
        ? { openingBidOverride: params.payload.openingBidOverride }
        : {}),
    },
    { headers: idempotencyHeaders(params.payload.idempotencyKey) },
  );
  return data;
}

export async function placeAuctionBidApi(params: {
  federationId: string;
  payload: PlaceAuctionBidPayload;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/auction/bids`,
    {
      amount: params.payload.amount,
      ...(params.payload.clubId ? { clubId: params.payload.clubId } : {}),
    },
    { headers: idempotencyHeaders(params.payload.idempotencyKey) },
  );
  return data;
}

export async function settleAuctionLotApi(params: {
  federationId: string;
  expectedLotId?: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/auction/settle`,
    params.expectedLotId ? { expectedLotId: params.expectedLotId } : {},
  );
  return data;
}

export async function resolveDraftTimeoutApi(params: {
  federationId: string;
  forceAutoPick?: boolean;
  expectedSlotIndex?: number;
  expectedLotId?: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/timeout`,
    {
      forceAutoPick: params.forceAutoPick === true,
      ...(params.expectedSlotIndex !== undefined
        ? { expectedSlotIndex: params.expectedSlotIndex }
        : {}),
      ...(params.expectedLotId ? { expectedLotId: params.expectedLotId } : {}),
    },
  );
  return data;
}

export async function rerollBalancedDraftApi(params: {
  federationId: string;
  seedTag?: string;
}): Promise<DraftRoomApiResponse> {
  const trimmedTag = params.seedTag?.trim();
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/balanced/reroll`,
    trimmedTag ? { seedTag: trimmedTag } : {},
  );
  return data;
}

export async function finalizeDraftRoomApi(params: {
  federationId: string;
}): Promise<DraftRoomApiResponse> {
  const { data } = await api.post<DraftRoomApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/finalize`,
    {},
  );
  return data;
}

export async function updateDraftShortlistApi(params: {
  federationId: string;
  clubId?: string;
  playerIds: string[];
}): Promise<UpdateDraftShortlistApiResponse> {
  const { data } = await api.put<UpdateDraftShortlistApiResponse>(
    `/federations/${encodeURIComponent(params.federationId)}/draft/shortlist`,
    {
      ...(params.clubId ? { clubId: params.clubId } : {}),
      playerIds: params.playerIds,
    },
  );
  return data;
}
