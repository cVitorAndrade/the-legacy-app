import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  canManageFederationInvites,
  hasEqualOrHigherStaffRole,
  isFederationAdminRole,
} from './federation-rbac.policy';

describe('federation-rbac.policy (PLT-TEN-01, FED-INV-03, T05-05)', () => {
  it.each([
    [FederationMemberRole.OWNER, true],
    [FederationMemberRole.ADMIN, true],
    [FederationMemberRole.COMMISSIONER, false],
    [FederationMemberRole.MEMBER, false],
    [null, false],
    [undefined, false],
  ] as const)(
    'FED-INV-03 / T05-05: papel %s -> isFederationAdminRole=%s e canManageFederationInvites=%s',
    (role, expected) => {
      expect(isFederationAdminRole(role)).toBe(expected);
      expect(canManageFederationInvites(role)).toBe(expected);
    },
  );

  it.each([
    [FederationMemberRole.OWNER, FederationMemberRole.ADMIN, true],
    [FederationMemberRole.OWNER, FederationMemberRole.COMMISSIONER, true],
    [FederationMemberRole.ADMIN, FederationMemberRole.ADMIN, true],
    [FederationMemberRole.ADMIN, FederationMemberRole.COMMISSIONER, true],
    [
      FederationMemberRole.COMMISSIONER,
      FederationMemberRole.COMMISSIONER,
      true,
    ],
    [FederationMemberRole.COMMISSIONER, FederationMemberRole.ADMIN, false],
    [FederationMemberRole.MEMBER, FederationMemberRole.COMMISSIONER, false],
    [FederationMemberRole.MEMBER, FederationMemberRole.ADMIN, false],
  ] as const)(
    'FED-INV-05 (A12-05): hasEqualOrHigherStaffRole(%s, %s) -> %s',
    (currentRole, targetStaffRole, expected) => {
      expect(hasEqualOrHigherStaffRole(currentRole, targetStaffRole)).toBe(
        expected,
      );
    },
  );
});
