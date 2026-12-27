import type { Request, Response } from 'express';
import { InactiveUserError } from 'src/modules/auth/application/errors/inactive-user.error';
import { InvalidRefreshTokenError } from 'src/modules/auth/application/errors/invalid-refresh-token.error';
import { RefreshTokenReusedError } from 'src/modules/auth/application/errors/refresh-token-reused.error';
import { GetCurrentUserUseCase } from 'src/modules/auth/application/use-cases/get-current-user/get-current-user.use-case';
import { LocalLoginUseCase } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
import { LocalRegisterUseCase } from 'src/modules/auth/application/use-cases/local-register/local-register.use-case';
import { LogoutUseCase } from 'src/modules/auth/application/use-cases/logout/logout.use-case';
import { RefreshTokenUseCase } from 'src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import type {
  CookieSameSite,
  NodeEnv,
} from 'src/shared/infrastructure/env/schema/env.schema';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const getNodeEnvMock = jest.fn<NodeEnv, []>().mockReturnValue('development');
  const getCookieSameSiteMock = jest
    .fn<CookieSameSite, []>()
    .mockReturnValue('lax');
  const getCookieDomainMock = jest
    .fn<string | undefined, []>()
    .mockReturnValue(undefined);

  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: getNodeEnvMock,
    getDatabaseUrl: jest.fn(),
    getAccessTokenSecret: jest.fn(),
    getAccessTokenExpiresInMs: jest.fn(),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
    getCookieSameSite: getCookieSameSiteMock,
    getCookieDomain: getCookieDomainMock,
    getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
    getTrustProxy: jest.fn().mockReturnValue(0),
  };

  const localRegisterExecuteMock = jest.fn();
  const localRegister = {
    execute: localRegisterExecuteMock,
  } as unknown as LocalRegisterUseCase;

  const localLoginExecuteMock = jest.fn();
  const localLogin = {
    execute: localLoginExecuteMock,
  } as unknown as LocalLoginUseCase;

  const refreshTokenExecuteMock = jest.fn();
  const refreshToken = {
    execute: refreshTokenExecuteMock,
  } as unknown as RefreshTokenUseCase;

  const logoutExecuteMock = jest.fn();
  const logout = {
    execute: logoutExecuteMock,
  } as unknown as LogoutUseCase;

  const getCurrentUserExecuteMock = jest.fn();
  const getCurrentUser = {
    execute: getCurrentUserExecuteMock,
  } as unknown as GetCurrentUserUseCase;

  const controller = new AuthController(
    envConfig,
    localRegister,
    localLogin,
    refreshToken,
    logout,
    getCurrentUser,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    getNodeEnvMock.mockReturnValue('development');
    getCookieSameSiteMock.mockReturnValue('lax');
    getCookieDomainMock.mockReturnValue(undefined);
  });

  it('IDN-SES-02: POST /auth/register delega ao caso de uso, aplica sameSite=lax padrão e omite rawRefreshToken do corpo', async () => {
    localRegisterExecuteMock.mockResolvedValue({
      accessToken: 'register-access-jwt',
      rawRefreshToken: 'register-refresh-raw',
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
      },
    });
    const cookieMock = jest.fn();
    const response = { cookie: cookieMock } as unknown as Response;

    const body = await controller.register(
      {
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        password: 'password123',
      },
      '10.0.0.1',
      undefined,
      response,
    );

    expect(localRegisterExecuteMock).toHaveBeenCalledWith({
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      password: 'password123',
      device: 'unknown',
      ipAddress: '10.0.0.1',
    });
    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'register-refresh-raw',
      {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        maxAge: 604_800_000,
      },
    );
    expect(body).toEqual({
      accessToken: 'register-access-jwt',
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
      },
    });
    expect('rawRefreshToken' in body).toBe(false);
  });

  it('IDN-SES-02: POST /auth/login grava cookie com secure: true em produção, sameSite e domain configurados', async () => {
    getNodeEnvMock.mockReturnValue('production');
    getCookieSameSiteMock.mockReturnValue('lax');
    getCookieDomainMock.mockReturnValue('thelegacy.gg');
    localLoginExecuteMock.mockResolvedValue({
      accessToken: 'login-access-jwt',
      rawRefreshToken: 'login-refresh-raw',
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
      },
    });
    const cookieMock = jest.fn();
    const response = { cookie: cookieMock } as unknown as Response;

    const body = await controller.login(
      {
        email: 'castolo@thelegacy.gg',
        password: 'password123',
      },
      '172.16.0.5',
      'Chrome/130',
      response,
    );

    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'login-refresh-raw',
      {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        domain: 'thelegacy.gg',
        maxAge: 604_800_000,
      },
    );
    expect('rawRefreshToken' in body).toBe(false);
  });

  it('IDN-SES-02: força secure: true automaticamente quando COOKIE_SAME_SITE=none mesmo fora de produção', async () => {
    getNodeEnvMock.mockReturnValue('development');
    getCookieSameSiteMock.mockReturnValue('none');
    localLoginExecuteMock.mockResolvedValue({
      accessToken: 'login-access-jwt',
      rawRefreshToken: 'login-refresh-raw',
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
      },
    });
    const cookieMock = jest.fn();
    const response = { cookie: cookieMock } as unknown as Response;

    await controller.login(
      {
        email: 'castolo@thelegacy.gg',
        password: 'password123',
      },
      '127.0.0.1',
      'Chrome/130',
      response,
    );

    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'login-refresh-raw',
      {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: 604_800_000,
      },
    );
  });

  it('grava o NOVO refresh token rotacionado no cookie ao executar POST /auth/refresh', async () => {
    refreshTokenExecuteMock.mockResolvedValue({
      accessToken: 'new-access-token',
      rawRefreshToken: 'rotated-refresh-token-v2',
    });

    const cookieMock = jest.fn();
    const clearCookieMock = jest.fn();
    const response = {
      cookie: cookieMock,
      clearCookie: clearCookieMock,
    } as unknown as Response;

    const request = {
      cookies: { refresh_token: 'old-refresh-token-v1' },
    } as unknown as Request;

    const body = await controller.refresh(
      '127.0.0.1',
      undefined,
      response,
      request,
    );

    expect(body).toEqual({ accessToken: 'new-access-token' });
    expect(clearCookieMock).not.toHaveBeenCalled();
    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'rotated-refresh-token-v2',
      {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        maxAge: 604_800_000,
      },
    );
  });

  it('IDN-SES-01 / IDN-SES-02 (A01-01): limpa cookie refresh_token com flags idênticas em qualquer 401 terminal no refresh', async () => {
    getNodeEnvMock.mockReturnValue('production');
    getCookieDomainMock.mockReturnValue('thelegacy.gg');
    const clearCookieMock = jest.fn();
    const response = {
      cookie: jest.fn(),
      clearCookie: clearCookieMock,
    } as unknown as Response;

    refreshTokenExecuteMock.mockRejectedValueOnce(
      new RefreshTokenReusedError(),
    );
    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: { refresh_token: 'reused-token' },
      } as unknown as Request),
    ).rejects.toThrow(RefreshTokenReusedError);

    expect(clearCookieMock).toHaveBeenCalledWith('refresh_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      domain: 'thelegacy.gg',
    });

    // Erro transitório de infraestrutura (não-401) NÃO deve limpar o cookie
    clearCookieMock.mockClear();
    refreshTokenExecuteMock.mockRejectedValueOnce(new Error('db unavailable'));
    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: { refresh_token: 'valid-token' },
      } as unknown as Request),
    ).rejects.toThrow('db unavailable');
    expect(clearCookieMock).not.toHaveBeenCalled();
  });

  it('rejeita cookie refresh_token ausente, em branco ou malformado limpando o cookie com InvalidRefreshTokenError', async () => {
    const clearCookieMock = jest.fn();
    const response = {
      cookie: jest.fn(),
      clearCookie: clearCookieMock,
    } as unknown as Response;

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: undefined,
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: { refresh_token: '   ' },
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: { refresh_token: { malicious: true } },
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(clearCookieMock).toHaveBeenCalledTimes(3);
  });

  it('POST /auth/logout revoga token válido via LogoutUseCase e limpa cookie com flags configuradas', async () => {
    getNodeEnvMock.mockReturnValue('production');
    logoutExecuteMock.mockResolvedValue(undefined);
    const clearCookieMock = jest.fn();
    const response = {
      clearCookie: clearCookieMock,
    } as unknown as Response;

    await controller.logout(response, {
      cookies: { refresh_token: 'valid-refresh-token' },
    } as unknown as Request);

    expect(logoutExecuteMock).toHaveBeenCalledWith({
      rawRefreshToken: 'valid-refresh-token',
    });
    expect(clearCookieMock).toHaveBeenCalledWith('refresh_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });

  it('IDN-DEL-01 / IDN-AUT-02: GET /auth/me delega a GetCurrentUserUseCase e propaga InactiveUserError', async () => {
    getCurrentUserExecuteMock.mockResolvedValueOnce({
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo Atualizado',
        username: 'castolo',
        role: UserRole.ADMIN,
      },
    });

    const result = await controller.me({
      id: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo Antigo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'sess-1',
    });

    expect(getCurrentUserExecuteMock).toHaveBeenCalledWith({
      userId: 'user-1',
    });
    expect(result).toEqual({
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo Atualizado',
        username: 'castolo',
        role: UserRole.ADMIN,
      },
    });
    expect('sessionId' in result.user).toBe(false);

    getCurrentUserExecuteMock.mockRejectedValueOnce(new InactiveUserError());
    await expect(
      controller.me({
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
        sessionId: 'sess-1',
      }),
    ).rejects.toBeInstanceOf(InactiveUserError);
  });
});
