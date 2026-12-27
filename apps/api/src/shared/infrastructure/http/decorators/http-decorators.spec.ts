import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { FederationNotFoundOrForbiddenError } from 'src/shared/application/authorization/errors/federation-not-found-or-forbidden.error';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { FederationRoleGuard } from '../guards/federation-role.guard';
import { CurrentUser } from './current-user.decorator';
import { CurrentFederationAccess } from './current-federation-access.decorator';
import {
  FEDERATION_ROLES_KEY,
  FederationRoles,
  RequireFederationMember,
} from './federation-roles.decorator';
import { IS_PUBLIC_KEY, Public } from './public.decorator';

type ParamDecoratorFactory = (data: unknown, ctx: ExecutionContext) => unknown;

function getParamDecoratorFactory(
  target: object,
  methodName: string,
): ParamDecoratorFactory {
  const metadata = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    target,
    methodName,
  ) as Record<string, { factory: ParamDecoratorFactory }>;
  const firstKey = Object.keys(metadata)[0];
  return metadata[firstKey].factory;
}

function createContext(
  request: Partial<AuthenticatedRequest>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('HTTP Security Decorators', () => {
  class TestController {
    @Public()
    publicRoute(this: void) {
      return true;
    }

    @FederationRoles(FederationMemberRole.OWNER, FederationMemberRole.ADMIN)
    adminFederationRoute(this: void) {
      return true;
    }

    @RequireFederationMember()
    memberFederationRoute(this: void) {
      return true;
    }

    userHandler(this: void, @CurrentUser() user: unknown) {
      return user;
    }

    federationHandler(this: void, @CurrentFederationAccess() access: unknown) {
      return access;
    }
  }

  const reflector = new Reflector();

  it('@Public() define metadata IS_PUBLIC_KEY como true', () => {
    const isPublic = reflector.get<boolean>(
      IS_PUBLIC_KEY,
      TestController.prototype.publicRoute,
    );

    expect(isPublic).toBe(true);
  });

  it('@FederationRoles() registra papéis permitidos e aplica FederationRoleGuard', () => {
    const roles = reflector.get<FederationMemberRole[]>(
      FEDERATION_ROLES_KEY,
      TestController.prototype.adminFederationRoute,
    );
    const guards = reflector.get<unknown[]>(
      GUARDS_METADATA,
      TestController.prototype.adminFederationRoute,
    );

    expect(roles).toEqual([
      FederationMemberRole.OWNER,
      FederationMemberRole.ADMIN,
    ]);
    expect(guards).toContain(FederationRoleGuard);
  });

  it('@RequireFederationMember() aplica FederationRoleGuard sem restringir papéis específicos', () => {
    const roles = reflector.get<FederationMemberRole[] | undefined>(
      FEDERATION_ROLES_KEY,
      TestController.prototype.memberFederationRoute,
    );
    const guards = reflector.get<unknown[]>(
      GUARDS_METADATA,
      TestController.prototype.memberFederationRoute,
    );

    expect(roles).toBeUndefined();
    expect(guards).toContain(FederationRoleGuard);
  });

  it('@CurrentUser() extrai request.user ou lança UnauthenticatedError quando ausente', () => {
    const factory = getParamDecoratorFactory(TestController, 'userHandler');
    const authenticatedUser = {
      id: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER' as const,
      sessionId: 'sess-1',
    };

    expect(
      factory(undefined, createContext({ user: authenticatedUser })),
    ).toEqual(authenticatedUser);

    expect(() => factory(undefined, createContext({}))).toThrow(
      UnauthenticatedError,
    );
  });

  it('@CurrentFederationAccess() extrai request.federationAccess ou lança FederationNotFoundOrForbiddenError quando ausente', () => {
    const factory = getParamDecoratorFactory(
      TestController,
      'federationHandler',
    );
    const access = {
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      memberStatus: 'bound' as const,
      clubId: 'club-1',
    };

    expect(
      factory(undefined, createContext({ federationAccess: access })),
    ).toEqual(access);

    expect(() => factory(undefined, createContext({}))).toThrow(
      FederationNotFoundOrForbiddenError,
    );
  });
});
