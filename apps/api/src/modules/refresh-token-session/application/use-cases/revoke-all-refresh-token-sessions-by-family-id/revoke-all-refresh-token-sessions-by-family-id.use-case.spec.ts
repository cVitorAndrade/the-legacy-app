import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { RevokeAllRefreshTokenSessionsByFamilyIdUseCase } from './revoke-all-refresh-token-sessions-by-family-id.use-case';

describe('RevokeAllRefreshTokenSessionsByFamilyIdUseCase', () => {
  const fixedNow = new Date('2026-12-06T23:30:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const revokeAllByFamilyIdMock = jest.fn<Promise<void>, [string, Date]>();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: revokeAllByFamilyIdMock,
    revokeAllByUserId: jest.fn(),
  };

  const useCase = new RevokeAllRefreshTokenSessionsByFamilyIdUseCase(
    repository,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('IDN-SES-01: revoga todas as sessões ativas da família passando revokedAt do Clock', async () => {
    revokeAllByFamilyIdMock.mockResolvedValue(undefined);

    await useCase.execute({ familyId: 'family-compromised' });

    expect(revokeAllByFamilyIdMock).toHaveBeenCalledTimes(1);
    expect(revokeAllByFamilyIdMock).toHaveBeenCalledWith(
      'family-compromised',
      fixedNow,
    );
  });
});
