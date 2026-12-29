import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

// Regra: PLT-TEN-01, FED-INV-03, T05-05 — operações administrativas de onboarding,
// convites e sorteio de clubes são exclusivas de OWNER e ADMIN (vedadas a COMMISSIONER e MEMBER).
export const FEDERATION_ADMIN_ROLES: readonly FederationMemberRole[] = [
  FederationMemberRole.OWNER,
  FederationMemberRole.ADMIN,
];

const ROLE_HIERARCHY_RANK: Readonly<Record<FederationMemberRole, number>> = {
  [FederationMemberRole.MEMBER]: 0,
  [FederationMemberRole.COMMISSIONER]: 1,
  [FederationMemberRole.ADMIN]: 2,
  [FederationMemberRole.OWNER]: 3,
};

export function isFederationAdminRole(
  role: FederationMemberRole | null | undefined,
): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

export function canManageFederationInvites(
  role: FederationMemberRole | null | undefined,
): boolean {
  return isFederationAdminRole(role);
}

// Regra: FED-INV-05 (A12-05) — impede consumo de convite staff por membro que já detém papel igual ou superior
export function hasEqualOrHigherStaffRole(
  currentRole: FederationMemberRole,
  targetStaffRole:
    | FederationMemberRole.ADMIN
    | FederationMemberRole.COMMISSIONER,
): boolean {
  return (
    ROLE_HIERARCHY_RANK[currentRole] >= ROLE_HIERARCHY_RANK[targetStaffRole]
  );
}
