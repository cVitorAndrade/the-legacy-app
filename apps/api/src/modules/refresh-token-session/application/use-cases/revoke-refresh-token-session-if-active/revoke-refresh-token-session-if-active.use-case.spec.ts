import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { RevokeRefreshTokenSessionIfActiveUseCase } from './revoke-refresh-token-session-if-active.use-case';

describe('RevokeRefreshTokenSessionIfActiveUseCase', () => {
  const fixedNow = new Date('2026-12-06T23:15:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const revokeIfActiveMock = jest.fn<Promise<boolean>, [string, Date]>();
  const repository: RefreshTokenSessionRepository = {
    create: jest.fn(),
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: revokeIfActiveMock,
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: jest.fn(),
  };

  const useCase = new RevokeRefreshTokenSessionIfActiveUseCase(
    repository,
    clock,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna true quando a sessão ativa é revogada atomicamente com timestamp do Clock', async () => {
    revokeIfActiveMock.mockResolvedValue(true);

    const result = await useCase.execute({ id: 'sess-active' });

    expect(revokeIfActiveMock).toHaveBeenCalledWith('sess-active', fixedNow);
    expect(result).toBe(true);
  });

  it('retorna false quando a sessão já foi revogada ou não existe (proteção contra race condition)', async () => {
    revokeIfActiveMock.mockResolvedValue(false);

    const result = await useCase.execute({ id: 'sess-already-revoked' });

    expect(revokeIfActiveMock).toHaveBeenCalledWith(
      'sess-already-revoked',
      fixedNow,
    );
    expect(result).toBe(false);
  });
});
