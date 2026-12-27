import { FindUserByEmailUseCase } from 'src/modules/user/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { FindIdentityByProviderAndUserIdUseCase } from 'src/modules/identity/application/use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { HasheProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { InvalidCredentialsError } from '../../errors/invalid-credentials.error';
import { LocalLoginUseCase } from './local-login.use-case';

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
  const hashProvider: HasheProvider = {
    hash: jest.fn(),
    compare: compareMock,
  };

  const createAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: createAccessTokenMock,
    verifyAccessToken: jest.fn(),
    createRefreshToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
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
  });

  it('lança InvalidCredentialsError quando usuário não existe sem consultar identidade nem comparar senha', async () => {
    findUserByEmailExecuteMock.mockResolvedValue(null);

    await expect(
      useCase.execute({
        email: 'naoexiste@thelegacy.gg',
        password: 'any-password',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(findIdentityExecuteMock).not.toHaveBeenCalled();
    expect(compareMock).not.toHaveBeenCalled();
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
  });

  it('lança InvalidCredentialsError quando usuário existe mas não possui identidade LOCAL vinculada', async () => {
    const oauthUser = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'unused-password',
      },
      'user-1',
    );
    findUserByEmailExecuteMock.mockResolvedValue(oauthUser);
    findIdentityExecuteMock.mockResolvedValue(null);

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
    expect(compareMock).not.toHaveBeenCalled();
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
  });

  it('lança InvalidCredentialsError (kind UNAUTHENTICATED) quando senha não confere', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'hash-password',
      },
      'user-1',
    );
    const identity = new Identity({
      provider: AuthProvider.LOCAL,
      providerId: 'hash-password',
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

    expect(compareMock).toHaveBeenCalledWith('wrong-password', 'hash-password');
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it.each([UserStatus.SUSPENDED, UserStatus.DELETED])(
    'lança InvalidCredentialsError para usuário com status %s mesmo com senha válida (evita enumeração de conta)',
    async (status) => {
      const inactiveUser = new User(
        {
          name: 'Castolo',
          email: 'castolo@thelegacy.gg',
          username: 'castolo',
          password: 'hash-password',
          status,
        },
        'user-1',
      );
      const identity = new Identity({
        provider: AuthProvider.LOCAL,
        providerId: 'hash-password',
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
        'hash-password',
      );
      expect(createSessionExecuteMock).not.toHaveBeenCalled();
      expect(createAccessTokenMock).not.toHaveBeenCalled();
    },
  );

  it('retorna tokens e projeção segura do usuário (sem expor hash de senha)', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'secret-argon2-hash',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
      'user-1',
    );
    const identity = new Identity({
      provider: AuthProvider.LOCAL,
      providerId: 'secret-argon2-hash',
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
      email: 'castolo@thelegacy.gg',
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
      'secret-argon2-hash',
    );
  });

  it('IDN-AUT-02: prioriza identity.passwordHash pós-M1 quando providerId já contém o e-mail normalizado', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'legacy-users-password',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
      'user-1',
    );
    const identity = new Identity({
      provider: AuthProvider.LOCAL,
      providerId: 'castolo@thelegacy.gg',
      passwordHash: '$argon2id$v=19$post-m1-hash',
      userId: 'user-1',
    });

    findUserByEmailExecuteMock.mockResolvedValue(user);
    findIdentityExecuteMock.mockResolvedValue(identity);
    compareMock.mockResolvedValue(true);
    createSessionExecuteMock.mockResolvedValue({
      rawToken: 'refresh-raw-m1',
      sessionId: 'sess-m1',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });
    createAccessTokenMock.mockReturnValue('access-jwt-m1');

    const result = await useCase.execute({
      email: 'castolo@thelegacy.gg',
      password: 'valid-password',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
    });

    expect(compareMock).toHaveBeenCalledWith(
      'valid-password',
      '$argon2id$v=19$post-m1-hash',
    );
    expect(result.accessToken).toBe('access-jwt-m1');
    expect('passwordHash' in result.user).toBe(false);
  });
});
