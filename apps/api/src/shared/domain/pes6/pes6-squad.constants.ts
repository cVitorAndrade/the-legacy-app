import { DomainError } from '../errors/domain.error';

export const PES6_MAX_CLUB_SQUAD_SIZE = 32;
export const PES6_MIN_PLAYABLE_SQUAD_SIZE = 11;
export const PES6_STARTERS_COUNT = 11;
export const PES6_OPT_SLOT_MIN = 0;
export const PES6_OPT_SLOT_MAX = 31;
export const PES6_SHIRT_NUMBER_MIN = 1;
export const PES6_SHIRT_NUMBER_MAX = 99;

export const CLUB_PLAYER_TRANSFER_LISTINGS = [
  'none',
  'for_sale',
  'for_loan',
] as const;
export type ClubPlayerTransferListing =
  (typeof CLUB_PLAYER_TRANSFER_LISTINGS)[number];

/**
 * Regra: FIN-VAL-01 / fonte-unica-de-regras — valor de referência canônico por OVR quando
 * não há valor de aquisição registrado (`acquiredPrice = 0`).
 */
export function estimatePlayerReferenceValue(overall: number): bigint {
  const intOvr = Math.trunc(overall);
  if (intOvr >= 90) return 25_000_000n;
  if (intOvr >= 85) return 15_000_000n;
  if (intOvr >= 80) return 8_000_000n;
  if (intOvr >= 75) return 4_000_000n;
  return 1_500_000n;
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);

/**
 * Conversão segura de `bigint` monetário para `number` JSON na borda HTTP.
 */
export function bigIntToSafeMonetaryNumber(value: bigint): number {
  if (value > MAX_SAFE_BIGINT || value < MIN_SAFE_BIGINT) {
    throw new DomainError(
      'Valor monetário excede a precisão segura de serialização numérica.',
      { code: 'MONETARY_OVERFLOW' },
    );
  }
  return Number(value);
}
