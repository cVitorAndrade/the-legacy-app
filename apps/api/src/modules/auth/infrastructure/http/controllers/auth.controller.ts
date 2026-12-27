import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { InvalidRefreshTokenError } from 'src/modules/auth/application/errors/invalid-refresh-token.error';
import { GetCurrentUserUseCase } from 'src/modules/auth/application/use-cases/get-current-user/get-current-user.use-case';
import { LocalLoginUseCase } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
import { LocalRegisterUseCase } from 'src/modules/auth/application/use-cases/local-register/local-register.use-case';
import { LogoutUseCase } from 'src/modules/auth/application/use-cases/logout/logout.use-case';
import { RefreshTokenUseCase } from 'src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import { Public } from 'src/shared/infrastructure/http/decorators/public.decorator';
import { LocalLoginRequestDto } from '../dtos/local-login-request.dto';
import { LocalRegisterRequestDto } from '../dtos/local-register-request.dto';

function extractRefreshTokenCookie(req: Request): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const candidate = cookies?.['refresh_token'];

  if (typeof candidate !== 'string' || candidate.trim().length === 0) {
    return null;
  }

  return candidate;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly envConfig: EnvConfig,
    private readonly localRegisterUseCase: LocalRegisterUseCase,
    private readonly localLoginUseCase: LocalLoginUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
  ) {}

  private buildRefreshTokenCookieOptions(
    includeMaxAge: boolean,
  ): CookieOptions {
    const domain = this.envConfig.getCookieDomain();
    const sameSite = this.envConfig.getCookieSameSite();
    // Regra: IDN-SES-02 — httpOnly, secure em produção (ou quando sameSite='none') e sameSite configurável (default 'lax', ADR 0007)
    const options: CookieOptions = {
      httpOnly: true,
      secure:
        this.envConfig.getNodeEnv() === 'production' || sameSite === 'none',
      sameSite,
      path: '/',
    };

    if (domain) {
      options.domain = domain;
    }

    if (includeMaxAge) {
      options.maxAge = this.envConfig.getRefreshTokenExpiresInMs();
    }

    return options;
  }

  private setRefreshTokenCookie(response: Response, rawRefreshToken: string) {
    response.cookie(
      'refresh_token',
      rawRefreshToken,
      this.buildRefreshTokenCookieOptions(true),
    );
  }

  private clearRefreshTokenCookie(response: Response) {
    response.clearCookie(
      'refresh_token',
      this.buildRefreshTokenCookieOptions(false),
    );
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() body: LocalRegisterRequestDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { rawRefreshToken, accessToken, user } =
      await this.localRegisterUseCase.execute({
        ...body,
        device: userAgent ?? 'unknown',
        ipAddress,
      });

    this.setRefreshTokenCookie(response, rawRefreshToken);

    return { accessToken, user };
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LocalLoginRequestDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { rawRefreshToken, accessToken, user } =
      await this.localLoginUseCase.execute({
        ...body,
        device: userAgent ?? 'unknown',
        ipAddress,
      });

    this.setRefreshTokenCookie(response, rawRefreshToken);

    return { accessToken, user };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Res({ passthrough: true }) response: Response,
    @Req() req: Request,
  ) {
    const rawRefreshToken = extractRefreshTokenCookie(req);

    if (!rawRefreshToken) {
      this.clearRefreshTokenCookie(response);
      throw new InvalidRefreshTokenError('Refresh token ausente ou inválido.');
    }

    try {
      const { accessToken, rawRefreshToken: newRawRefreshToken } =
        await this.refreshTokenUseCase.execute({
          device: userAgent ?? 'unknown',
          ipAddress,
          rawRefreshToken,
        });

      this.setRefreshTokenCookie(response, newRawRefreshToken);

      return { accessToken };
    } catch (error) {
      // Regra: IDN-SES-01 / IDN-SES-02 (A01-01) — limpa cookie em qualquer 401 terminal para evitar loop /app <-> /login
      if (
        error instanceof ApplicationError &&
        error.kind === 'UNAUTHENTICATED'
      ) {
        this.clearRefreshTokenCookie(response);
      }
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Res({ passthrough: true }) response: Response,
    @Req() req: Request,
  ) {
    const rawRefreshToken = extractRefreshTokenCookie(req);

    if (rawRefreshToken) {
      await this.logoutUseCase.execute({ rawRefreshToken });
    }

    this.clearRefreshTokenCookie(response);
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  async me(@CurrentUser() authenticatedUser: AuthenticatedUser) {
    return this.getCurrentUserUseCase.execute({
      userId: authenticatedUser.id,
    });
  }
}
