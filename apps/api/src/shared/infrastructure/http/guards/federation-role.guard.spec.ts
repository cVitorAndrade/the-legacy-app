import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { UnauthenticatedError } from 'src/shared/application/authorization/errors/unauthenticated.error';
import { FederationNotFoundOrForbiddenError } from 'src/shared/application/authorization/errors/federation-not-found-or-forbidden.error';
import { InsufficientFederationRoleError } from 'src/shared/application/authorization/errors/insufficient-federation-role.error';
import { AuthenticatedRequest } from '../types/authenticated-request.type';
import { FederationRoleGuard } from './federation-role.guard';

function createContext(overrides?: Partial<AuthenticatedRequest>) {
  const request = {
    user: {
      id: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      role: 'USER',
      sessionId: 'sess-1',
    },
    params: { federationId: 'fed-1' },
    body: { federationId: 'fed-spoofed' },
    ...overrides,
  } as unknown as AuthenticatedRequest;

  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request };
}

describe('FederationRoleGuard', () => {
  const getAllAndOverrideMock = jest.fn();
  const reflector = {
    getAllAndOverride: getAllAndOverrideMock,
  } as unknown as Reflector;

  const findMembershipMock = jest.fn();
  const accessChecker: FederationAccessChecker = {
    findMembership: findMembershipMock,
  };

  const guard = new FederationRoleGuard(reflector, accessChecker);

  beforeEach(() => {
    jest.clearAllMocks();
    getAllAndOverrideMock.mockReturnValue(undefined);
  });

  it('lança 401 se não houver usuário autenticado no request', async () => {
    const { context } = createContext({ user: undefined });

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthenticatedError,
    );
  });

  it('retorna 404 quando federationId não existe, está em branco ou não é string nos params (nunca confia no body)', async () => {
    const { context: missingCtx } = createContext({ params: {} });
    await expect(guard.canActivate(missingCtx)).rejects.toThrow(
      FederationNotFoundOrForbiddenError,
    );

    const { context: blankCtx } = createContext({
      params: { federationId: '   ' },
    });
    await expect(guard.canActivate(blankCtx)).rejects.toThrow(
      FederationNotFoundOrForbiddenError,
    );

    const { context: nonStringCtx } = createContext({
      params: { federationId: ['fed-1'] } as unknown as Record<string, string>,
    });
    await expect(guard.canActivate(nonStringCtx)).rejects.toThrow(
      FederationNotFoundOrForbiddenError,
    );

    expect(findMembershipMock).not.toHaveBeenCalled();
  });

  it('retorna 404 quando o usuário não pertence à federação (isolamento multi-tenant)', async () => {
    findMembershipMock.mockResolvedValue(null);
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      FederationNotFoundOrForbiddenError,
    );
    expect(findMembershipMock).toHaveBeenCalledWith('user-1', 'fed-1');
  });

  it('retorna 403 quando o papel do membro não atende @FederationRoles()', async () => {
    getAllAndOverrideMock.mockReturnValue([
      FederationMemberRole.OWNER,
      FederationMemberRole.ADMIN,
    ]);
    findMembershipMock.mockResolvedValue({
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'user-1',
      role: FederationMemberRole.MEMBER,
      memberStatus: 'bound',
      clubId: 'club-1',
    });
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toThrow(
      InsufficientFederationRoleError,
    );
  });

  it('autoriza qualquer membro ativo quando não há restrição de papel (@RequireFederationMember)', async () => {
    getAllAndOverrideMock.mockReturnValue(undefined);
    const membership = {
      federationId: 'fed-1',
      memberId: 'mem-2',
      userId: 'user-1',
      role: FederationMemberRole.MEMBER,
      memberStatus: 'bound' as const,
      clubId: 'club-7',
    };
    findMembershipMock.mockResolvedValue(membership);
    const { context, request } = createContext({
      params: { federationId: '  fed-1  ' },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(findMembershipMock).toHaveBeenCalledWith('user-1', 'fed-1');
    expect(request.federationAccess).toEqual(membership);
    expect(request.federationAccess?.memberStatus).toBe('bound');
  });

  it('autoriza e anexa request.federationAccess quando o papel é permitido', async () => {
    getAllAndOverrideMock.mockReturnValue([
      FederationMemberRole.OWNER,
      FederationMemberRole.COMMISSIONER,
    ]);
    const membership = {
      federationId: 'fed-1',
      memberId: 'mem-1',
      userId: 'user-1',
      role: FederationMemberRole.COMMISSIONER,
      memberStatus: 'staff' as const,
      clubId: null,
    };
    findMembershipMock.mockResolvedValue(membership);
    const { context, request } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.federationAccess).toEqual(membership);
    expect(request.federationAccess?.memberStatus).toBe('staff');
  });
});
