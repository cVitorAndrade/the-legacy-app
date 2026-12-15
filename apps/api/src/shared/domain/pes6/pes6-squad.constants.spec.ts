import { DomainError } from '../errors/domain.error';
import {
  bigIntToSafeMonetaryNumber,
  estimatePlayerReferenceValue,
} from './pes6-squad.constants';

describe('pes6-squad.constants', () => {
  it('FIN-VAL-01: estimatePlayerReferenceValue respeita exatamente os limites de OVR (74/75/79/80/84/85/89/90)', () => {
    expect(estimatePlayerReferenceValue(74)).toBe(1_500_000n);
    expect(estimatePlayerReferenceValue(75)).toBe(4_000_000n);
    expect(estimatePlayerReferenceValue(79)).toBe(4_000_000n);
    expect(estimatePlayerReferenceValue(80)).toBe(8_000_000n);
    expect(estimatePlayerReferenceValue(84)).toBe(8_000_000n);
    expect(estimatePlayerReferenceValue(85)).toBe(15_000_000n);
    expect(estimatePlayerReferenceValue(89)).toBe(15_000_000n);
    expect(estimatePlayerReferenceValue(90)).toBe(25_000_000n);
  });

  it('bigIntToSafeMonetaryNumber converte valores seguros e rejeita overflow além de MAX/MIN_SAFE_INTEGER', () => {
    expect(bigIntToSafeMonetaryNumber(0n)).toBe(0);
    expect(bigIntToSafeMonetaryNumber(100_000_000n)).toBe(100_000_000);
    expect(bigIntToSafeMonetaryNumber(-50_000n)).toBe(-50_000);
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(
      Number.MAX_SAFE_INTEGER,
    );
    expect(bigIntToSafeMonetaryNumber(BigInt(Number.MIN_SAFE_INTEGER))).toBe(
      Number.MIN_SAFE_INTEGER,
    );

    expect(() =>
      bigIntToSafeMonetaryNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n),
    ).toThrow(DomainError);
    expect(() =>
      bigIntToSafeMonetaryNumber(BigInt(Number.MIN_SAFE_INTEGER) - 1n),
    ).toThrow(DomainError);
  });
});
