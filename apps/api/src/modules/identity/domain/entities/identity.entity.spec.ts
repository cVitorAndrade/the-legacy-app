import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { Identity } from './identity.entity';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('Identity (Domain Entity)', () => {
  it('cria identidade com UUID v4 e timestamps padrão quando omitidos', () => {
    const identity = new Identity({
      userId: 'user-1',
      provider: AuthProvider.LOCAL,
      providerId: 'argon2-hash',
    });

    expect(identity.id).toMatch(UUID_V4_REGEX);
    expect(identity.userId).toBe('user-1');
    expect(identity.provider).toBe(AuthProvider.LOCAL);
    expect(identity.providerId).toBe('argon2-hash');
    expect(identity.createdAt).toBeInstanceOf(Date);
    expect(identity.updatedAt).toBeInstanceOf(Date);
  });

  it('reconstitui identidade preservando id e timestamps explícitos', () => {
    const createdAt = new Date('2026-01-05T08:00:00.000Z');
    const updatedAt = new Date('2026-01-06T09:00:00.000Z');

    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.DISCORD,
        providerId: 'discord-987654',
        createdAt,
        updatedAt,
      },
      'identity-fixed-id',
    );

    expect(identity.id).toBe('identity-fixed-id');
    expect(identity.provider).toBe(AuthProvider.DISCORD);
    expect(identity.providerId).toBe('discord-987654');
    expect(identity.createdAt).toBe(createdAt);
    expect(identity.updatedAt).toBe(updatedAt);
  });

  it('permite atualizar propriedades via setters mantendo coerência nos getters', () => {
    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'old-hash',
      },
      'identity-1',
    );

    const newCreatedAt = new Date('2026-02-01T00:00:00.000Z');
    const newUpdatedAt = new Date('2026-02-02T00:00:00.000Z');

    identity.id = 'identity-2';
    identity.userId = 'user-2';
    identity.provider = AuthProvider.GOOGLE;
    identity.providerId = 'google-sub-123';
    identity.createdAt = newCreatedAt;
    identity.updatedAt = newUpdatedAt;

    expect(identity.id).toBe('identity-2');
    expect(identity.userId).toBe('user-2');
    expect(identity.provider).toBe(AuthProvider.GOOGLE);
    expect(identity.providerId).toBe('google-sub-123');
    expect(identity.createdAt).toBe(newCreatedAt);
    expect(identity.updatedAt).toBe(newUpdatedAt);
  });
});
