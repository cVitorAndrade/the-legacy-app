import * as argon2 from 'argon2';
import { DUMMY_ARGON2_HASH } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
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

  it('IDN-AUT-01: DUMMY_ARGON2_HASH é processado pelo argon2.verify real sem lançar exceção (anti-timing efetivo)', async () => {
    await expect(
      argon2.verify(DUMMY_ARGON2_HASH, 'qualquer-senha'),
    ).resolves.toBe(false);
    await expect(
      adapter.compare('qualquer-senha', DUMMY_ARGON2_HASH),
    ).resolves.toBe(false);
  });

  it('retorna false sem lançar exceção quando o hash armazenado está vazio ou malformado', async () => {
    await expect(adapter.compare('SecretPass123!', '')).resolves.toBe(false);
    await expect(
      adapter.compare('SecretPass123!', 'not-a-valid-argon2-hash'),
    ).resolves.toBe(false);
    await expect(
      adapter.compare('SecretPass123!', '$argon2id$corrupted-format'),
    ).resolves.toBe(false);
  });
});
