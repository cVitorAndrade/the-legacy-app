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
  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: jest.fn().mockReturnValue('test'),
    getDatabaseUrl: jest.fn(),
    getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
    getAccessTokenExpiresInMs: getAccessTokenExpiresInMsMock,
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
    getCookieSameSite: jest.fn().mockReturnValue('lax'),
    getCookieDomain: jest.fn().mockReturnValue(undefined),
    getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
    getTrustProxy: jest.fn().mockReturnValue(0),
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

  it('verifica access token com o segredo configurado', () => {
    verifyMock.mockReturnValue({ sub: 'user-1' });

    expect(service.verifyAccessToken('token-a')).toEqual({ sub: 'user-1' });
    expect(verifyMock).toHaveBeenCalledWith('token-a', 'access-secret');
  });
});
