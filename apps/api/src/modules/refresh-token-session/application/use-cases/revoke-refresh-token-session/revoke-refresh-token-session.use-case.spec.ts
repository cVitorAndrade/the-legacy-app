import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { RefreshTokenSessionNotFoundError } from 'src/modules/refresh-token-session/application/errors/refresh-token-session-not-found.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { RevokeRefreshTokenSessionUseCase } from './revoke-refresh-token-session.use-case';

describe('RevokeRefreshTokenSessionUseCase', () => {
  const fixedNow = new Date('2026-12-06T23:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const findByIdMock = jest.fn<Promise<RefreshTokenSession | null>, [string]>();
  const saveMock = jest.fn<Promise<void>, [RefreshTokenSession]>();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: findByIdMock,
    save: saveMock,
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: jest.fn(),
  };

  const useCase = new RevokeRefreshTokenSessionUseCase(repository, clock);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('revoga sessão encontrada com o instante do Clock e persiste via save()', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:active',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
        revokedAt: null,
      },
      'sess-1',
    );
    findByIdMock.mockResolvedValue(session);
    saveMock.mockResolvedValue(undefined);

    await useCase.execute({ id: 'sess-1' });

    expect(findByIdMock).toHaveBeenCalledWith('sess-1');
    expect(session.revokedAt).toBe(fixedNow);
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(session);
  });

  it('lança RefreshTokenSessionNotFoundError (NOT_FOUND) sem salvar quando sessão não existe', async () => {
    findByIdMock.mockResolvedValue(null);

    const caught: unknown = await useCase
      .execute({ id: 'sess-missing' })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(RefreshTokenSessionNotFoundError);
    expect(caught).toMatchObject({
      code: 'REFRESH_TOKEN_SESSION_NOT_FOUND',
      kind: 'NOT_FOUND',
    });

    expect(saveMock).not.toHaveBeenCalled();
  });
});
