import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FederationRoleGuard } from 'src/shared/infrastructure/http/guards/federation-role.guard';

export const FEDERATION_ROLES_KEY = 'federationRoles';

export const FederationRoles = (...roles: FederationMemberRole[]) =>
  applyDecorators(
    SetMetadata(FEDERATION_ROLES_KEY, roles),
    UseGuards(FederationRoleGuard),
  );

export const RequireFederationMember = () =>
  applyDecorators(UseGuards(FederationRoleGuard));
