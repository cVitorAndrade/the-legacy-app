import { DomainError } from '../errors/domain.error';
import {
  bigIntToSafeMonetaryNumber,
  toSafeMonetaryNumber,
} from './to-safe-monetary-number';

describe('to-safe-monetary-number (FIN-LED-03)', () => {
  it('FIN-LED-03: converte valores seguros incluindo 0, negativos e limites exatos de SAFE_INTEGER', () => {
    expect(bigIntToSafeMonetaryNumber(0n)).toBe(0);
    expect(bigIntToSafeMonetaryNumber(50_000_000n)).toBe(50_000_000);
    expect(toSafeMonetaryNumber(-125_000n)).toBe(-125_000);
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(
      Number.MAX_SAFE_INTEGER,
    );
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MIN_SAFE_INTEGER))).toBe(
      Number.MIN_SAFE_INTEGER,
    );
  });

  it('FIN-LED-03: lança DomainError MONETARY_RANGE_OVERFLOW (422) em overflow positivo e negativo', () => {
    for (const outOfRange of [
      BigInt(Number.MAX_SAFE_INTEGER) + 1n,
      BigInt(Number.MIN_SAFE_INTEGER) - 1n,
    ]) {
      let caught: unknown;
      try {
        bigIntToSafeMonetaryNumber(outOfRange);
      } catch (error: unknown) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainError);
      expect(caught).toMatchObject({
        code: 'MONETARY_RANGE_OVERFLOW',
        kind: 'DOMAIN_RULE',
      });
    }
  });
});
