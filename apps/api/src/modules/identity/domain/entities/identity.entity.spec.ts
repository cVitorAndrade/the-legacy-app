import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Identity } from './identity.entity';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function captureThrownError(fn: () => void): unknown {
  try {
    fn();
    return null;
  } catch (error: unknown) {
    return error;
  }
}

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
    expect(identity.passwordHash).toBeNull();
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
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$v=19$old-hash',
      },
      'identity-1',
    );

    const newCreatedAt = new Date('2026-02-01T00:00:00.000Z');
    const newUpdatedAt = new Date('2026-02-02T00:00:00.000Z');

    identity.id = 'identity-2';
    identity.userId = 'user-2';
    identity.passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$hash';
    expect(identity.passwordHash).toBe('$argon2id$v=19$m=65536,t=3,p=4$hash');

    identity.passwordHash = null;
    identity.provider = AuthProvider.GOOGLE;
    identity.providerId = 'google-sub-123';
    identity.createdAt = newCreatedAt;
    identity.updatedAt = newUpdatedAt;

    expect(identity.id).toBe('identity-2');
    expect(identity.userId).toBe('user-2');
    expect(identity.provider).toBe(AuthProvider.GOOGLE);
    expect(identity.providerId).toBe('google-sub-123');
    expect(identity.passwordHash).toBeNull();
    expect(identity.createdAt).toBe(newCreatedAt);
    expect(identity.updatedAt).toBe(newUpdatedAt);
  });

  it('IDN-AUT-02: preserva passwordHash explícito quando informado em identidade LOCAL', () => {
    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$hash-local',
      },
      'identity-local-1',
    );

    expect(identity.providerId).toBe('castolo@thelegacy.gg');
    expect(identity.passwordHash).toBe('$argon2id$hash-local');
  });

  it.each([AuthProvider.GOOGLE, AuthProvider.DISCORD])(
    'IDN-AUT-02: rejeita passwordHash em identidade OAuth (%s) no construtor e no setter',
    (provider) => {
      const ctorError = captureThrownError(
        () =>
          new Identity({
            userId: 'user-1',
            provider,
            providerId: `${provider.toLowerCase()}-sub-1`,
            passwordHash: '$argon2id$forbidden',
          }),
      );
      expect(ctorError).toBeInstanceOf(DomainError);
      expect(ctorError).toMatchObject({
        code: 'INVALID_IDENTITY_PASSWORD_HASH',
      });

      const oauthIdentity = new Identity({
        userId: 'user-1',
        provider,
        providerId: `${provider.toLowerCase()}-sub-1`,
      });

      const setterError = captureThrownError(() => {
        oauthIdentity.passwordHash = '$argon2id$forbidden';
      });
      expect(setterError).toBeInstanceOf(DomainError);
      expect(setterError).toMatchObject({
        code: 'INVALID_IDENTITY_PASSWORD_HASH',
      });
    },
  );

  it.each(['', '   '])(
    'IDN-AUT-02: rejeita passwordHash vazio ou apenas espaços ("%s") em identidade LOCAL',
    (blankHash) => {
      const error = captureThrownError(
        () =>
          new Identity({
            userId: 'user-1',
            provider: AuthProvider.LOCAL,
            providerId: 'castolo@thelegacy.gg',
            passwordHash: blankHash,
          }),
      );

      expect(error).toBeInstanceOf(DomainError);
      expect(error).toMatchObject({
        code: 'INVALID_IDENTITY_PASSWORD_HASH',
      });
    },
  );

  it('IDN-AUT-02: rejeita alterar provider para OAuth enquanto passwordHash estiver preenchido', () => {
    const identity = new Identity({
      userId: 'user-1',
      provider: AuthProvider.LOCAL,
      providerId: 'castolo@thelegacy.gg',
      passwordHash: '$argon2id$hash-local',
    });

    const error = captureThrownError(() => {
      identity.provider = AuthProvider.GOOGLE;
    });

    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({
      code: 'INVALID_IDENTITY_PASSWORD_HASH',
    });
  });
});
