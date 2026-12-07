import { CryptoTokenHashAdapter } from './crypto-token-hash.adapter';

describe('CryptoTokenHashAdapter', () => {
  const adapter = new CryptoTokenHashAdapter();

  it('gera digest SHA-256 determinístico em hexadecimal (64 caracteres)', () => {
    const knownVector = adapter.hash('abc');
    expect(knownVector).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(adapter.hash('abc')).toBe(knownVector);
  });

  it('gera hashes distintos para entradas diferentes', () => {
    const hashA = adapter.hash('refresh-token-a');
    const hashB = adapter.hash('refresh-token-b');

    expect(hashA).toMatch(/^[0-9a-f]{64}$/);
    expect(hashB).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA).not.toBe(hashB);
  });
});
