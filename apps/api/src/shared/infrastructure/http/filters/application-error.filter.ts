import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApplicationError,
  ErrorKind,
} from 'src/shared/domain/errors/application.error';

const ERROR_KIND_TO_HTTP_STATUS: Readonly<Record<ErrorKind, HttpStatus>> = {
  BAD_INPUT: HttpStatus.BAD_REQUEST,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  DOMAIN_RULE: HttpStatus.UNPROCESSABLE_ENTITY,
};

@Catch(ApplicationError)
export class ApplicationErrorFilter implements ExceptionFilter {
  catch(exception: ApplicationError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status =
      ERROR_KIND_TO_HTTP_STATUS[exception.kind] ?? HttpStatus.BAD_REQUEST;

    const payload: Record<string, unknown> = {
      statusCode: status,
      error: exception.name,
      code: exception.code,
      message: exception.message,
    };

    if (exception.details !== undefined) {
      payload.details = exception.details;
    }

    response.status(status).json(payload);
  }
}
