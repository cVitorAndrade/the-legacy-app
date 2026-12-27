import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { AuditLogRepository } from 'src/modules/audit/domain/repositories/audit-log.repository';
import { ListFederationAuditLogsUseCase } from './list-federation-audit-logs.use-case';

describe('ListFederationAuditLogsUseCase', () => {
  const findManyByFederation = jest.fn();
  const repo: AuditLogRepository = {
    create: jest.fn(),
    findManyByFederation,
  };

  const useCase = new ListFederationAuditLogsUseCase(repo);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('consulta auditoria da federação respeitando limites default (15) e clamp [1, 50]', async () => {
    const log = new AuditLog({
      federationId: 'fed-1',
      action: 'FEDERATION_DEPLOYED',
      entityType: 'Federation',
      entityId: 'fed-1',
    });
    findManyByFederation.mockResolvedValue([log]);

    const res = await useCase.execute({ federationId: 'fed-1' });
    expect(res).toEqual([
      {
        id: log.id,
        federationId: log.federationId,
        actorUserId: log.actorUserId,
        actorRole: log.actorRole,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        before: log.before,
        after: log.after,
        metadata: log.metadata,
        createdAt: log.createdAt,
      },
    ]);
    expect(findManyByFederation).toHaveBeenCalledWith({
      federationId: 'fed-1',
      limit: 15,
    });

    await useCase.execute({ federationId: 'fed-1', limit: 200 });
    expect(findManyByFederation).toHaveBeenLastCalledWith({
      federationId: 'fed-1',
      limit: 50,
    });

    await useCase.execute({ federationId: 'fed-1', limit: 0 });
    expect(findManyByFederation).toHaveBeenLastCalledWith({
      federationId: 'fed-1',
      limit: 1,
    });
  });

  it('repassa filtros SQL (actions, entityType normalizado) e cursor de paginação ao repositório', async () => {
    findManyByFederation.mockResolvedValue([]);
    const cursorDate = new Date('2026-12-27T10:00:00.000Z');

    await useCase.execute({
      federationId: 'fed-1',
      limit: 20,
      actions: ['INVITE_CREATED', 'INVITE_REVOKED'],
      entityType: '  FederationInvite  ',
      cursor: { createdAt: cursorDate, id: 'audit-55' },
    });

    expect(findManyByFederation).toHaveBeenCalledWith({
      federationId: 'fed-1',
      limit: 20,
      actions: ['INVITE_CREATED', 'INVITE_REVOKED'],
      entityType: 'FederationInvite',
      cursor: { createdAt: cursorDate, id: 'audit-55' },
    });
  });
});
