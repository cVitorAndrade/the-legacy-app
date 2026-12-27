import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { FindRefreshTokenSessionByTokenHashUseCase } from './find-refresh-token-session-by-token-hash.use-case';

describe('FindRefreshTokenSessionByTokenHashUseCase', () => {
  const findByTokenHashMock = jest.fn<
    Promise<RefreshTokenSession | null>,
    [string]
  >();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: findByTokenHashMock,
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: jest.fn(),
  };

  const useCase = new FindRefreshTokenSessionByTokenHashUseCase(repository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna a sessão correspondente quando encontrada pelo tokenHash', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:token',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      },
      'sess-1',
    );
    findByTokenHashMock.mockResolvedValue(session);

    const result = await useCase.execute({ tokenHash: 'sha256:token' });

    expect(findByTokenHashMock).toHaveBeenCalledWith('sha256:token');
    expect(result).toBe(session);
  });

  it('retorna null quando nenhuma sessão corresponde ao tokenHash', async () => {
    findByTokenHashMock.mockResolvedValue(null);

    const result = await useCase.execute({ tokenHash: 'sha256:missing' });

    expect(findByTokenHashMock).toHaveBeenCalledWith('sha256:missing');
    expect(result).toBeNull();
  });
});
