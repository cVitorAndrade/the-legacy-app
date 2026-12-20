import { DRAFT_MAX_SHORTLIST_LENGTH } from '@repo/draft-core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export { DRAFT_MAX_SHORTLIST_LENGTH };

export const DRAFT_SESSION_KINDS = ['initial', 'expansion'] as const;
export type DraftSessionKind = (typeof DRAFT_SESSION_KINDS)[number];

export const DRAFT_SESSION_STATUSES = [
  'lobby',
  'live',
  'paused',
  'completed',
] as const;
export type DraftSessionStatus = (typeof DRAFT_SESSION_STATUSES)[number];

export const DRAFT_MODES = [
  'balanced_auto',
  'snake',
  'position_snake',
  'opening_auction',
] as const;
export type DraftSessionMode = (typeof DRAFT_MODES)[number];

export const DRAFT_PICK_ORIGINS = [
  'pre_allocated',
  'manual_pick',
  'auto_pick_shortlist',
  'auto_pick_best',
  'auto_pick_random',
  'auction_win',
  'balanced_draw',
  'skipped',
] as const;
export type DraftPickOrigin = (typeof DRAFT_PICK_ORIGINS)[number];

export const DRAFT_AUCTION_LOT_STATUSES = [
  'open',
  'settled',
  'cancelled',
] as const;
export type DraftAuctionLotStatus = (typeof DRAFT_AUCTION_LOT_STATUSES)[number];

export const DRAFT_MIN_IDEMPOTENCY_KEY_LENGTH = 4;
export const DRAFT_MAX_IDEMPOTENCY_KEY_LENGTH = 160;
export const DRAFT_MAX_HANDSHAKE_ID_LENGTH = 64;
export const DRAFT_MAX_SEQUENCE_INT4 = 2_147_483_647;
export const DRAFT_DEFAULT_EVENTS_LIMIT = 100;
export const DRAFT_MAX_EVENTS_LIMIT = 200;
export const DRAFT_REALTIME_NAMESPACE = '/draft';

export function buildDraftRealtimeRoomKey(
  federationId: string,
  seasonId: string,
): string {
  return `draft:${federationId}:${seasonId}`;
}

/**
 * Regra: DRF-AUT-01 — apenas `owner` e `admin` operam controles administrativos da Sala de Draft
 * (trocar modo no lobby, iniciar, pausar, retomar, forçar timeout, liquidar lote, re-sortear, finalizar).
 * `commissioner` tem acesso somente leitura aos controles de sala.
 */
export function canUserControlDraftRoom(role: FederationMemberRole): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

/**
 * Regra: DRF-AUT-01 / FED-MEM-08 — um clube pode ser operado:
 * 1) pelo seu próprio técnico vinculado (`actorClubId === targetClubId`, para qualquer papel, inclusive `commissioner`), ou
 * 2) por `owner`/`admin` exclusivamente quando o clube está VAGO (`targetClubIsVacant === true`)
 *    e a sessão foi aberta com `allowVacantClubs === true`.
 * `owner`/`admin` nunca gasta caixa nem altera fila privada de clube comandado por outro técnico.
 */
export function canUserActForDraftClub(params: {
  actorRole: FederationMemberRole;
  actorClubId: string | null;
  targetClubId: string;
  targetClubIsVacant?: boolean;
  allowVacantClubs?: boolean;
}): boolean {
  if (
    params.actorClubId !== null &&
    params.actorClubId === params.targetClubId
  ) {
    return true;
  }

  if (
    canUserControlDraftRoom(params.actorRole) &&
    params.targetClubIsVacant === true &&
    params.allowVacantClubs === true
  ) {
    return true;
  }

  return false;
}
