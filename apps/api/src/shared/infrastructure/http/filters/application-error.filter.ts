import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { OPT_MAX_UPLOAD_BYTES } from '@repo/contracts';
import type { Request, Response } from 'express';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';
import {
  CORRELATION_ID_HEADER,
  readRequestCorrelationId,
} from 'src/shared/infrastructure/observability/correlation-id';

const ERROR_KIND_TO_HTTP_STATUS: Readonly<Record<ErrorKind, HttpStatus>> = {
  BAD_INPUT: HttpStatus.BAD_REQUEST,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  PAYLOAD_TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE,
  DOMAIN_RULE: HttpStatus.UNPROCESSABLE_ENTITY,
};

const HTTP_STATUS_DEFAULT_META: Readonly<
  Record<number, { error: string; code: string; message: string }>
> = {
  [HttpStatus.BAD_REQUEST]: {
    error: 'Bad Request',
    code: 'BAD_REQUEST',
    message: 'Requisição inválida.',
  },
  [HttpStatus.UNAUTHORIZED]: {
    error: 'Unauthorized',
    code: 'UNAUTHENTICATED',
    message: 'Autenticação necessária.',
  },
  [HttpStatus.FORBIDDEN]: {
    error: 'Forbidden',
    code: 'FORBIDDEN',
    message: 'Você não tem permissão para executar esta ação.',
  },
  [HttpStatus.NOT_FOUND]: {
    error: 'Not Found',
    code: 'ROUTE_NOT_FOUND',
    message: 'Recurso não encontrado.',
  },
  [HttpStatus.METHOD_NOT_ALLOWED]: {
    error: 'Method Not Allowed',
    code: 'METHOD_NOT_ALLOWED',
    message: 'Método HTTP não permitido.',
  },
  [HttpStatus.CONFLICT]: {
    error: 'Conflict',
    code: 'CONFLICT',
    message: 'Conflito ao processar a operação.',
  },
  [HttpStatus.PAYLOAD_TOO_LARGE]: {
    error: 'Payload Too Large',
    code: 'PAYLOAD_TOO_LARGE',
    message: 'O tamanho da requisição excede o limite permitido.',
  },
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: {
    error: 'Unsupported Media Type',
    code: 'UNSUPPORTED_MEDIA_TYPE',
    message: 'Tipo de conteúdo não suportado.',
  },
  [HttpStatus.UNPROCESSABLE_ENTITY]: {
    error: 'Unprocessable Entity',
    code: 'UNPROCESSABLE_ENTITY',
    message: 'Não foi possível processar os dados informados.',
  },
  [HttpStatus.TOO_MANY_REQUESTS]: {
    error: 'Too Many Requests',
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Muitas tentativas. Aguarde um momento e tente novamente.',
  },
  [HttpStatus.INTERNAL_SERVER_ERROR]: {
    error: 'Internal Server Error',
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Ocorreu um erro interno inesperado.',
  },
};

interface BodyParserLikeError {
  type?: unknown;
  status?: unknown;
  statusCode?: unknown;
}

function isBodyParserTooLargeError(exception: unknown): boolean {
  if (
    exception instanceof HttpException ||
    typeof exception !== 'object' ||
    exception === null
  ) {
    return false;
  }
  const candidate = exception as BodyParserLikeError;
  return (
    candidate.type === 'entity.too.large' ||
    candidate.status === HttpStatus.PAYLOAD_TOO_LARGE ||
    candidate.statusCode === HttpStatus.PAYLOAD_TOO_LARGE
  );
}

function isBodyParserSyntaxError(exception: unknown): boolean {
  if (typeof exception !== 'object' || exception === null) {
    return false;
  }
  const candidate = exception as BodyParserLikeError;
  if (candidate.type === 'entity.parse.failed') {
    return true;
  }
  return (
    exception instanceof SyntaxError &&
    (candidate.status === HttpStatus.BAD_REQUEST ||
      candidate.statusCode === HttpStatus.BAD_REQUEST)
  );
}

function isStructuredErrorResponse(
  body: unknown,
): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

function isMalformedJsonMessage(message: unknown): boolean {
  if (typeof message !== 'string') {
    return false;
  }
  return /json|unexpected token|unexpected end|unterminated string/i.test(
    message,
  );
}

const OPT_MAX_UPLOAD_MB = Math.round(OPT_MAX_UPLOAD_BYTES / (1024 * 1024));

// Regra: contratos-de-api (A03-08) — restringe OPT_FILE_TOO_LARGE estritamente ao upload de Option File
function isOptMulterFileTooLarge(
  rawResponse: Record<string, unknown>,
  request?: Request,
): boolean {
  const url = request?.url ?? '';
  if (!/\/option-file\/parse(?:\?|$|\/)/i.test(url)) {
    return false;
  }
  const message =
    typeof rawResponse.message === 'string' ? rawResponse.message : '';
  return /file too large/i.test(message) || message.length === 0;
}

