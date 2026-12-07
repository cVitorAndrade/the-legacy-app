import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { RevokeAllRefreshTokenSessionsByFamilyIdUseCase } from './revoke-all-refresh-token-sessions-by-family-id.use-case';

describe('RevokeAllRefreshTokenSessionsByFamilyIdUseCase', () => {
  const fixedNow = new Date('2026-12-06T23:30:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const revokeAllByFamilyIdMock = jest.fn<
    Promise<void>,
    [string, Partial<RefreshTokenSession>]
  >();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: revokeAllByFamilyIdMock,
  };

  const useCase = new RevokeAllRefreshTokenSessionsByFamilyIdUseCase(
    repository,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('revoga todas as sessões da família usando a política de revogação com timestamp do Clock', async () => {
    revokeAllByFamilyIdMock.mockResolvedValue(undefined);

    await useCase.execute({ familyId: 'family-compromised' });

    expect(revokeAllByFamilyIdMock).toHaveBeenCalledTimes(1);
    expect(revokeAllByFamilyIdMock).toHaveBeenCalledWith('family-compromised', {
      revokedAt: fixedNow,
    });
  });
});
