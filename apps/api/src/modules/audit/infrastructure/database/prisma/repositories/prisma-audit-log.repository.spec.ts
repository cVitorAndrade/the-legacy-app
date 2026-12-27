import { AuditLog as PrismaAuditLog, Prisma } from '@repo/database';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaAuditLogRepository } from './prisma-audit-log.repository';

describe('PrismaAuditLogRepository', () => {
  const createMock = jest.fn();
  const findManyMock = jest.fn();

  const prismaService = {
    auditLog: {
      create: createMock,
      findMany: findManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaAuditLogRepository(prismaService);
  const createdAt = new Date('2026-12-06T22:30:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste AuditLog via prismaService.auditLog.create usando o mapper', async () => {
    const log = new AuditLog(
      {
        federationId: 'fed-1',
        action: 'federation.created',
        entityType: 'federation',
        entityId: 'fed-1',
        createdAt,
      },
      'audit-1',
    );
    createMock.mockResolvedValue(undefined);

    await repository.create(log);

    expect(createMock).toHaveBeenCalledWith({
      data: {
        id: 'audit-1',
        federationId: 'fed-1',
        actorUserId: null,
        actorRole: null,
        action: 'federation.created',
        entityType: 'federation',
        entityId: 'fed-1',
        before: Prisma.DbNull,
        after: Prisma.DbNull,
        metadata: Prisma.DbNull,
        ipAddress: null,
        correlationId: null,
        createdAt,
      },
    });
  });

  it('consulta logs escopados por federationId com desempate determinístico (createdAt DESC, id DESC), cursor e filtros SQL (actions, entityType)', async () => {
    const rawRow: PrismaAuditLog = {
      id: 'audit-1',
      federationId: 'fed-tenant-a',
      actorUserId: 'user-1',
      actorRole: 'owner',
      action: 'club.assigned',
      entityType: 'club',
      entityId: 'club-5',
      before: null,
      after: { managerId: 'user-2' },
      metadata: null,
      ipAddress: '127.0.0.1',
      correlationId: 'corr-1',
      createdAt,
    };
    findManyMock.mockResolvedValue([rawRow]);

    const cursorDate = new Date('2026-12-06T23:00:00.000Z');
    const result = await repository.findManyByFederation({
      federationId: 'fed-tenant-a',
      limit: 25,
      actions: ['club.assigned', 'club.unassigned'],
      entityType: 'club',
      cursor: { createdAt: cursorDate, id: 'audit-99' },
    });

    expect(findManyMock).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-tenant-a',
        action: { in: ['club.assigned', 'club.unassigned'] },
        entityType: 'club',
        OR: [
          { createdAt: { lt: cursorDate } },
          { createdAt: cursorDate, id: { lt: 'audit-99' } },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 25,
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toBeInstanceOf(AuditLog);
    expect(result[0].id).toBe('audit-1');
    expect(result[0].federationId).toBe('fed-tenant-a');
  });
});
