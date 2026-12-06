import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw new UnauthenticatedError();
    }

    return request.user;
  },
);
