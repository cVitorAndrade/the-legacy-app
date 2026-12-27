import { ConfigService } from '@nestjs/config';
import { EnvConfig } from '../protocols/env-config.protocol';
import { Injectable } from '@nestjs/common';
import { CookieSameSite, EnvVariables, NodeEnv } from '../schema/env.schema';

@Injectable()
export class NestEnvConfigAdapter implements EnvConfig {
  constructor(
    private readonly configService: ConfigService<EnvVariables, true>,
  ) {}

  getAppPort(): number {
    return this.configService.get('API_PORT', { infer: true });
  }

  getNodeEnv(): NodeEnv {
    return this.configService.get('NODE_ENV', { infer: true });
  }

  getDatabaseUrl(): string {
    return this.configService.get('DATABASE_URL', { infer: true });
  }

  getAccessTokenSecret(): string {
    return this.configService.get('ACCESS_TOKEN_SECRET', { infer: true });
  }

  getAccessTokenExpiresInMs(): number {
    return this.configService.get('ACCESS_TOKEN_EXPIRES_IN_MS', {
      infer: true,
    });
  }

  getRefreshTokenExpiresInMs(): number {
    return this.configService.get('REFRESH_TOKEN_EXPIRES_IN_MS', {
      infer: true,
    });
  }

  getWebUrl(): string {
    return this.configService.get('WEB_URL', { infer: true });
  }

  getOptStorageDir(): string {
    return this.configService.get('OPT_STORAGE_DIR', { infer: true });
  }

  getRedisUrl(): string | null {
    const raw = this.configService.get('REDIS_URL', { infer: true });
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return trimmed.length > 0 ? trimmed : null;
  }

  getCookieSameSite(): CookieSameSite {
    return this.configService.get('COOKIE_SAME_SITE', { infer: true });
  }

  getCookieDomain(): string | undefined {
    const raw = this.configService.get('COOKIE_DOMAIN', { infer: true });
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return trimmed.length > 0 ? trimmed : undefined;
  }

  getCorsOrigins(): string[] {
    const normalizeOrigin = (value: string): string => {
      try {
        return new URL(value).origin;
      } catch {
        return value.replace(/\/+$/, '');
      }
    };

    const raw = this.configService.get('CORS_ORIGINS', { infer: true });
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed.length === 0) {
      return [normalizeOrigin(this.getWebUrl())];
    }

    return trimmed
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0)
      .map(normalizeOrigin);
  }

  getTrustProxy(): number {
    const explicit = this.configService.get('TRUST_PROXY', { infer: true });
    if (typeof explicit === 'number') {
      return explicit;
    }

    return this.getNodeEnv() === 'production' ? 1 : 0;
  }
}
