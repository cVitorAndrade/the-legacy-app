import { PayloadTooLargeException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { IncomingMessage } from 'http';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { getOrCreateRequestCorrelationId } from 'src/shared/infrastructure/observability/correlation-id';
import { createGlobalValidationPipe } from './pipes/create-global-validation-pipe';

export const DEFAULT_JSON_BODY_LIMIT_BYTES = 256 * 1024;
export const DEFAULT_URLENCODED_BODY_LIMIT = '256kb';
export const DEPLOY_FEDERATION_JSON_BODY_LIMIT = '5mb';

export function isDeployFederationPath(url: string | undefined): boolean {
  if (!url) {
    return false;
  }

  const pathname = url.split('?')[0]?.replace(/\/+$/, '') ?? '';
  return pathname === '/federations/deploy';
}

export function configureHttpApp(
  app: NestExpressApplication,
  envConfig: EnvConfig,
): void {
  app.use(helmet());

  // Garante x-correlation-id antes dos parsers de corpo para que 400 (JSON malformado) e 413 também carreguem correlationId
  app.use((req: Request, res: Response, next: NextFunction) => {
    getOrCreateRequestCorrelationId(req, res);
    next();
  });

  // Rejeita rapidamente payloads JSON > 256kb fora de /federations/deploy antes de bufferizar o stream
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const contentLengthHeader = req.headers['content-length'];
    const contentLength =
      typeof contentLengthHeader === 'string'
        ? Number.parseInt(contentLengthHeader, 10)
        : Number.NaN;
    const contentType = String(req.headers['content-type'] ?? '').toLowerCase();

    if (
      contentType.includes('application/json') &&
      Number.isFinite(contentLength) &&
      contentLength > DEFAULT_JSON_BODY_LIMIT_BYTES &&
      !isDeployFederationPath(req.originalUrl || req.url)
    ) {
      next(new PayloadTooLargeException());
      return;
    }

    next();
  });

  // Reserva 5mb apenas para /federations/deploy (pode conter rosterSnapshot completo);
  // o callback verify garante o teto de 256kb mesmo sob Transfer-Encoding: chunked sem Content-Length.
  app.useBodyParser('json', {
    limit: DEPLOY_FEDERATION_JSON_BODY_LIMIT,
    verify: (req: IncomingMessage, _res, buf: Buffer) => {
      const requestUrl =
        (req as IncomingMessage & { originalUrl?: string }).originalUrl ??
        req.url;
      if (
        !isDeployFederationPath(requestUrl) &&
        buf.length > DEFAULT_JSON_BODY_LIMIT_BYTES
      ) {
        throw new PayloadTooLargeException();
      }
    },
  });
  app.useBodyParser('urlencoded', {
    extended: true,
    limit: DEFAULT_URLENCODED_BODY_LIMIT,
  });

  app.useGlobalPipes(createGlobalValidationPipe());
  app.use(cookieParser());

  app.set('trust proxy', envConfig.getTrustProxy());

  const corsOrigins = envConfig.getCorsOrigins();
  app.enableCors({
    origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
    credentials: true,
  });
}
