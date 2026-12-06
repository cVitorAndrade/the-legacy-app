import { CryptoRandomAdapter } from './crypto-random.adapter';

describe('CryptoRandomAdapter', () => {
  const random = new CryptoRandomAdapter();

  it('gera UUIDs v4 válidos e únicos', () => {
    const a = random.uuid();
    const b = random.uuid();

    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(a).not.toBe(b);
  });

  it('produz sequências idênticas para a mesma seed e não muta o array em shuffle', () => {
    const seededA = random.createSeeded('federation-draw-seed-2026');
    const seededB = random.createSeeded('federation-draw-seed-2026');
    const seededOther = random.createSeeded('different-seed-2026');

    const clubs = ['ARS', 'RMA', 'BAR', 'MIL', 'INT', 'BAY', 'CHE', 'LIV'];

    expect(seededA.next()).toBe(seededB.next());
    expect(seededA.nextInt(1, 100)).toBe(seededB.nextInt(1, 100));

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

  it('lança RangeError quando o intervalo de inteiros é inválido', () => {
    expect(() => random.nextInt(10, 5)).toThrow(RangeError);
    expect(() => random.nextInt(1.5, 5)).toThrow(RangeError);
  });
});
