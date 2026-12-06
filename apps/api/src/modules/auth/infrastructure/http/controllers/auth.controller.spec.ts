import type { Request, Response } from 'express';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { LocalRegisterUseCase } from 'src/modules/auth/application/use-cases/local-register/local-register.use-case';
import { LocalLoginUseCase } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
import { RefreshTokenUseCase } from 'src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case';
import { LogoutUseCase } from 'src/modules/auth/application/use-cases/logout/logout.use-case';
import { InvalidRefreshTokenError } from 'src/modules/auth/application/errors/invalid-refresh-token.error';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: jest.fn().mockReturnValue('development'),
    getDatabaseUrl: jest.fn(),
    getAccessTokenSecret: jest.fn(),
    getRefreshTokenSecret: jest.fn(),
    getAccessTokenExpiresInMs: jest.fn(),
    getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
    getWebUrl: jest.fn(),
  };

  const localRegister = {
    execute: jest.fn(),
  } as unknown as LocalRegisterUseCase;

  const localLogin = {
    execute: jest.fn(),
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
      'Jest-Agent',
      response,
      request,
    );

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

  it('rejeita cookie refresh_token ausente ou malformado (ex.: objeto do cookie-parser) com InvalidRefreshTokenError', async () => {
    const response = { cookie: jest.fn() } as unknown as Response;

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: {},
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);

    await expect(
      controller.refresh('127.0.0.1', undefined, response, {
        cookies: { refresh_token: { malicious: true } },
      } as unknown as Request),
    ).rejects.toThrow(InvalidRefreshTokenError);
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
