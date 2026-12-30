import axios from "axios";
import { api } from "./api";
import type {
  GetClubSquadApiResponse,
  PromotePrimaryGamePlanPayload,
  SquadGamePlanApi,
  SquadTransferListing,
  SwitchActiveGamePlanPayload,
  UpdateClubTacticsPayload,
  UpdatePlayerShirtNumberResponse,
  UpdatePlayerTransferListingResponse,
} from "../types/squad";

export interface ExtractedSquadApiError {
  code: string;
  status: number | null;
  message: string;
}

const SQUAD_ERROR_MESSAGES_BY_CODE = {
  FEDERATION_NOT_FOUND:
    "Federação não encontrada ou você não possui acesso a este elenco.",
  SQUAD_SEASON_NOT_FOUND:
    "Temporada não localizada para consulta de elenco e táticas.",
  SQUAD_CLUB_NOT_FOUND:
    "Clube não encontrado nesta temporada da federação.",
  SQUAD_PLAYER_NOT_FOUND:
    "Jogador não pertence mais ao elenco atual deste clube.",
  SQUAD_EDIT_FORBIDDEN:
    "Apenas o técnico titular deste clube ou proprietários/administradores podem editar a prancheta.",
  SQUAD_SEASON_READ_ONLY:
    "Esta temporada já foi encerrada e está em modo somente leitura para consulta histórica.",
  SQUAD_DRAFT_PENDING:
    "O elenco aguarda a conclusão do draft ao vivo para liberar edições no elenco e na prancheta.",
  SQUAD_INSUFFICIENT_PLAYERS:
    "O clube precisa de pelo menos 11 atletas registrados para salvar o plano tático PES 6.",
  INVALID_SQUAD_TACTICS_364B:
    "Configuração tática fora das regras do PES 6 (verifique setor, exclusividade lateral, setas, CB Overlap e cobradores).",
  SQUAD_TACTICS_VERSION_CONFLICT:
    "A prancheta foi alterada em outra sessão. Recarregue os dados mais recentes antes de salvar novamente.",
  INVALID_SHIRT_NUMBER:
    "Número de camisa inválido. O PES 6 aceita apenas inteiros entre 1 e 99.",
  INVALID_TRANSFER_LISTING:
    "Status de vitrine inválido. Utilize Inegociável, Lista de Venda ou Empréstimo.",
  LOANS_DISABLED:
    "Empréstimos estão desativados nas regras desta temporada.",
  MARKET_CLOSED:
    "O mercado está fechado nesta temporada (sem janela de emergência aberta).",
  LOANED_PLAYER_CANNOT_BE_LISTED:
    "Jogadores recebidos por empréstimo não podem ser colocados na vitrine de venda ou sub-empréstimo.",
  RETIRED_PLAYER_CANNOT_BE_LISTED:
    "Jogadores aposentados não podem ser colocados na vitrine de mercado.",
  CLUB_ECONOMY_FROZEN:
    "Clube sem técnico (economia congelada): a vitrine fica bloqueada até um técnico assumir.",
  UNAUTHENTICATED:
    "Sua sessão expirou. Faça login novamente para gerenciar o elenco.",
  FORBIDDEN: "Você não tem permissão para acessar ou editar este elenco.",
  RATE_LIMIT_EXCEEDED:
    "Muitas solicitações em sequência. Aguarde alguns instantes antes de tentar novamente.",
} as const;

type KnownSquadErrorCode = keyof typeof SQUAD_ERROR_MESSAGES_BY_CODE;

function lookupKnownSquadMessage(code: string): string | null {
  if (Object.prototype.hasOwnProperty.call(SQUAD_ERROR_MESSAGES_BY_CODE, code)) {
    return SQUAD_ERROR_MESSAGES_BY_CODE[code as KnownSquadErrorCode];
  }
  return null;
}

/**
 * Regra: estados-de-interface.md — traduz exclusivamente por `code` estável do backend;
 * nunca expõe mensagens internas em erros 5xx ou desconhecidos.
 */
