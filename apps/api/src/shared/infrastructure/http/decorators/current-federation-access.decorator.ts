import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { FederationAccessContext } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { FederationNotFoundOrForbiddenError } from 'src/shared/application/authorization/errors/federation-not-found-or-forbidden.error';

export const CurrentFederationAccess = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): FederationAccessContext => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.federationAccess) {
      throw new FederationNotFoundOrForbiddenError();
    }

    return request.federationAccess;
  },
);
