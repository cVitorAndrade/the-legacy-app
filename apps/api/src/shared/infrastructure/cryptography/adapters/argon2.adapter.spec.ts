import { Argon2Adapter } from './argon2.adapter';

describe('Argon2Adapter', () => {
  const adapter = new Argon2Adapter();

  it('gera hash Argon2 com salt único e valida corretamente senha correta e incorreta', async () => {
    const hashA = await adapter.hash('SecretPass123!');
    const hashB = await adapter.hash('SecretPass123!');

    expect(hashA).toMatch(/^\$argon2/);
    expect(hashA).not.toBe('SecretPass123!');
    expect(hashA).not.toBe(hashB);

    await expect(adapter.compare('SecretPass123!', hashA)).resolves.toBe(true);
    await expect(adapter.compare('WrongPass123!', hashA)).resolves.toBe(false);
  });
});
