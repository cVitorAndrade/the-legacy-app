import type { Request, Response } from 'express';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { LocalRegisterUseCase } from 'src/modules/auth/application/use-cases/local-register/local-register.use-case';
import { LocalLoginUseCase } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
import { RefreshTokenUseCase } from 'src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case';
import { LogoutUseCase } from 'src/modules/auth/application/use-cases/logout/logout.use-case';
import { InvalidRefreshTokenError } from 'src/modules/auth/application/errors/invalid-refresh-token.error';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const getNodeEnvMock = jest.fn<string, []>().mockReturnValue('development');
  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: getNodeEnvMock,
    getDatabaseUrl: jest.fn(),
    getAccessTokenSecret: jest.fn(),
    getRefreshTokenSecret: jest.fn(),
    getAccessTokenExpiresInMs: jest.fn(),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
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

  const controller = new AuthController(
    envConfig,
    localRegister,
    localLogin,
    refreshToken,
    logout,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    getNodeEnvMock.mockReturnValue('development');
  });

  it('POST /auth/register delega ao caso de uso, aplica device fallback "unknown", grava cookie httpOnly e omite rawRefreshToken do corpo', async () => {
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
        sameSite: 'strict',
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

  it('POST /auth/login grava cookie com secure: true em produção e repassa user-agent e ip', async () => {
    getNodeEnvMock.mockReturnValue('production');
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

    expect(localLoginExecuteMock).toHaveBeenCalledWith({
      email: 'castolo@thelegacy.gg',
      password: 'password123',
      device: 'Chrome/130',
      ipAddress: '172.16.0.5',
    });
    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'login-refresh-raw',
      {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 604_800_000,
      },
    );
    expect(body).toEqual({
      accessToken: 'login-access-jwt',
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

  it('grava o NOVO refresh token rotacionado no cookie ao executar POST /auth/refresh', async () => {
    refreshTokenExecuteMock.mockResolvedValue({
      accessToken: 'new-access-token',
      rawRefreshToken: 'rotated-refresh-token-v2',
    });

    const cookieMock = jest.fn();
    const response = {
      cookie: cookieMock,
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

    expect(refreshTokenExecuteMock).toHaveBeenCalledWith({
      device: 'unknown',
      ipAddress: '127.0.0.1',
      rawRefreshToken: 'old-refresh-token-v1',
    });
    expect(body).toEqual({ accessToken: 'new-access-token' });
    expect(cookieMock).toHaveBeenCalledWith(
      'refresh_token',
      'rotated-refresh-token-v2',
      {
        httpOnly: true,
        secure: false,
        sameSite: 'strict',
        path: '/',
        maxAge: 604_800_000,
      },
    );
  });

  it('rejeita cookie refresh_token ausente, em branco, undefined ou malformado com InvalidRefreshTokenError', async () => {
    const response = { cookie: jest.fn() } as unknown as Response;

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: undefined,
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: {},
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
  });

  it('POST /auth/logout revoga token válido via LogoutUseCase e limpa cookie com secure: true em produção', async () => {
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
      sameSite: 'strict',
      path: '/',
    });
  });

  it('ignora cookie não-string no logout e limpa o cookie com flags de segurança', async () => {
    const clearCookieMock = jest.fn();
    const response = {
      clearCookie: clearCookieMock,
    } as unknown as Response;

    await controller.logout(response, {
      cookies: { refresh_token: { notAString: 1 } },
    } as unknown as Request);

    expect(logoutExecuteMock).not.toHaveBeenCalled();
    expect(clearCookieMock).toHaveBeenCalledWith('refresh_token', {
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/',
    });
  });

  it('retorna projeção segura do usuário autenticado em GET /auth/me', () => {
    const result = controller.me({
      id: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'sess-1',
    });

    expect(result).toEqual({
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo',
        username: 'castolo',
        role: 'USER',
      },
    });
    expect('sessionId' in result.user).toBe(false);
  });
});
