import { TokenProvider } from 'src/shared/application/cryptography/protocols/token.protocol';
import { RandomStringGeneratorProvider } from 'src/shared/application/cryptography/protocols/random-string-generator.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { AuthTokenService } from './auth-token.service';

describe('AuthTokenService', () => {
  const signMock = jest.fn();
  const verifyMock = jest.fn();
  const tokenProvider: TokenProvider = {
    sign: signMock,
    verify: verifyMock,
  };

  const getAccessTokenExpiresInMsMock = jest.fn().mockReturnValue(900_000);
  const getRefreshTokenExpiresInMsMock = jest.fn().mockReturnValue(604_800_000);
  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: jest.fn(),
    getDatabaseUrl: jest.fn(),
    getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
    getRefreshTokenSecret: jest.fn().mockReturnValue('refresh-secret'),
    getAccessTokenExpiresInMs: getAccessTokenExpiresInMsMock,
    getRefreshTokenExpiresInMs: getRefreshTokenExpiresInMsMock,
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
  };

  const randomStrings: RandomStringGeneratorProvider = {
    generateString: jest.fn(),
    generateUUID: jest.fn().mockReturnValue('jti-fixed-uuid'),
  };

  const service = new AuthTokenService(tokenProvider, envConfig, randomStrings);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('converte expiresIn de milissegundos para segundos ao assinar access token', () => {
    signMock.mockReturnValue('signed-jwt');

    const token = service.createAccessToken({ sub: 'user-1', role: 'USER' });

    expect(token).toBe('signed-jwt');
    expect(signMock).toHaveBeenCalledWith(
      { sub: 'user-1', role: 'USER', jti: 'jti-fixed-uuid' },
      'access-secret',
      900,
    );
  });

  it('garante mínimo de 1 segundo quando expiresInMs for menor que 1000ms', () => {
    getAccessTokenExpiresInMsMock.mockReturnValueOnce(500);
    signMock.mockReturnValue('signed-jwt');

    service.createAccessToken({ sub: 'user-1' });

    expect(signMock).toHaveBeenCalledWith(
      { sub: 'user-1', jti: 'jti-fixed-uuid' },
      'access-secret',
      1,
    );
  });

  it('assina refresh token convertendo expiresInMs para segundos e respeitando mínimo de 1 segundo', () => {
    signMock.mockReturnValue('signed-refresh-jwt');

    const token = service.createRefreshToken({ sub: 'user-1' });

    expect(token).toBe('signed-refresh-jwt');
    expect(signMock).toHaveBeenCalledWith(
      { sub: 'user-1' },
      'refresh-secret',
      604_800,
    );

    getRefreshTokenExpiresInMsMock.mockReturnValueOnce(200);
    service.createRefreshToken({ sub: 'user-1' });
    expect(signMock).toHaveBeenLastCalledWith(
      { sub: 'user-1' },
      'refresh-secret',
      1,
    );
  });

  it('verifica access token e refresh token com os respectivos segredos', () => {
    verifyMock.mockReturnValue({ sub: 'user-1' });

    expect(service.verifyAccessToken('token-a')).toEqual({ sub: 'user-1' });
    expect(verifyMock).toHaveBeenCalledWith('token-a', 'access-secret');

    expect(service.verifyRefreshToken('token-r')).toEqual({ sub: 'user-1' });
    expect(verifyMock).toHaveBeenCalledWith('token-r', 'refresh-secret');
  });
});
