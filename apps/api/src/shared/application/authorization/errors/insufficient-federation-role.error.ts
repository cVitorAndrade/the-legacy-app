import { ApplicationError } from 'src/shared/domain/errors/application.error';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export class InsufficientFederationRoleError extends ApplicationError {
  constructor(requiredRoles: readonly FederationMemberRole[]) {
    super(
      'Você não possui permissão para realizar esta ação nesta federação.',
      {
        code: 'INSUFFICIENT_FEDERATION_ROLE',
        kind: 'FORBIDDEN',
        details: { requiredRoles },
      },
    );
  }
}
