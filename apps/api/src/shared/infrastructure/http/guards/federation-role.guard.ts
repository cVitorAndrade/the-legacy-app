import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FEDERATION_ROLES_KEY } from '../decorators/federation-roles.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { FederationNotFoundOrForbiddenError } from 'src/shared/application/authorization/errors/federation-not-found-or-forbidden.error';
import { InsufficientFederationRoleError } from 'src/shared/application/authorization/errors/insufficient-federation-role.error';

@Injectable()
export class FederationRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly federationAccessChecker: FederationAccessChecker,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      throw new UnauthenticatedError();
    }

    const rawFederationId = request.params?.federationId;
    const federationId =
      typeof rawFederationId === 'string' ? rawFederationId.trim() : '';

    if (!federationId) {
      throw new FederationNotFoundOrForbiddenError();
    }

    const membership = await this.federationAccessChecker.findMembership(
      user.id,
      federationId,
    );

    if (!membership) {
      throw new FederationNotFoundOrForbiddenError();
    }

    const requiredRoles = this.reflector.getAllAndOverride<
      FederationMemberRole[] | undefined
    >(FEDERATION_ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (
      requiredRoles &&
      requiredRoles.length > 0 &&
      !requiredRoles.includes(membership.role)
    ) {
      throw new InsufficientFederationRoleError(requiredRoles);
    }

    request.federationAccess = membership;

    return true;
  }
}
