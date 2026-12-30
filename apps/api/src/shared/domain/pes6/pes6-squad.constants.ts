import {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  MAX_SQUAD_SIZE,
  MIN_SQUAD_SIZE,
  OPT_SLOT_MAX,
  OPT_SLOT_MIN,
  SHIRT_NUMBER_MAX,
  SHIRT_NUMBER_MIN,
  STARTERS_COUNT,
  type ClubPlayerTransferListing,
} from '@repo/contracts';
import {
  bigIntToSafeMonetaryNumber,
  toSafeMonetaryNumber,
} from '../money/to-safe-monetary-number';

export const PES6_MAX_CLUB_SQUAD_SIZE = MAX_SQUAD_SIZE;
export const PES6_MIN_PLAYABLE_SQUAD_SIZE = MIN_SQUAD_SIZE;
export const PES6_STARTERS_COUNT = STARTERS_COUNT;
export const PES6_OPT_SLOT_MIN = OPT_SLOT_MIN;
export const PES6_OPT_SLOT_MAX = OPT_SLOT_MAX;
export const PES6_SHIRT_NUMBER_MIN = SHIRT_NUMBER_MIN;
export const PES6_SHIRT_NUMBER_MAX = SHIRT_NUMBER_MAX;

export {
  CLUB_PLAYER_TRANSFER_LISTINGS,
  bigIntToSafeMonetaryNumber,
  toSafeMonetaryNumber,
};
export type { ClubPlayerTransferListing };
