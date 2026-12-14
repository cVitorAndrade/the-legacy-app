import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  ClubPlayerTransferListing,
  PES6_MAX_CLUB_SQUAD_SIZE,
  PES6_MIN_PLAYABLE_SQUAD_SIZE,
  PES6_SHIRT_NUMBER_MAX,
  PES6_SHIRT_NUMBER_MIN,
  PES6_STARTERS_COUNT,
} from 'src/shared/domain/pes6/pes6-squad.constants';

export const SQUAD_TRANSFER_LISTINGS = CLUB_PLAYER_TRANSFER_LISTINGS;
export type SquadTransferListing = ClubPlayerTransferListing;

export const SQUAD_STARTERS_COUNT = PES6_STARTERS_COUNT;
export const SQUAD_MIN_PLAYABLE_PLAYERS = PES6_MIN_PLAYABLE_SQUAD_SIZE;
export const SQUAD_MAX_PLAYERS = PES6_MAX_CLUB_SQUAD_SIZE;
export const SQUAD_SHIRT_MIN = PES6_SHIRT_NUMBER_MIN;
export const SQUAD_SHIRT_MAX = PES6_SHIRT_NUMBER_MAX;
export const SQUAD_FORMATION_ID_MAX_LENGTH = 40;

/**
 * Regra: SQD-AUT-01 — apenas owner/admin da federação ou o técnico titular do clube podem editar.
 * Comissário (commissioner) possui acesso estritamente somente leitura.
 */
export const SQUAD_ADMIN_WRITER_ROLES: ReadonlySet<FederationMemberRole> =
  new Set([FederationMemberRole.OWNER, FederationMemberRole.ADMIN]);
