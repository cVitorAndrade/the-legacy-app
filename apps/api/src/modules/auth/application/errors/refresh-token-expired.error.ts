import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class RefreshTokenExpiredError extends ApplicationError {
  constructor() {
    super('Sessão expirada. Faça login novamente.', {
      code: 'REFRESH_TOKEN_EXPIRED',
      kind: 'UNAUTHENTICATED',
    });
  }
}
