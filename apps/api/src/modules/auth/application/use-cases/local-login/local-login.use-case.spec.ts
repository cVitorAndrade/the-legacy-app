import { FindUserByEmailUseCase } from 'src/modules/user/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { FindIdentityByProviderAndUserIdUseCase } from 'src/modules/identity/application/use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { InvalidCredentialsError } from '../../errors/invalid-credentials.error';
import { DUMMY_ARGON2_HASH, LocalLoginUseCase } from './local-login.use-case';

describe('LocalLoginUseCase', () => {
  const findUserByEmailExecuteMock = jest.fn();
  const findUserByEmail = {
    execute: findUserByEmailExecuteMock,
  } as unknown as FindUserByEmailUseCase;

  const findIdentityExecuteMock = jest.fn();
  const findIdentity = {
    execute: findIdentityExecuteMock,
  } as unknown as FindIdentityByProviderAndUserIdUseCase;

  const createSessionExecuteMock = jest.fn();
  const createSession = {
    execute: createSessionExecuteMock,
  } as unknown as CreateRefreshTokenSessionUseCase;

  const compareMock = jest.fn();
  const hashProvider: HasherProvider = {
    hash: jest.fn(),
    compare: compareMock,
  };

  const createAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: createAccessTokenMock,
    verifyAccessToken: jest.fn(),
  };

  const useCase = new LocalLoginUseCase(
    findUserByEmail,
    findIdentity,
    createSession,
    hashProvider,
    authTokenProvider,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    compareMock.mockResolvedValue(false);
  });

  it('IDN-AUT-01: executa compare com DUMMY_ARGON2_HASH (anti-timing) e lança InvalidCredentialsError quando usuário não existe', async () => {
    findUserByEmailExecuteMock.mockResolvedValue(null);

    await expect(
      useCase.execute({
        email: '  NaoExiste@TheLegacy.GG  ',
        password: 'any-password',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(findUserByEmailExecuteMock).toHaveBeenCalledWith({
      email: 'naoexiste@thelegacy.gg',
    });
    expect(findIdentityExecuteMock).not.toHaveBeenCalled();
    expect(compareMock).toHaveBeenCalledWith('any-password', DUMMY_ARGON2_HASH);
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
  });

  it('IDN-AUT-01: executa compare com DUMMY_ARGON2_HASH quando usuário existe sem identidade LOCAL ou sem passwordHash', async () => {
    const oauthUser = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
      },
      'user-1',
    );
    findUserByEmailExecuteMock.mockResolvedValue(oauthUser);
    findIdentityExecuteMock.mockResolvedValueOnce(null);

    await expect(
      useCase.execute({
        email: 'castolo@thelegacy.gg',
        password: 'valid-password',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(findIdentityExecuteMock).toHaveBeenCalledWith({
      provider: AuthProvider.LOCAL,
      userId: 'user-1',
    });
    expect(compareMock).toHaveBeenCalledWith(
      'valid-password',
      DUMMY_ARGON2_HASH,
    );

    findIdentityExecuteMock.mockResolvedValueOnce(
      new Identity({
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
        passwordHash: null,
        userId: 'user-1',
      }),
    );

    await expect(
      useCase.execute({
        email: 'castolo@thelegacy.gg',
        password: 'valid-password',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
  });

  it('IDN-AUT-01: lança InvalidCredentialsError (kind UNAUTHENTICATED) quando senha não confere', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
      },
      'user-1',
    );
    const identity = new Identity({
      provider: AuthProvider.LOCAL,
      providerId: 'castolo@thelegacy.gg',
      passwordHash: '$argon2id$hash-password',
      userId: 'user-1',
    });

    findUserByEmailExecuteMock.mockResolvedValue(user);
    findIdentityExecuteMock.mockResolvedValue(identity);
    compareMock.mockResolvedValue(false);

    await expect(
      useCase.execute({
        email: 'castolo@thelegacy.gg',
        password: 'wrong-password',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      kind: 'UNAUTHENTICATED',
    });

    expect(compareMock).toHaveBeenCalledWith(
      'wrong-password',
      '$argon2id$hash-password',
    );
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it.each([UserStatus.SUSPENDED, UserStatus.DELETED])(
    'IDN-AUT-01: lança InvalidCredentialsError para usuário com status %s mesmo com senha válida (evita enumeração de conta)',
    async (status) => {
      const inactiveUser = new User(
        {
          name: 'Castolo',
          email: 'castolo@thelegacy.gg',
          username: 'castolo',
          status,
        },
        'user-1',
      );
      const identity = new Identity({
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$hash-password',
        userId: 'user-1',
      });

      findUserByEmailExecuteMock.mockResolvedValue(inactiveUser);
      findIdentityExecuteMock.mockResolvedValue(identity);
      compareMock.mockResolvedValue(true);

      await expect(
        useCase.execute({
          email: 'castolo@thelegacy.gg',
          password: 'valid-password',
          device: 'Chrome',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toBeInstanceOf(InvalidCredentialsError);

      expect(compareMock).toHaveBeenCalledWith(
        'valid-password',
        '$argon2id$hash-password',
      );
      expect(createSessionExecuteMock).not.toHaveBeenCalled();
      expect(createAccessTokenMock).not.toHaveBeenCalled();
    },
  );

  it('IDN-AUT-02: autentica lendo exclusivamente identity.passwordHash e retorna projeção segura sem hashes', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
      'user-1',
    );
    const identity = new Identity({
      provider: AuthProvider.LOCAL,
      providerId: 'castolo@thelegacy.gg',
      passwordHash: '$argon2id$v=19$post-m2-hash',
      userId: 'user-1',
    });

    findUserByEmailExecuteMock.mockResolvedValue(user);
    findIdentityExecuteMock.mockResolvedValue(identity);
    compareMock.mockResolvedValue(true);
    createSessionExecuteMock.mockResolvedValue({
      rawToken: 'refresh-raw',
      sessionId: 'sess-1',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });
    createAccessTokenMock.mockReturnValue('access-jwt');

    const result = await useCase.execute({
      email: 'Castolo@TheLegacy.gg',
      password: 'valid-password',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
    });

    expect(createSessionExecuteMock).toHaveBeenCalledWith({
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      userId: 'user-1',
    });
    expect(createAccessTokenMock).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: UserRole.USER,
      sessionId: 'sess-1',
    });
    expect(result).toEqual({
      rawRefreshToken: 'refresh-raw',
      accessToken: 'access-jwt',
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: UserRole.USER,
      },
    });
    expect('password' in result.user).toBe(false);
    expect('passwordHash' in result.user).toBe(false);
    expect(compareMock).toHaveBeenCalledWith(
      'valid-password',
      '$argon2id$v=19$post-m2-hash',
    );
  });
});
