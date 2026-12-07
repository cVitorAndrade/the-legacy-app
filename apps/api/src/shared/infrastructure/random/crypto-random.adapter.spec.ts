import { CryptoRandomAdapter } from './crypto-random.adapter';

describe('CryptoRandomAdapter', () => {
  const random = new CryptoRandomAdapter();

  it('gera número decimal em [0, 1) via next()', () => {
    for (let i = 0; i < 20; i += 1) {
      const value = random.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('gera inteiro no intervalo inclusivo em nextInt() e retorna o próprio valor quando min === max', () => {
    expect(random.nextInt(7, 7)).toBe(7);

    for (let i = 0; i < 20; i += 1) {
      const value = random.nextInt(-3, 5);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThanOrEqual(5);
    }
  });

  it('gera UUIDs v4 válidos e únicos', () => {
    const a = random.uuid();
    const b = random.uuid();

    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(a).not.toBe(b);
  });

  it('produz sequências idênticas para a mesma seed, trata casos de borda e não muta o array em shuffle', () => {
    const seededA = random.createSeeded('federation-draw-seed-2026');
    const seededB = random.createSeeded('federation-draw-seed-2026');
    const seededOther = random.createSeeded('different-seed-2026');

    const clubs = ['ARS', 'RMA', 'BAR', 'MIL', 'INT', 'BAY', 'CHE', 'LIV'];

    expect(seededA.next()).toBe(seededB.next());
    expect(seededA.nextInt(1, 100)).toBe(seededB.nextInt(1, 100));
    expect(seededA.nextInt(42, 42)).toBe(42);
    expect(seededA.shuffle([])).toEqual([]);
    expect(seededA.shuffle(['ONLY'])).toEqual(['ONLY']);

    const shuffledA = seededA.shuffle(clubs);
    const shuffledB = seededB.shuffle(clubs);
    const shuffledOther = seededOther.shuffle(clubs);

    expect(shuffledA).toEqual(shuffledB);
    expect(shuffledA).not.toEqual(shuffledOther);
    expect(clubs).toEqual([
      'ARS',
      'RMA',
      'BAR',
      'MIL',
      'INT',
      'BAY',
      'CHE',
      'LIV',
    ]);
  });

  it('lança RangeError quando o intervalo de inteiros é inválido ou atinge a amplitude limite MAX_CRYPTO_INT_SPAN', () => {
    const maxAllowedSpan = 2 ** 48 - 2;
    const withinLimit = random.nextInt(0, maxAllowedSpan);
    expect(withinLimit).toBeGreaterThanOrEqual(0);
    expect(withinLimit).toBeLessThanOrEqual(maxAllowedSpan);

    expect(() => random.nextInt(10, 5)).toThrow(RangeError);
    expect(() => random.nextInt(1.5, 5)).toThrow(RangeError);
    expect(() => random.nextInt(Number.NaN, 5)).toThrow(RangeError);
    expect(() => random.nextInt(0, Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
    expect(() => random.nextInt(0, 2 ** 48 - 1)).toThrow(RangeError);

    const seeded = random.createSeeded('seed-error');
    expect(seeded.nextInt(0, maxAllowedSpan)).toBeGreaterThanOrEqual(0);
    expect(() => seeded.nextInt(10, 5)).toThrow(RangeError);
    expect(() => seeded.nextInt(0, 2 ** 48 - 1)).toThrow(RangeError);
  });
});
