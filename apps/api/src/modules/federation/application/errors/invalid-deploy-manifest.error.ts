import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class InvalidDeployManifestError extends ApplicationError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, {
      code: 'INVALID_DEPLOY_MANIFEST',
      kind: 'DOMAIN_RULE',
      details,
    });
  }
}
