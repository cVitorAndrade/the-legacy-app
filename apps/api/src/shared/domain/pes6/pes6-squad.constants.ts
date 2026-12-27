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

/**
 * Regra: FIN-VAL-01 / fonte-unica-de-regras — valor de referência transitório por OVR
 * (será substituído por `ovrReferenceValueTiers` / toggle `FIN-VAL-01` na Onda 5A/7A).
 */
export function estimatePlayerReferenceValue(overall: number): bigint {
  const intOvr = Math.trunc(overall);
  if (intOvr >= 90) return 25_000_000n;
  if (intOvr >= 85) return 15_000_000n;
  if (intOvr >= 80) return 8_000_000n;
  if (intOvr >= 75) return 4_000_000n;
  return 1_500_000n;
}
