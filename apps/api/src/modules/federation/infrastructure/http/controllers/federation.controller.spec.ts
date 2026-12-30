import { DeployFederationUseCase } from 'src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case';
import { GetFederationDashboardUseCase } from 'src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case';
import { ListPublicFederationsUseCase } from 'src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case';
import { ListUserFederationsUseCase } from 'src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case';
import { ResolveFederationBySlugUseCase } from 'src/modules/federation/application/use-cases/resolve-federation-by-slug/resolve-federation-by-slug.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { DeployFederationRequestDto } from '../dtos/deploy-federation-request.dto';
import { FederationController } from './federation.controller';
import { MeFederationsController } from './me-federations.controller';

describe('FederationController & MeFederationsController', () => {
  const deployExecute = jest.fn();
  const listPublicExecute = jest.fn();
  const getDashboardExecute = jest.fn();
  const resolveBySlugExecute = jest.fn();
  const listUserExecute = jest.fn();

  const fedController = new FederationController(
    { execute: deployExecute } as unknown as DeployFederationUseCase,
    { execute: listPublicExecute } as unknown as ListPublicFederationsUseCase,
    {
      execute: getDashboardExecute,
    } as unknown as GetFederationDashboardUseCase,
    {
      execute: resolveBySlugExecute,
    } as unknown as ResolveFederationBySlugUseCase,
  );
  const meController = new MeFederationsController({
    execute: listUserExecute,
  } as unknown as ListUserFederationsUseCase);

  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'owner@thelegacy.gg',
    name: 'Owner',
    username: 'owner',
    role: 'USER',
    sessionId: 'session-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('delega listPublic, deploy, getDashboard e listMyFederations aos respectivos Use Cases', async () => {
    listPublicExecute.mockResolvedValueOnce({
      items: [{ id: 'fed-1' }],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 1,
        totalPages: 1,
        startItem: 1,
        endItem: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
      totalCatalogCount: 1,
      filterOptions: { formats: ['Master Liga'], patches: ['PES 6 Vanilla'] },
    });
    const catalog = await fedController.listPublic({ search: 'MLB' });
    expect(catalog).toEqual({
      federations: [{ id: 'fed-1' }],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 1,
        totalPages: 1,
        startItem: 1,
        endItem: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
      totalCatalogCount: 1,
      filterOptions: { formats: ['Master Liga'], patches: ['PES 6 Vanilla'] },
    });
    expect(listPublicExecute).toHaveBeenCalledWith({ search: 'MLB' });

    // A02-10: GET /federations protegido com @Throttle dedicado (60 req / 60s)
    const listPublicHandler = Object.getOwnPropertyDescriptor(
      FederationController.prototype,
      'listPublic',
    )?.value as (...args: unknown[]) => unknown;
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', listPublicHandler),
    ).toBe(60);
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', listPublicHandler)).toBe(
      60_000,
    );

    deployExecute.mockResolvedValueOnce({ federationId: 'fed-1' });
    const deployBody = {
      identity: { name: 'Liga' },
      clubAssignment: { mode: 'self_pick' },
      setup: { selectedClubIds: ['0', '1'] },
      competitions: { leagues: [], cups: [] },
      finances: { budgetMode: 'platform_default' },
      operations: { windowRegime: 'always_open' },
      draft: { draftMode: 'balanced_auto' },
      manifestFingerprint: 'HASH',
    } as unknown as DeployFederationRequestDto;

    const deployed = await fedController.deploy(
      deployBody,
      user,
      '127.0.0.1',
      'deploy-idem-key-01',
    );
    expect(deployed).toEqual({ receipt: { federationId: 'fed-1' } });
    expect(deployExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerUserId: 'user-1',
        ipAddress: '127.0.0.1',
        idempotencyKey: 'deploy-idem-key-01',
      }),
    );

    // A11-06: POST /federations/deploy protegido com @Throttle dedicado (limit 5 / 60s)
    const deployHandler = Object.getOwnPropertyDescriptor(
      FederationController.prototype,
      'deploy',
    )?.value as (...args: unknown[]) => unknown;
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', deployHandler)).toBe(
      5,
    );
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', deployHandler)).toBe(
      60_000,
    );

    getDashboardExecute.mockResolvedValueOnce({ federation: { id: 'fed-1' } });
    const dashboard = await fedController.getDashboard(
      {
        federationId: 'fed-1',
        memberId: 'mem-1',
        userId: 'user-1',
        role: FederationMemberRole.OWNER,
        memberStatus: 'staff',
        clubId: null,
      },
      user,
    );
    expect(dashboard).toEqual({ federation: { id: 'fed-1' } });
    expect(getDashboardExecute).toHaveBeenCalledWith({
      federationId: 'fed-1',
      userId: 'user-1',
    });

    // FED-CAD-01 (A11-15): GET /federations/by-slug/:slug delega com userId e @Throttle dedicado
    resolveBySlugExecute.mockResolvedValueOnce({
      federationId: 'fed-1',
      slug: 'master-liga',
      name: 'Master Liga',
      visibility: 'public',
      status: 'open',
      isMember: true,
      targetPath: '/app',
    });
    const bySlug = await fedController.resolveBySlug('master-liga', user);
    expect(bySlug.federationId).toBe('fed-1');
    expect(resolveBySlugExecute).toHaveBeenCalledWith({
      slug: 'master-liga',
      userId: 'user-1',
    });
    const resolveBySlugHandler = Object.getOwnPropertyDescriptor(
      FederationController.prototype,
      'resolveBySlug',
    )?.value as (...args: unknown[]) => unknown;
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', resolveBySlugHandler),
    ).toBe(30);
    expect(
      Reflect.getMetadata('THROTTLER:TTLdefault', resolveBySlugHandler),
    ).toBe(60_000);

    listUserExecute.mockResolvedValueOnce({
      memberships: [{ federationId: 'fed-1' }],
      pendingJoinRequests: [{ requestId: 'jr-1', federationId: 'fed-2' }],
    });
    const mine = await meController.listMyFederations(user);
    expect(mine).toEqual({
      memberships: [{ federationId: 'fed-1' }],
      pendingJoinRequests: [{ requestId: 'jr-1', federationId: 'fed-2' }],
    });
    expect(listUserExecute).toHaveBeenCalledWith({
      userId: 'user-1',
      userName: 'Owner',
      username: 'owner',
    });
  });
});
