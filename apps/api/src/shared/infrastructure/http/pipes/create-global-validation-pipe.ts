import {
  BadRequestException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';

export interface FlattenedValidationIssue {
  path: string;
  message: string;
}

export function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): FlattenedValidationIssue[] {
  const issues: FlattenedValidationIssue[] = [];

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
      for (const message of Object.values(error.constraints)) {
        issues.push({ path: currentPath, message });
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
        ? firstIssue.path
          ? `${firstIssue.path}: ${firstIssue.message}`
          : firstIssue.message
        : 'Erro de validação nos dados enviados';

      return new BadRequestException({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        error: 'ValidationError',
        message: formattedMessage,
        details: issues,
      });
    },
  });
}