export function extractSquadApiError(error: unknown): ExtractedSquadApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const rawData = error.response?.data as
      | { code?: unknown; error?: { code?: unknown } }
      | undefined;
    const rawCode =
      typeof rawData?.code === "string"
        ? rawData.code
        : typeof rawData?.error?.code === "string"
          ? rawData.error.code
          : null;

    const knownMessage = rawCode ? lookupKnownSquadMessage(rawCode) : null;
    if (rawCode && knownMessage) {
      return {
        code: rawCode,
        status,
        message: knownMessage,
      };
    }

    if (status === 401) {
      return {
        code: "UNAUTHENTICATED",
        status,
        message: SQUAD_ERROR_MESSAGES_BY_CODE.UNAUTHENTICATED,
      };
    }

    if (status === 403) {
      return {
        code: rawCode ?? "FORBIDDEN",
        status,
        message: SQUAD_ERROR_MESSAGES_BY_CODE.FORBIDDEN,
      };
    }

    if (status === 404) {
      return {
        code: rawCode ?? "RESOURCE_NOT_FOUND",
        status,
        message:
          "Recurso de elenco não encontrado para esta federação ou temporada.",
      };
    }

    if (status === 409) {
      return {
        code: rawCode ?? "SQUAD_TACTICS_VERSION_CONFLICT",
        status,
        message: SQUAD_ERROR_MESSAGES_BY_CODE.SQUAD_TACTICS_VERSION_CONFLICT,
      };
    }

    if (status === 429) {
      return {
        code: rawCode ?? "RATE_LIMIT_EXCEEDED",
        status,
        message: SQUAD_ERROR_MESSAGES_BY_CODE.RATE_LIMIT_EXCEEDED,
      };
    }

    if (status === 400 || status === 422) {
      return {
        code: rawCode ?? "VALIDATION_ERROR",
        status,
        message:
          "Dados inválidos. Revise as informações enviadas e tente novamente.",
      };
    }

    if (!error.response) {
      return {
        code: "NETWORK_ERROR",
        status: null,
        message:
          "Falha de conexão com a API. Verifique sua rede e tente novamente.",
      };
    }

    return {
      code: rawCode ?? "INTERNAL_ERROR",
      status,
      message:
        "Não foi possível concluir a operação no servidor. Tente novamente em instantes.",
    };
  }

  return {
    code: "UNKNOWN_ERROR",
    status: null,
    message:
      "Ocorreu um erro inesperado ao comunicar com a Central de Elenco.",
  };
}

export async function getClubSquad(
  federationId: string,
  params?: { clubId?: string; seasonId?: string },
): Promise<GetClubSquadApiResponse> {
  const response = await api.get<GetClubSquadApiResponse>(
    `/federations/${encodeURIComponent(federationId)}/squad`,
    {
      params: {
        ...(params?.clubId ? { clubId: params.clubId } : {}),
        ...(params?.seasonId ? { seasonId: params.seasonId } : {}),
      },
    },
  );
  return response.data;
}

export async function updateClubTactics(
  federationId: string,
  clubId: string,
  payload: UpdateClubTacticsPayload,
): Promise<SquadGamePlanApi> {
  const response = await api.put<SquadGamePlanApi>(
    `/federations/${encodeURIComponent(federationId)}/squad/clubs/${encodeURIComponent(clubId)}/tactics`,
    payload,
  );
  return response.data;
}

export async function switchActiveGamePlan(
  federationId: string,
  clubId: string,
  payload: SwitchActiveGamePlanPayload,
): Promise<SquadGamePlanApi> {
  const response = await api.patch<SquadGamePlanApi>(
    `/federations/${encodeURIComponent(federationId)}/squad/clubs/${encodeURIComponent(clubId)}/tactics/active-plan`,
    payload,
  );
  return response.data;
}

export async function promotePrimaryGamePlan(
  federationId: string,
  clubId: string,
  payload: PromotePrimaryGamePlanPayload,
): Promise<SquadGamePlanApi> {
  const response = await api.patch<SquadGamePlanApi>(
    `/federations/${encodeURIComponent(federationId)}/squad/clubs/${encodeURIComponent(clubId)}/tactics/promote-primary`,
    payload,
  );
  return response.data;
}

export async function updatePlayerShirtNumberApi(
  federationId: string,
  clubId: string,
  playerId: string,
  shirtNumber: number,
): Promise<UpdatePlayerShirtNumberResponse> {
  const response = await api.patch<UpdatePlayerShirtNumberResponse>(
    `/federations/${encodeURIComponent(federationId)}/squad/clubs/${encodeURIComponent(clubId)}/players/${encodeURIComponent(playerId)}/shirt-number`,
    { shirtNumber },
  );
  return response.data;
}

export async function updatePlayerTransferListingApi(
  federationId: string,
  clubId: string,
  playerId: string,
  transferListing: SquadTransferListing,
): Promise<UpdatePlayerTransferListingResponse> {
  const response = await api.patch<UpdatePlayerTransferListingResponse>(
    `/federations/${encodeURIComponent(federationId)}/squad/clubs/${encodeURIComponent(clubId)}/players/${encodeURIComponent(playerId)}/transfer-listing`,
    { transferListing },
  );
  return response.data;
}
