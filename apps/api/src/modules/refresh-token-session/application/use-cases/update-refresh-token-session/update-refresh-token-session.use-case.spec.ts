import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { UpdateRefreshTokenSessionUseCase } from './update-refresh-token-session.use-case';

describe('UpdateRefreshTokenSessionUseCase', () => {
  const saveMock = jest.fn<Promise<void>, [RefreshTokenSession]>();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: saveMock,
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: jest.fn(),
  };

  const useCase = new UpdateRefreshTokenSessionUseCase(repository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste a sessão atualizada no repositório via save()', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:token',
        device: 'Updated Browser',
        ipAddress: '10.0.0.2',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      },
      'sess-1',
    );
    saveMock.mockResolvedValue(undefined);

    await useCase.execute({ refreshTokenSession: session });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(session);
  });
});
