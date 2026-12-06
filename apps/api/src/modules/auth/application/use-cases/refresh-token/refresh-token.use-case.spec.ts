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

  const createAccessTokenMock = jest.fn();
  const authTokenProvider: AuthTokenProvider = {
    createAccessToken: createAccessTokenMock,
    verifyAccessToken: jest.fn(),
    createRefreshToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
  };

  const transactionExecuteMock = jest.fn(<T>(cb: () => Promise<T>) => cb());
  const transactionManager: TransactionManagerService = {
    execute: transactionExecuteMock,
  };

  const useCase = new RefreshTokenUseCase(
    tokenHashProvider,
    findSessionByHash,
    findUserById,
    createSession,
    revokeIfActive,
    revokeFamily,
    authTokenProvider,
    transactionManager,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    transactionExecuteMock.mockImplementation(<T>(cb: () => Promise<T>) =>
      cb(),
    );
    revokeIfActiveMock.mockResolvedValue(true);
  });

  it('rotaciona refresh token atomicamente dentro da transação e emite novo accessToken com role', async () => {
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
        password: 'hashed-password',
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

  it('detecta race condition (TOCTOU) quando revokeIfActive retorna false, revoga família fora da tx e lança RefreshTokenReusedError', async () => {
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
        password: 'hashed-password',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      },
      'user-1',
    );

    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(user);
    revokeIfActiveMock.mockResolvedValue(false);

    await expect(
      useCase.execute({
        rawRefreshToken: 'concurrent-token',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenReusedError);

    expect(createSessionMock).not.toHaveBeenCalled();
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
  });

  it('revoga toda a família e lança RefreshTokenReusedError quando token já foi revogado', async () => {
    const revokedSession = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'hash:reused',
        familyId: 'fam-compromised',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-13T20:00:00.000Z'),
        revokedAt: new Date('2026-12-06T21:00:00.000Z'),
      },
      'sess-revoked',
    );
    findSessionByHashMock.mockResolvedValue(revokedSession);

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
  });

  it('lança RefreshTokenExpiredError no milissegundo exato de expiração segundo o Clock', async () => {
    const expiredSession = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'hash:expired',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt: fixedNow,
      revokedAt: null,
    });
    findSessionByHashMock.mockResolvedValue(expiredSession);

    await expect(
      useCase.execute({
        rawRefreshToken: 'expired',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(RefreshTokenExpiredError);
  });

  it('lança InactiveUserError sem revogar sessão quando usuário está suspenso', async () => {
    const session = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'hash:valid',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt: new Date('2026-12-13T20:00:00.000Z'),
      revokedAt: null,
    });
    const suspendedUser = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'hashed-password',
        status: UserStatus.SUSPENDED,
      },
      'user-1',
    );
    findSessionByHashMock.mockResolvedValue(session);
    findUserByIdMock.mockResolvedValue(suspendedUser);

    await expect(
      useCase.execute({
        rawRefreshToken: 'valid',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow(InactiveUserError);

    expect(revokeIfActiveMock).not.toHaveBeenCalled();
  });
});
