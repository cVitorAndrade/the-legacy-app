import { InsufficientFederationRoleError } from 'src/shared/application/authorization/errors/insufficient-federation-role.error';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { assertFederationAdminRole } from './assert-federation-admin-role';

describe('assertFederationAdminRole (PLT-TEN-01, FED-INV-03, T05-05)', () => {
  it.each([
    [FederationMemberRole.OWNER, true],
    [FederationMemberRole.ADMIN, true],
    [FederationMemberRole.COMMISSIONER, false],
    [FederationMemberRole.MEMBER, false],
    [null, false],
    [undefined, false],
  ] as const)('T05-05: papel %s -> permitido=%s', (role, allowed) => {
    if (allowed) {
      expect(() => assertFederationAdminRole(role)).not.toThrow();
    } else {
      expect(() => assertFederationAdminRole(role)).toThrow(
        InsufficientFederationRoleError,
      );
    }
  });
});
