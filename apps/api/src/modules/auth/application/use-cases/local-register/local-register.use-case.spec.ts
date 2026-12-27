import { CreateIdentityUseCase } from 'src/modules/identity/application/use-cases/create-identity/create-identity.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { CreateUserUseCase } from 'src/modules/user/application/use-cases/create-user/create-user.use-case';
import { EmailAlreadyInUseError } from 'src/modules/user/application/errors/email-already-in-use.error';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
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
  };

  const createSessionExecuteMock = jest.fn();
  const createSession = {
    execute: createSessionExecuteMock,
  } as unknown as CreateRefreshTokenSessionUseCase;

  const transactionExecuteMock = jest.fn((cb: () => Promise<unknown>) => cb());
  const transactionManager: TransactionManagerService = {
    execute: <T>(cb: () => Promise<T>) =>
      transactionExecuteMock(cb) as Promise<T>,
  };

  const hashMock = jest.fn<Promise<string>, [string]>();
  const hashProvider: HasherProvider = {
    hash: hashMock,
    compare: jest.fn(),
  };

  const useCase = new LocalRegisterUseCase(
    createIdentity,
    createUser,
    authTokenProvider,
    createSession,
    transactionManager,
    hashProvider,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    hashMock.mockResolvedValue('$argon2id$password-hash');
    transactionExecuteMock.mockImplementation((cb: () => Promise<unknown>) =>
      cb(),
    );
  });

  it('IDN-AUT-02: gera hash Argon2 fora da tx, cria usuário + identidade LOCAL (providerId=email, passwordHash) + sessão atomicamente e emite JWT após commit', async () => {
    const callOrder: string[] = [];
    const user = new User(
      {
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        role: UserRole.USER,
      },
      'user-99',
    );

    hashMock.mockImplementation(() => {
      callOrder.push('hashPassword');
      return Promise.resolve('$argon2id$password-hash');
    });
    transactionExecuteMock.mockImplementation(
      async (cb: () => Promise<unknown>) => {
        callOrder.push('tx:start');
        const output = await cb();
        callOrder.push('tx:commit');
        return output;
      },
    );
    createUserExecuteMock.mockImplementation(() => {
      callOrder.push('createUser');
      return Promise.resolve(user);
    });
    createIdentityExecuteMock.mockImplementation(() => {
      callOrder.push('createIdentity');
      return Promise.resolve(undefined);
    });
    createSessionExecuteMock.mockImplementation(() => {
      callOrder.push('createSession');
      return Promise.resolve({
        rawToken: 'initial-refresh-token',
        sessionId: 'sess-99',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      });
    });
    createAccessTokenMock.mockImplementation(() => {
      callOrder.push('createAccessToken');
      return 'initial-access-jwt';
    });

    const result = await useCase.execute({
      name: 'Minanda',
      email: 'minanda@thelegacy.gg',
      username: 'minanda',
      password: 'plain-password-123',
      device: 'Firefox',
      ipAddress: '10.0.0.1',
    });

    expect(transactionExecuteMock).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual([
      'hashPassword',
      'tx:start',
      'createUser',
      'createIdentity',
      'createSession',
      'tx:commit',
      'createAccessToken',
    ]);
    expect(createUserExecuteMock).toHaveBeenCalledWith({
      name: 'Minanda',
      email: 'minanda@thelegacy.gg',
      username: 'minanda',
    });
    expect(createIdentityExecuteMock).toHaveBeenCalledWith({
      provider: AuthProvider.LOCAL,
      providerId: 'minanda@thelegacy.gg',
      passwordHash: '$argon2id$password-hash',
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
    expect('passwordHash' in result.user).toBe(false);
  });

  it('aborta transação e propaga EmailAlreadyInUseError sem criar identidade, sessão ou JWT', async () => {
    createUserExecuteMock.mockRejectedValue(
      new EmailAlreadyInUseError('minanda@thelegacy.gg'),
    );

    await expect(
      useCase.execute({
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        password: 'plain-password-123',
        device: 'Firefox',
        ipAddress: '10.0.0.1',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyInUseError);

    expect(createIdentityExecuteMock).not.toHaveBeenCalled();
    expect(createSessionExecuteMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it('aborta sem criar sessão ou JWT quando a criação de identidade falha dentro da transação', async () => {
    const user = new User(
      {
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
      },
      'user-99',
    );
    createUserExecuteMock.mockResolvedValue(user);
    createIdentityExecuteMock.mockRejectedValue(new Error('identity conflict'));

    await expect(
      useCase.execute({
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        password: 'plain-password-123',
        device: 'Firefox',
        ipAddress: '10.0.0.1',
      }),
    ).rejects.toThrow('identity conflict');

    expect(createSessionExecuteMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it('não emite JWT quando a criação da sessão de refresh token falha dentro da transação', async () => {
    const user = new User(
      {
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
      },
      'user-99',
    );
    createUserExecuteMock.mockResolvedValue(user);
    createIdentityExecuteMock.mockResolvedValue(undefined);
    createSessionExecuteMock.mockRejectedValue(new Error('session db error'));

    await expect(
      useCase.execute({
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        password: 'plain-password-123',
        device: 'Firefox',
        ipAddress: '10.0.0.1',
      }),
    ).rejects.toThrow('session db error');

    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });
});
