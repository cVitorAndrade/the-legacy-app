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
import { LocalRegisterRequestDto } from '../dtos/local-register-request.dto';
import { LocalRegisterUseCase } from 'src/modules/auth/application/use-cases/local-register/local-register.use-case';
import type { Response, Request } from 'express';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { LocalLoginRequestDto } from '../dtos/local-login-request.dto';
import { LocalLoginUseCase } from 'src/modules/auth/application/use-cases/local-login/local-login.use-case';
import { RefreshTokenUseCase } from 'src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case';
import { LogoutUseCase } from 'src/modules/auth/application/use-cases/logout/logout.use-case';
import { InvalidRefreshTokenError } from 'src/modules/auth/application/errors/invalid-refresh-token.error';
import { Public } from 'src/shared/infrastructure/http/decorators/public.decorator';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';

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
  ) {}

  private setRefreshTokenCookie(response: Response, rawRefreshToken: string) {
    response.cookie('refresh_token', rawRefreshToken, {
      httpOnly: true,
      secure: this.envConfig.getNodeEnv() === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: this.envConfig.getRefreshTokenExpiresInMs(),
    });
  }

  @Public()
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
      throw new InvalidRefreshTokenError('Refresh token ausente ou inválido.');
    }

    const { accessToken, rawRefreshToken: newRawRefreshToken } =
      await this.refreshTokenUseCase.execute({
        device: userAgent ?? 'unknown',
        ipAddress,
        rawRefreshToken,
      });

    this.setRefreshTokenCookie(response, newRawRefreshToken);

    return { accessToken };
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

    response.clearCookie('refresh_token', {
      httpOnly: true,
      secure: this.envConfig.getNodeEnv() === 'production',
      sameSite: 'strict',
      path: '/',
    });
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  me(@CurrentUser() user: AuthenticatedUser) {
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    };
  }
}
