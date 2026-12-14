import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Money, bigIntToSafeMonetaryNumber } from './money.vo';

describe('Money Value Object (FIN-LED-03)', () => {
  it('FIN-LED-03: opera aritmética inteira exata em bigint incluindo valores acima de Number.MAX_SAFE_INTEGER', () => {
    const huge = Money.fromBigInt(9_999_999_999_999_999_999n);
    const delta = Money.fromBigInt(1n);

    expect(huge.add(delta).amount).toBe(10_000_000_000_000_000_000n);
    expect(huge.subtract(delta).amount).toBe(9_999_999_999_999_999_998n);
    expect(huge.negate().isNegative()).toBe(true);
    expect(huge.negate().abs().equals(huge)).toBe(true);
    expect(Money.zero().isZero()).toBe(true);
    expect(
      Money.sum([Money.fromSafeInt(100), Money.fromSafeInt(-40)]).amount,
    ).toBe(60n);
    expect(Money.fromSafeInt(250_000).multiplyByInt(14).amount).toBe(
      3_500_000n,
    );
  });

  it('FIN-LED-03: aplica basis points (1% = 100 bps) com half_up e floor sem usar float', () => {
    // 5% de 100_001 = 5000.05 -> half_up = 5000, floor = 5000
    expect(
      Money.fromSafeInt(100_001).applyBasisPoints(500, 'half_up').amount,
    ).toBe(5_000n);
    // 50% de 3 = 1.5 -> half_up = 2, floor = 1
    expect(Money.fromSafeInt(3).applyBasisPoints(5_000, 'half_up').amount).toBe(
      2n,
    );
    expect(Money.fromSafeInt(3).applyBasisPoints(5_000, 'floor').amount).toBe(
      1n,
    );
    // Negativo: -3 * 50% -> half_up = -2, floor = -2
    expect(
      Money.fromSafeInt(-3).applyBasisPoints(5_000, 'half_up').amount,
    ).toBe(-2n);
    expect(Money.fromSafeInt(-3).applyBasisPoints(5_000, 'floor').amount).toBe(
      -2n,
    );
    expect(Money.fromSafeInt(100).applyBasisPoints(0).amount).toBe(0n);
  });

  it('FIN-LED-03: rejeita floats, NaN, Infinity, bps negativo e overflow na conversão toSafeNumber', () => {
    expect(() => Money.fromSafeInt(12.5)).toThrow(DomainError);
    expect(() => Money.fromSafeInt(Number.NaN)).toThrow(DomainError);
    expect(() => Money.fromSafeInt(Number.POSITIVE_INFINITY)).toThrow(
      DomainError,
    );
    expect(() => Money.fromSafeInt(100).applyBasisPoints(-1)).toThrow(
      DomainError,
    );
    expect(() => Money.fromSafeInt(100).applyBasisPoints(1.5)).toThrow(
      DomainError,
    );
    expect(() => Money.fromSafeInt(100).multiplyByInt(1.2)).toThrow(
      DomainError,
    );

    const overflow = Money.fromBigInt(BigInt(Number.MAX_SAFE_INTEGER) + 1n);
    expect(() => overflow.toSafeNumber()).toThrow(DomainError);
    expect(() => bigIntToSafeMonetaryNumber(overflow.amount)).toThrow(
      DomainError,
    );
    expect(bigIntToSafeMonetaryNumber(150_000_000n)).toBe(150_000_000);
  });
});