@Injectable()
@Catch()
export class ApplicationErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApplicationErrorFilter.name);

  constructor(
    @Optional()
    private readonly correlationIdProvider?: CorrelationIdProvider,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request | undefined>();

    const correlationId = this.resolveCorrelationId(request);
    if (
      correlationId &&
      typeof response.setHeader === 'function' &&
      !response.headersSent
    ) {
      response.setHeader(CORRELATION_ID_HEADER, correlationId);
    }

    if (exception instanceof ApplicationError) {
      const status =
        ERROR_KIND_TO_HTTP_STATUS[exception.kind] ?? HttpStatus.BAD_REQUEST;

      const payload: Record<string, unknown> = {
        statusCode: status,
        error: exception.name,
        code: exception.code,
        message: exception.message,
      };

      if (correlationId) {
        payload.correlationId = correlationId;
      }

      if (exception.details !== undefined) {
        payload.details = exception.details;
      }

      response.status(status).json(payload);
      return;
    }

    if (exception instanceof ThrottlerException) {
      const meta = HTTP_STATUS_DEFAULT_META[HttpStatus.TOO_MANY_REQUESTS];
      this.logger.warn({
        msg: 'HTTP rate limit atingido',
        correlationId,
        method: request?.method,
        path: request?.url,
      });

      response.status(HttpStatus.TOO_MANY_REQUESTS).json({
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: meta.error,
        code: meta.code,
        message: meta.message,
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }

    if (isBodyParserTooLargeError(exception)) {
      const meta = HTTP_STATUS_DEFAULT_META[HttpStatus.PAYLOAD_TOO_LARGE];
      response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        error: meta.error,
        code: meta.code,
        message: meta.message,
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }

    if (isBodyParserSyntaxError(exception)) {
      response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        code: 'INVALID_JSON_BODY',
        message: 'O corpo JSON enviado está malformado.',
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const fallbackMeta =
        HTTP_STATUS_DEFAULT_META[status] ??
        HTTP_STATUS_DEFAULT_META[HttpStatus.INTERNAL_SERVER_ERROR];

      if (status >= 500) {
        this.logUnexpectedError(exception, request, correlationId);
        response.status(status).json({
          statusCode: status,
          error: fallbackMeta.error,
          code: fallbackMeta.code,
          message: fallbackMeta.message,
          ...(correlationId ? { correlationId } : {}),
        });
        return;
      }

      const rawResponse = exception.getResponse();
      if (isStructuredErrorResponse(rawResponse)) {
        const hasExplicitCode =
          typeof rawResponse.code === 'string' &&
          rawResponse.code.trim().length > 0;
        const isMalformedJsonBadRequest =
          !hasExplicitCode &&
          status === Number(HttpStatus.BAD_REQUEST) &&
          isMalformedJsonMessage(rawResponse.message);
        const isOptMulterTooLarge =
          !hasExplicitCode &&
          status === Number(HttpStatus.PAYLOAD_TOO_LARGE) &&
          isOptMulterFileTooLarge(rawResponse, request);

        const rawCode = hasExplicitCode
          ? (rawResponse.code as string)
          : isOptMulterTooLarge
            ? 'OPT_FILE_TOO_LARGE'
            : isMalformedJsonBadRequest
              ? 'INVALID_JSON_BODY'
              : fallbackMeta.code;
        const rawError =
          typeof rawResponse.error === 'string' &&
          rawResponse.error.trim().length > 0
            ? rawResponse.error
            : fallbackMeta.error;
        const rawMessage = isOptMulterTooLarge
          ? `O arquivo excede o tamanho máximo permitido de ${OPT_MAX_UPLOAD_MB} MB.`
          : isMalformedJsonBadRequest
            ? 'O corpo JSON enviado está malformado.'
            : rawCode === 'VALIDATION_ERROR' &&
                typeof rawResponse.message === 'string'
              ? rawResponse.message
              : status === Number(HttpStatus.NOT_FOUND) ||
                  status === Number(HttpStatus.PAYLOAD_TOO_LARGE)
                ? fallbackMeta.message
                : typeof rawResponse.message === 'string' &&
                    rawResponse.message.trim().length > 0
                  ? rawResponse.message
                  : fallbackMeta.message;

        const payload: Record<string, unknown> = {
          statusCode: status,
          error: rawError,
          code: rawCode,
          message: rawMessage,
        };

        if (correlationId) {
          payload.correlationId = correlationId;
        }

        if (rawResponse.details !== undefined) {
          payload.details = rawResponse.details;
        }

        response.status(status).json(payload);
        return;
      }

      response.status(status).json({
        statusCode: status,
        error: fallbackMeta.error,
        code: fallbackMeta.code,
        message: fallbackMeta.message,
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }

    this.logUnexpectedError(exception, request, correlationId);

    const internalMeta =
      HTTP_STATUS_DEFAULT_META[HttpStatus.INTERNAL_SERVER_ERROR];
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: internalMeta.error,
      code: internalMeta.code,
      message: internalMeta.message,
      ...(correlationId ? { correlationId } : {}),
    });
  }

  private resolveCorrelationId(request?: Request): string | null {
    const fromProvider = this.correlationIdProvider?.getCorrelationId() ?? null;
    if (fromProvider) {
      return fromProvider;
    }

    if (request) {
      return readRequestCorrelationId(request);
    }

    return null;
  }

  private logUnexpectedError(
    exception: unknown,
    request: Request | undefined,
    correlationId: string | null,
  ): void {
    const authReq = request as
      | (Request & {
          user?: { id?: string };
          federationAccess?: { federationId?: string };
        })
      | undefined;

    this.logger.error({
      msg: 'Erro interno não tratado na borda HTTP',
      correlationId,
      method: request?.method,
      path: request?.url,
      userId: authReq?.user?.id,
      federationId: authReq?.federationAccess?.federationId,
      err:
        exception instanceof Error
          ? {
              name: exception.name,
              message: exception.message,
              stack: exception.stack,
            }
          : String(exception),
    });
  }
}
