import { CryptoAdapter } from './crypto.adapter';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('CryptoAdapter', () => {
  const adapter = new CryptoAdapter();

  it('gera string hexadecimal de 64 bytes (128 caracteres) por padrão e valores únicos', () => {
    const a = adapter.generateString();
    const b = adapter.generateString();

    expect(a).toMatch(/^[0-9a-f]{128}$/);
    expect(b).toMatch(/^[0-9a-f]{128}$/);
    expect(a).not.toBe(b);
  });

  it('respeita quantidade customizada de bytes em generateString()', () => {
    expect(adapter.generateString(16)).toMatch(/^[0-9a-f]{32}$/);
    expect(adapter.generateString(32)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('gera UUID v4 válidos e únicos em generateUUID()', () => {
    const first = adapter.generateUUID();
    const second = adapter.generateUUID();

    expect(first).toMatch(UUID_V4_REGEX);
    expect(second).toMatch(UUID_V4_REGEX);
    expect(first).not.toBe(second);
  });
});
