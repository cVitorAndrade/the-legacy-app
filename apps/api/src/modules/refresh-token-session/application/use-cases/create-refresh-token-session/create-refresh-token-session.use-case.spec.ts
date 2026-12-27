import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { RefreshTokenSessionRepository } from 'src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository';
import { RandomStringGeneratorProvider } from 'src/shared/application/cryptography/protocols/random-string-generator.protocol';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { CreateRefreshTokenSessionUseCase } from './create-refresh-token-session.use-case';

describe('CreateRefreshTokenSessionUseCase', () => {
  const SEVEN_DAYS_MS = 604_800_000;
  const fixedNow = new Date('2026-12-06T22:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const uuidMock = jest.fn<string, []>();
  const random: Random = {
    next: jest.fn(),
    nextInt: jest.fn(),
    uuid: uuidMock,
    createSeeded: jest.fn(),
  };

  const createMock = jest.fn<Promise<void>, [RefreshTokenSession]>();
  const repository: RefreshTokenSessionRepository = {
    create: createMock,
    findByTokenHash: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
    revokeIfActive: jest.fn(),
    revokeAllByFamilyId: jest.fn(),
    revokeAllByUserId: jest.fn(),
  };

  const hashMock = jest.fn<string, [string]>((raw) => `sha256:${raw}`);
  const tokenHashProvider: TokenHashProvider = {
    hash: hashMock,
  };

  const generateStringMock = jest.fn<string, [number?]>();
  const randomStringGenerator: RandomStringGeneratorProvider = {
    generateString: generateStringMock,
    generateUUID: jest.fn(),
  };

  const useCase = new CreateRefreshTokenSessionUseCase(
    SEVEN_DAYS_MS,
    repository,
    tokenHashProvider,
    randomStringGenerator,
    clock,
    random,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    uuidMock
      .mockReturnValueOnce('family-uuid-1')
      .mockReturnValueOnce('session-uuid-1');
  });

  it('gera rawToken, injeta Clock/Random (id e familyId determinísticos) e persiste apenas tokenHash', async () => {
    generateStringMock.mockReturnValue('opaque-raw-token-abc');
    createMock.mockResolvedValue(undefined);

    const result = await useCase.execute({
      userId: 'user-1',
      device: 'Chrome 130',
      ipAddress: '10.0.0.15',
    });

    const expectedExpiresAt = new Date(fixedNow.getTime() + SEVEN_DAYS_MS);

    expect(generateStringMock).toHaveBeenCalledTimes(1);
    expect(hashMock).toHaveBeenCalledWith('opaque-raw-token-abc');
    expect(createMock).toHaveBeenCalledTimes(1);

    const persisted = createMock.mock.calls[0][0];
    expect(persisted.id).toBe('session-uuid-1');
    expect(persisted.familyId).toBe('family-uuid-1');
    expect(persisted.userId).toBe('user-1');
    expect(persisted.device).toBe('Chrome 130');
    expect(persisted.ipAddress).toBe('10.0.0.15');
    expect(persisted.tokenHash).toBe('sha256:opaque-raw-token-abc');
    expect(persisted.tokenHash).not.toBe('opaque-raw-token-abc');
    expect(persisted.createdAt).toBe(fixedNow);
    expect(persisted.expiresAt).toEqual(expectedExpiresAt);
    expect(persisted.revokedAt).toBeNull();

    expect(result).toEqual({
      rawToken: 'opaque-raw-token-abc',
      sessionId: 'session-uuid-1',
      expiresAt: expectedExpiresAt,
    });
    expect('tokenHash' in result).toBe(false);
  });

  it('preserva o familyId informado ao criar sessão rotacionada na mesma família', async () => {
    uuidMock.mockReset();
    uuidMock.mockReturnValueOnce('session-uuid-rotated');
    generateStringMock.mockReturnValue('rotated-raw-token');
    createMock.mockResolvedValue(undefined);

    await useCase.execute({
      userId: 'user-1',
      device: 'Firefox',
      ipAddress: '127.0.0.1',
      familyId: 'existing-family-id',
    });

    const persisted = createMock.mock.calls[0][0];
    expect(persisted.id).toBe('session-uuid-rotated');
    expect(persisted.familyId).toBe('existing-family-id');
  });

  it('propaga erro quando a persistência no repositório falha', async () => {
    generateStringMock.mockReturnValue('opaque-raw-token');
    createMock.mockRejectedValue(new Error('db write failure'));

    await expect(
      useCase.execute({
        userId: 'user-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
      }),
    ).rejects.toThrow('db write failure');
  });
});
