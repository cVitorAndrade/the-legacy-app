import { CreateIdentityUseCase } from 'src/modules/identity/application/use-cases/create-identity/create-identity.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { CreateUserUseCase } from 'src/modules/user/application/use-cases/create-user/create-user.use-case';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { LocalRegisterUseCase } from './local-register.use-case';

describe('LocalRegisterUseCase', () => {
  const createIdentityExecuteMock = jest.fn();
  const createIdentity = {
    execute: createIdentityExecuteMock,
  } as unknown as CreateIdentityUseCase;

  const createUserExecuteMock = jest.fn();
  const createUser = {
    execute: createUserExecuteMock,
  } as unknown as CreateUserUseCase;

  const createAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: createAccessTokenMock,
    verifyAccessToken: jest.fn(),
    createRefreshToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
  };

  const createSessionExecuteMock = jest.fn();
  const createSession = {
    execute: createSessionExecuteMock,
  } as unknown as CreateRefreshTokenSessionUseCase;

  const transactionExecuteMock = jest.fn(<T>(cb: () => Promise<T>) => cb());
  const transactionManager: TransactionManagerService = {
    execute: transactionExecuteMock,
  };

  const useCase = new LocalRegisterUseCase(
    createIdentity,
    createUser,
    authTokenProvider,
    createSession,
    transactionManager,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    transactionExecuteMock.mockImplementation(<T>(cb: () => Promise<T>) =>
      cb(),
    );
  });

  it('cria usuário, identidade LOCAL e sessão inicial atomicamente, emitindo JWT com role e projeção segura', async () => {
    const user = new User(
      {
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        password: 'argon2-password-hash',
        role: UserRole.USER,
      },
      'user-99',
    );

    createUserExecuteMock.mockResolvedValue(user);
    createIdentityExecuteMock.mockResolvedValue(undefined);
    createSessionExecuteMock.mockResolvedValue({
      rawToken: 'initial-refresh-token',
      sessionId: 'sess-99',
      expiresAt: new Date(),
    });
    createAccessTokenMock.mockReturnValue('initial-access-jwt');

    const result = await useCase.execute({
      name: 'Minanda',
      email: 'minanda@thelegacy.gg',
      username: 'minanda',
      password: 'plain-password-123',
      device: 'Firefox',
      ipAddress: '10.0.0.1',
    });

    expect(transactionExecuteMock).toHaveBeenCalledTimes(1);
    expect(createIdentityExecuteMock).toHaveBeenCalledWith({
      provider: AuthProvider.LOCAL,
      providerId: 'argon2-password-hash',
      userId: 'user-99',
    });
    expect(createSessionExecuteMock).toHaveBeenCalledWith({
      device: 'Firefox',
      ipAddress: '10.0.0.1',
      userId: 'user-99',
    });
    expect(createAccessTokenMock).toHaveBeenCalledWith({
      sub: 'user-99',
      email: 'minanda@thelegacy.gg',
      name: 'Minanda',
      username: 'minanda',
      role: UserRole.USER,
      sessionId: 'sess-99',
    });
    expect(result).toEqual({
      accessToken: 'initial-access-jwt',
      rawRefreshToken: 'initial-refresh-token',
      user: {
        id: 'user-99',
        email: 'minanda@thelegacy.gg',
        name: 'Minanda',
        username: 'minanda',
        role: UserRole.USER,
      },
    });
    expect('password' in result.user).toBe(false);
  });
});
