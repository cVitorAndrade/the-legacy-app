import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { RevokeAllRefreshTokenSessionsByUserIdUseCase } from './revoke-all-refresh-token-sessions-by-user-id.use-case';

describe('RevokeAllRefreshTokenSessionsByUserIdUseCase', () => {
  const fixedNow = new Date('2026-12-27T12:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const revokeAllByUserIdMock = jest.fn<Promise<void>, [string, Date]>();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: revokeAllByUserIdMock,
  };

  const useCase = new RevokeAllRefreshTokenSessionsByUserIdUseCase(
    repository,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('IDN-DEL-01: revoga todas as sessões ativas do usuário usando o instante do Clock', async () => {
    revokeAllByUserIdMock.mockResolvedValue(undefined);

    await useCase.execute({ userId: 'user-suspended' });

    expect(revokeAllByUserIdMock).toHaveBeenCalledTimes(1);
    expect(revokeAllByUserIdMock).toHaveBeenCalledWith(
      'user-suspended',
      fixedNow,
    );
  });
});
