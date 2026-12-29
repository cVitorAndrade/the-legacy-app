import {
  FEDERATION_ADMIN_ROLES,
  isFederationAdminRole,
} from 'src/modules/federation/domain/services/federation-rbac.policy';
import { InsufficientFederationRoleError } from 'src/shared/application/authorization/errors/insufficient-federation-role.error';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

// Regra: PLT-TEN-01, FED-INV-03, T05-05 — guarda de aplicação (defesa em profundidade) exigindo OWNER ou ADMIN
export function assertFederationAdminRole(
  role: FederationMemberRole | null | undefined,
): asserts role is FederationMemberRole.OWNER | FederationMemberRole.ADMIN {
  if (!isFederationAdminRole(role)) {
    throw new InsufficientFederationRoleError(FEDERATION_ADMIN_ROLES);
  }
}
