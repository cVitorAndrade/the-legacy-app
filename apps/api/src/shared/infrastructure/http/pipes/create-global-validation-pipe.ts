import {
  BadRequestException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';
import type { ValidationErrorDetail } from '@repo/contracts';

export type { ValidationErrorDetail };

function toConstraintCode(constraintKey: string): string {
  const normalized = constraintKey
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();

  return normalized.length > 0 ? normalized : 'INVALID_VALUE';
}

export function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): ValidationErrorDetail[] {
  const issues: ValidationErrorDetail[] = [];

  for (const error of errors) {
    const property = error.property ?? '';
    const isArrayIndex = /^\d+$/.test(property);
    const currentPath = parentPath
      ? isArrayIndex
        ? `${parentPath}[${property}]`
        : property
          ? `${parentPath}.${property}`
          : parentPath
      : property;

    if (error.constraints) {
      for (const [constraintKey, message] of Object.entries(
        error.constraints,
      )) {
        issues.push({
          field: currentPath,
          code: toConstraintCode(constraintKey),
          message,
        });
      }
    }

    if (error.children && error.children.length > 0) {
      issues.push(...flattenValidationErrors(error.children, currentPath));
    }
  }

  return issues;
}

export function createGlobalValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => {
      const issues = flattenValidationErrors(errors);
      const firstIssue = issues[0];
      const formattedMessage = firstIssue
        ? firstIssue.field
          ? `Dados inválidos em ${firstIssue.field}: ${firstIssue.message}`
          : firstIssue.message
        : 'Erro de validação nos dados enviados.';

      return new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: 'VALIDATION_ERROR',
        message: formattedMessage,
        details: issues,
      });
    },
  });
}
