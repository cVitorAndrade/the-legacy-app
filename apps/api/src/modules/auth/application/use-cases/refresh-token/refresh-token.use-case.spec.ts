import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { FindRefreshTokenSessionByTokenHashUseCase } from 'src/modules/refresh-token-session/application/use-cases/find-refresh-token-session-by-token-hash/find-refresh-token-session-by-token-hash.use-case';
import { FindUserByIdUseCase } from 'src/modules/user/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { CreateRefreshTokenSessionUseCase } from 'src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case';
import { RevokeRefreshTokenSessionIfActiveUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-refresh-token-session-if-active/revoke-refresh-token-session-if-active.use-case';
import { RevokeAllRefreshTokenSessionsByFamilyIdUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-all-refresh-token-sessions-by-family-id/revoke-all-refresh-token-sessions-by-family-id.use-case';
import { RevokeAllRefreshTokenSessionsByUserIdUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-all-refresh-token-sessions-by-user-id/revoke-all-refresh-token-sessions-by-user-id.use-case';
import { InvalidRefreshTokenError } from '../../errors/invalid-refresh-token.error';
import { RefreshTokenExpiredError } from '../../errors/refresh-token-expired.error';
import { RefreshTokenReusedError } from '../../errors/refresh-token-reused.error';
import { InactiveUserError } from '../../errors/inactive-user.error';
import { RefreshTokenUseCase } from './refresh-token.use-case';

describe('RefreshTokenUseCase', () => {
  const fixedNow = new Date('2026-12-06T22:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const hashMock = jest.fn((raw: string) => `hash:${raw}`);
  const tokenHashProvider: TokenHashProvider = { hash: hashMock };

  const findSessionByHashMock = jest.fn();
  const findSessionByHash = {
    execute: findSessionByHashMock,
  } as unknown as FindRefreshTokenSessionByTokenHashUseCase;

  const findUserByIdMock = jest.fn();
  const findUserById = {
    execute: findUserByIdMock,
  } as unknown as FindUserByIdUseCase;

  const createSessionMock = jest.fn();
  const createSession = {
    execute: createSessionMock,
  } as unknown as CreateRefreshTokenSessionUseCase;

  const revokeIfActiveMock = jest.fn();
  const revokeIfActive = {
    execute: revokeIfActiveMock,
  } as unknown as RevokeRefreshTokenSessionIfActiveUseCase;

  const revokeFamilyMock = jest.fn();
  const revokeFamily = {
    execute: revokeFamilyMock,
  } as unknown as RevokeAllRefreshTokenSessionsByFamilyIdUseCase;

  const revokeAllByUserMock = jest.fn();
  const revokeAllByUser = {
    execute: revokeAllByUserMock,
  } as unknown as RevokeAllRefreshTokenSessionsByUserIdUseCase;

  const createAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: createAccessTokenMock,
    verifyAccessToken: jest.fn(),
  };

  const transactionExecuteMock = jest.fn((cb: () => Promise<unknown>) => cb());
  const transactionManager: TransactionManagerService = {
    execute: <T>(cb: () => Promise<T>) =>
      transactionExecuteMock(cb) as Promise<T>,
  };

  const useCase = new RefreshTokenUseCase(
    tokenHashProvider,
    findSessionByHash,
    findUserById,
    createSession,
    revokeIfActive,
    revokeFamily,
    revokeAllByUser,
    authTokenProvider,
    transactionManager,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    transactionExecuteMock.mockImplementation((cb: () => Promise<unknown>) =>
      cb(),
    );
    revokeIfActiveMock.mockResolvedValue(true);
  });

  it('IDN-SES-01: rotaciona refresh token atomicamente dentro da transação e emite novo accessToken com role', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:old-token',
        familyId: 'fam-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        createdAt: new Date('2026-12-06T20:00:00.000Z'),
        expiresAt: new Date('2026-12-13T20:00:00.000Z'),
        revokedAt: null,
      },
      'sess-old',
    );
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

    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(user);
    createSessionMock.mockResolvedValue({
      rawToken: 'new-raw-token',
      sessionId: 'sess-new',
      expiresAt: new Date('2026-12-13T22:00:00.000Z'),
    });
    createAccessTokenMock.mockReturnValue('new-access-jwt');

    const result = await useCase.execute({
      rawRefreshToken: 'old-token',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
    });

    expect(transactionExecuteMock).toHaveBeenCalledTimes(1);
    expect(revokeIfActiveMock).toHaveBeenCalledWith({ id: 'sess-old' });
    expect(createSessionMock).toHaveBeenCalledWith({
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      userId: 'user-1',
      familyId: 'fam-1',
    });
    expect(createAccessTokenMock).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: UserRole.USER,
      sessionId: 'sess-new',
    });
    expect(result).toEqual({
      accessToken: 'new-access-jwt',
      rawRefreshToken: 'new-raw-token',
    });
  });

  it('aceita rotação quando falta exatamente 1ms para expirar (fronteira expiresAt > now)', async () => {
    const almostExpiredSession = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:almost-expired',
        familyId: 'fam-boundary',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date(fixedNow.getTime() + 1),
        revokedAt: null,
      },
      'sess-boundary',
    );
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

    findSessionByHashMock.mockResolvedValue(almostExpiredSession);
    findUserByIdMock.mockResolvedValue(user);
    createSessionMock.mockResolvedValue({
      rawToken: 'boundary-new-raw',
      sessionId: 'sess-boundary-new',
      expiresAt: new Date('2026-12-13T22:00:00.000Z'),
    });
    createAccessTokenMock.mockReturnValue('boundary-access-jwt');

    const result = await useCase.execute({
      rawRefreshToken: 'almost-expired',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
    });

    expect(result).toEqual({
      accessToken: 'boundary-access-jwt',
      rawRefreshToken: 'boundary-new-raw',
    });
  });

  it('IDN-SES-01: detecta race condition (TOCTOU) quando revokeIfActive retorna false, revoga família fora da tx e lança RefreshTokenReusedError', async () => {
    const callOrder: string[] = [];
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:concurrent-token',
        familyId: 'fam-race',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-13T20:00:00.000Z'),
        revokedAt: null,
      },
      'sess-race',
    );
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

    transactionExecuteMock.mockImplementation(
      async (cb: () => Promise<unknown>) => {
        callOrder.push('tx:start');
        const output = await cb();
        callOrder.push('tx:end');
        return output;
      },
    );
    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(user);
    revokeIfActiveMock.mockResolvedValue(false);
    revokeFamilyMock.mockImplementation(() => {
      callOrder.push('revokeFamily');
      return Promise.resolve();
    });

    await expect(
      useCase.execute({
        rawRefreshToken: 'concurrent-token',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenReusedError);

    expect(callOrder).toEqual(['tx:start', 'tx:end', 'revokeFamily']);
    expect(createSessionMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
    expect(revokeFamilyMock).toHaveBeenCalledWith({ familyId: 'fam-race' });
  });

  it('lança InvalidRefreshTokenError quando sessão não existe', async () => {
    findSessionByHashMock.mockResolvedValue(null);

    await expect(
      useCase.execute({
        rawRefreshToken: 'unknown',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(revokeFamilyMock).not.toHaveBeenCalled();
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it('IDN-SES-01: revoga toda a família e lança RefreshTokenReusedError quando token já foi revogado (mesmo se também expirado)', async () => {
    const revokedAndExpiredSession = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:reused',
        familyId: 'fam-compromised',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        revokedAt: new Date('2026-12-06T21:00:00.000Z'),
      },
      'sess-revoked',
    );
    findSessionByHashMock.mockResolvedValue(revokedAndExpiredSession);

    await expect(
      useCase.execute({
        rawRefreshToken: 'reused',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenReusedError);

    expect(revokeFamilyMock).toHaveBeenCalledWith({
      familyId: 'fam-compromised',
    });
    expect(findUserByIdMock).not.toHaveBeenCalled();
  });

  it('lança RefreshTokenExpiredError no milissegundo exato de expiração ou após expirar sem revogar família', async () => {
    const expiredAtExactMs = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'hash:expired',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt: fixedNow,
      revokedAt: null,
    });
    findSessionByHashMock.mockResolvedValueOnce(expiredAtExactMs);

    await expect(
      useCase.execute({
        rawRefreshToken: 'expired',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenExpiredError);

    const expiredInPast = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'hash:expired-past',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt: new Date(fixedNow.getTime() - 1),
      revokedAt: null,
    });
    findSessionByHashMock.mockResolvedValueOnce(expiredInPast);

    await expect(
      useCase.execute({
        rawRefreshToken: 'expired-past',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenExpiredError);

    expect(findUserByIdMock).not.toHaveBeenCalled();
    expect(revokeFamilyMock).not.toHaveBeenCalled();
  });

  it.each([UserStatus.SUSPENDED, UserStatus.DELETED])(
    'IDN-DEL-01: revoga todas as sessões ativas do usuário fora da transação e lança InactiveUserError quando status é %s',
    async (status) => {
      const session = new RefreshTokenSession({
        userId: 'user-1',
        tokenHash: 'hash:valid',
        familyId: 'fam-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-13T20:00:00.000Z'),
        revokedAt: null,
      });
      const inactiveUser = new User(
        {
          name: 'Castolo',
          email: 'castolo@thelegacy.gg',
          username: 'castolo',
          status,
        },
        'user-1',
      );
      findSessionByHashMock.mockResolvedValue(session);
      findUserByIdMock.mockResolvedValue(inactiveUser);

      await expect(
        useCase.execute({
          rawRefreshToken: 'valid',
          device: 'Chrome',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow(InactiveUserError);

      expect(revokeAllByUserMock).toHaveBeenCalledWith({ userId: 'user-1' });
      expect(revokeIfActiveMock).not.toHaveBeenCalled();
      expect(createSessionMock).not.toHaveBeenCalled();
    },
  );

  it('IDN-DEL-01: revoga todas as sessões do userId e lança InactiveUserError quando o usuário não existe mais', async () => {
    const session = new RefreshTokenSession({
      userId: 'deleted-user-id',
      tokenHash: 'hash:orphan',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt: new Date('2026-12-13T20:00:00.000Z'),
      revokedAt: null,
    });
    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(null);

    await expect(
      useCase.execute({
        rawRefreshToken: 'orphan',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(InactiveUserError);

    expect(revokeAllByUserMock).toHaveBeenCalledWith({
      userId: 'deleted-user-id',
    });
    expect(revokeIfActiveMock).not.toHaveBeenCalled();
    expect(createSessionMock).not.toHaveBeenCalled();
  });

  it('emite accessToken apenas após commit da transação e não emite JWT se createSession falhar', async () => {
    const callOrder: string[] = [];
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:tx-order',
        familyId: 'fam-order',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-13T20:00:00.000Z'),
        revokedAt: null,
      },
      'sess-order',
    );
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

    transactionExecuteMock.mockImplementation(
      async (cb: () => Promise<unknown>) => {
        callOrder.push('tx:start');
        const output = await cb();
        callOrder.push('tx:commit');
        return output;
      },
    );
    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(user);
    createSessionMock.mockImplementationOnce(() => {
      callOrder.push('createSession');
      return Promise.resolve({
        rawToken: 'ordered-raw',
        sessionId: 'sess-ordered-new',
        expiresAt: new Date('2026-12-13T22:00:00.000Z'),
      });
    });
    createAccessTokenMock.mockImplementationOnce(() => {
      callOrder.push('createAccessToken');
      return 'ordered-jwt';
    });

    await useCase.execute({
      rawRefreshToken: 'tx-order',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
    });

    expect(callOrder).toEqual([
      'tx:start',
      'createSession',
      'tx:commit',
      'createAccessToken',
    ]);

    createAccessTokenMock.mockClear();
    createSessionMock.mockRejectedValueOnce(new Error('session insert failed'));

    await expect(
      useCase.execute({
        rawRefreshToken: 'tx-order',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow('session insert failed');

    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });
});
