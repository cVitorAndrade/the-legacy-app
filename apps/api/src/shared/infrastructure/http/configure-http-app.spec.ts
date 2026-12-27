import { PayloadTooLargeException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { IncomingMessage } from 'http';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import {
  configureHttpApp,
  DEFAULT_JSON_BODY_LIMIT_BYTES,
  DEPLOY_FEDERATION_JSON_BODY_LIMIT,
  isDeployFederationPath,
} from './configure-http-app';

describe('configureHttpApp', () => {
  it('identifica apenas /federations/deploy (com ou sem query/trailing slash) para limite de 5mb', () => {
    expect(isDeployFederationPath('/federations/deploy')).toBe(true);
    expect(isDeployFederationPath('/federations/deploy/')).toBe(true);
    expect(isDeployFederationPath('/federations/deploy?foo=1')).toBe(true);
    expect(isDeployFederationPath('/auth/login')).toBe(false);
    expect(isDeployFederationPath('/federations/deploy/extra')).toBe(false);
    expect(isDeployFederationPath(undefined)).toBe(false);
  });

  it('aplica helmet, useBodyParser com verify 256kb vs 5mb, ValidationPipe, cookieParser, trust proxy numérico e CORS', () => {
    const use = jest.fn();
    const useBodyParser = jest.fn<
      void,
      [
        string,
        {
          limit?: string;
          extended?: boolean;
          verify?: (req: IncomingMessage, res: unknown, buf: Buffer) => void;
        },
      ]
    >();
    const useGlobalPipes = jest.fn();
    const set = jest.fn();
    const enableCors = jest.fn();
    const app = {
      use,
      useBodyParser,
      useGlobalPipes,
      set,
      enableCors,
    } as unknown as NestExpressApplication;

    const envConfig: EnvConfig = {
      getAppPort: jest.fn().mockReturnValue(3001),
      getNodeEnv: jest.fn().mockReturnValue('production'),
      getDatabaseUrl: jest.fn(),
      getAccessTokenSecret: jest.fn(),
      getAccessTokenExpiresInMs: jest.fn(),
      getRefreshTokenExpiresInMs: jest.fn(),
      getWebUrl: jest.fn().mockReturnValue('https://thelegacy.duckdns.org'),
      getOptStorageDir: jest.fn(),
      getRedisUrl: jest.fn(),
      getCookieSameSite: jest.fn().mockReturnValue('lax'),
      getCookieDomain: jest.fn().mockReturnValue(undefined),
      getCorsOrigins: jest
        .fn()
        .mockReturnValue([
          'https://thelegacy.duckdns.org',
          'https://admin.thelegacy.duckdns.org',
        ]),
      getTrustProxy: jest.fn().mockReturnValue(1),
    };

    configureHttpApp(app, envConfig);

    // helmet + correlationId + pre-check content-length + cookieParser
    expect(use).toHaveBeenCalledTimes(4);
    expect(useBodyParser).toHaveBeenCalledWith(
      'json',
      expect.objectContaining({
        limit: DEPLOY_FEDERATION_JSON_BODY_LIMIT,
        verify: expect.any(Function) as unknown,
      }),
    );
    expect(useBodyParser).toHaveBeenCalledWith('urlencoded', {
      extended: true,
      limit: '256kb',
    });
    expect(useGlobalPipes).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith('trust proxy', 1);
    expect(enableCors).toHaveBeenCalledWith({
      origin: [
        'https://thelegacy.duckdns.org',
        'https://admin.thelegacy.duckdns.org',
      ],
      credentials: true,
    });

    // Verifica callback verify do parser JSON
    const firstCall = useBodyParser.mock.calls[0];
    const verify = firstCall?.[1]?.verify;
    expect(verify).toBeDefined();
    if (!verify) {
      throw new Error('Callback verify não encontrado');
    }
    const oversizedBuffer = Buffer.alloc(DEFAULT_JSON_BODY_LIMIT_BYTES + 1);

    expect(() =>
      verify({ url: '/auth/login' } as IncomingMessage, {}, oversizedBuffer),
    ).toThrow(PayloadTooLargeException);

    expect(() =>
      verify(
        { url: '/federations/deploy' } as IncomingMessage,
        {},
        oversizedBuffer,
      ),
    ).not.toThrow();
  });
});
