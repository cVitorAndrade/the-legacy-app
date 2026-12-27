import {
  MAX_SAFE_MONETARY_BIGINT,
  MIN_SAFE_MONETARY_BIGINT,
} from '@repo/contracts';
import { DomainError } from '../errors/domain.error';

/**
 * Regra: FIN-LED-03 / T03-04 — Fonte única para conversão segura de `bigint` monetário
 * para `number` na borda HTTP/JSON, lançando sempre `DomainError('MONETARY_RANGE_OVERFLOW')` (422).
 */
export function bigIntToSafeMonetaryNumber(value: bigint): number {
  if (value < MIN_SAFE_MONETARY_BIGINT || value > MAX_SAFE_MONETARY_BIGINT) {
    throw new DomainError(
      `Valor monetário ${value.toString()} excede Number.MAX_SAFE_INTEGER.`,
      { code: 'MONETARY_RANGE_OVERFLOW', kind: 'DOMAIN_RULE' },
    );
  }
  return Number(value);
}

/**
 * Alias semântico para `bigIntToSafeMonetaryNumber`.
 */
export const toSafeMonetaryNumber = bigIntToSafeMonetaryNumber;
