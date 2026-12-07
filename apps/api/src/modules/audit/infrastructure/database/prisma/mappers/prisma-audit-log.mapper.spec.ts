import { AuditLog as PrismaAuditLog, Prisma } from '@repo/database';
import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { PrismaAuditLogMapper } from './prisma-audit-log.mapper';

describe('PrismaAuditLogMapper', () => {
  const createdAt = new Date('2026-12-06T22:30:00.000Z');

  it('converte AuditLog para Prisma usando objetos JSON quando presentes e Prisma.DbNull quando null', () => {
    const withPayloads = new AuditLog(
      {
        federationId: 'fed-1',
        actorUserId: 'user-1',
        actorRole: 'owner',
        action: 'club.budget_adjusted',
        entityType: 'club',
        entityId: 'club-1',
        before: { balance: 100 },
        after: { balance: 200 },
        metadata: { source: 'admin' },
        ipAddress: '127.0.0.1',
        correlationId: 'corr-1',
        createdAt,
      },
      'audit-1',
    );

    expect(PrismaAuditLogMapper.toPersistence(withPayloads)).toEqual({
      id: 'audit-1',
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorRole: 'owner',
      action: 'club.budget_adjusted',
      entityType: 'club',
      entityId: 'club-1',
      before: { balance: 100 },
      after: { balance: 200 },
      metadata: { source: 'admin' },
      ipAddress: '127.0.0.1',
      correlationId: 'corr-1',
      createdAt,
    });

    const withoutPayloads = new AuditLog(
      {
        action: 'club.deleted',
        entityType: 'club',
        entityId: 'club-2',
        createdAt,
      },
      'audit-2',
    );

    expect(PrismaAuditLogMapper.toPersistence(withoutPayloads)).toEqual({
      id: 'audit-2',
      federationId: null,
      actorUserId: null,
      actorRole: null,
      action: 'club.deleted',
      entityType: 'club',
      entityId: 'club-2',
      before: Prisma.DbNull,
      after: Prisma.DbNull,
      metadata: Prisma.DbNull,
      ipAddress: null,
      correlationId: null,
      createdAt,
    });
  });

  it('reconstitui AuditLog de registro Prisma preservando objetos JSON e convertendo payloads inválidos/não-objeto para null', () => {
    const raw: PrismaAuditLog = {
      id: 'audit-3',
      federationId: 'fed-1',
      actorUserId: 'user-1',
      actorRole: 'admin',
      action: 'club.updated',
      entityType: 'club',
      entityId: 'club-1',
      before: { name: 'Old' },
      after: ['not-an-object'],
      metadata: 'primitive-string',
      ipAddress: '10.0.0.1',
      correlationId: 'corr-3',
      createdAt,
    };

    const domain = PrismaAuditLogMapper.toDomain(raw);

    expect(domain).toBeInstanceOf(AuditLog);
    expect(domain.id).toBe('audit-3');
    expect(domain.federationId).toBe('fed-1');
    expect(domain.before).toEqual({ name: 'Old' });
    expect(domain.after).toBeNull();
    expect(domain.metadata).toBeNull();
    expect(domain.ipAddress).toBe('10.0.0.1');
    expect(domain.correlationId).toBe('corr-3');
  });
});
