import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class RefreshTokenReusedError extends ApplicationError {
  constructor() {
    super(
      'Reuso de refresh token detectado. Sessões revogadas por segurança.',
      {
        code: 'REFRESH_TOKEN_REUSED',
        kind: 'UNAUTHENTICATED',
      },
    );
  }
}
