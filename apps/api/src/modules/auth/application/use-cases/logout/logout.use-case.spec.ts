import { FindRefreshTokenSessionByTokenHashUseCase } from 'src/modules/refresh-token-session/application/use-cases/find-refresh-token-session-by-token-hash/find-refresh-token-session-by-token-hash.use-case';
import { RevokeRefreshTokenSessionIfActiveUseCase } from 'src/modules/refresh-token-session/application/use-cases/revoke-refresh-token-session-if-active/revoke-refresh-token-session-if-active.use-case';
import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { LogoutUseCase } from './logout.use-case';

describe('LogoutUseCase', () => {
  const hashMock = jest.fn<string, [string]>((raw) => `sha256:${raw}`);
  const tokenHashProvider: TokenHashProvider = {
    hash: hashMock,
  };

  const findSessionExecuteMock = jest.fn();
  const findSessionByTokenHash = {
    execute: findSessionExecuteMock,
  } as unknown as FindRefreshTokenSessionByTokenHashUseCase;

  const revokeIfActiveExecuteMock = jest.fn();
  const revokeRefreshTokenSessionIfActive = {
    execute: revokeIfActiveExecuteMock,
  } as unknown as RevokeRefreshTokenSessionIfActiveUseCase;

  const useCase = new LogoutUseCase(
    tokenHashProvider,
    findSessionByTokenHash,
    revokeRefreshTokenSessionIfActive,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('IDN-SES-01: calcula hash do rawRefreshToken, localiza sessão e revoga condicionalmente via revokeIfActive', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:raw-refresh-token',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      },
      'sess-logout-1',
    );
    findSessionExecuteMock.mockResolvedValue(session);
    revokeIfActiveExecuteMock.mockResolvedValue(true);

    await useCase.execute({ rawRefreshToken: 'raw-refresh-token' });

    expect(hashMock).toHaveBeenCalledWith('raw-refresh-token');
    expect(findSessionExecuteMock).toHaveBeenCalledWith({
      tokenHash: 'sha256:raw-refresh-token',
    });
    expect(revokeIfActiveExecuteMock).toHaveBeenCalledWith({
      id: 'sess-logout-1',
    });
  });

  it('encerra silenciosamente (idempotente) quando nenhuma sessão corresponde ao token', async () => {
    findSessionExecuteMock.mockResolvedValue(null);

    await expect(
      useCase.execute({ rawRefreshToken: 'unknown-token' }),
    ).resolves.toBeUndefined();

    expect(hashMock).toHaveBeenCalledWith('unknown-token');
    expect(revokeIfActiveExecuteMock).not.toHaveBeenCalled();
  });

  it('propaga erro quando a revogação da sessão falha inesperadamente', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:raw-token',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      },
      'sess-logout-2',
    );
    findSessionExecuteMock.mockResolvedValue(session);
    revokeIfActiveExecuteMock.mockRejectedValue(new Error('db timeout'));

    await expect(
      useCase.execute({ rawRefreshToken: 'raw-token' }),
    ).rejects.toThrow('db timeout');
  });
});
