import { DomainError } from '../errors/domain.error';
import { bigIntToSafeMonetaryNumber } from './pes6-squad.constants';

describe('pes6-squad.constants', () => {
  it('FIN-LED-03: bigIntToSafeMonetaryNumber converte valores seguros e lança MONETARY_RANGE_OVERFLOW além de MAX/MIN_SAFE_INTEGER', () => {
    expect(bigIntToSafeMonetaryNumber(0n)).toBe(0);
    expect(bigIntToSafeMonetaryNumber(100_000_000n)).toBe(100_000_000);
    expect(bigIntToSafeMonetaryNumber(-50_000n)).toBe(-50_000);
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(
      Number.MAX_SAFE_INTEGER,
    );
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MIN_SAFE_INTEGER))).toBe(
      Number.MIN_SAFE_INTEGER,
    );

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
