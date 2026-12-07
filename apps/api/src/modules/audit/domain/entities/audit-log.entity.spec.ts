import { DomainError } from 'src/shared/domain/errors/domain.error';
import { AuditLog } from './audit-log.entity';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('AuditLog (Domain Entity)', () => {
  it('cria AuditLog com defaults (UUID v4, nulls, createdAt) e faz trim em campos de texto', () => {
    const auditLog = new AuditLog({
      action: '  federation.budget_adjusted  ',
      entityType: ' club ',
      entityId: ' club-10 ',
      federationId: '  fed-1  ',
      actorUserId: '   ',
      actorRole: ' owner ',
      ipAddress: ' 127.0.0.1 ',
      correlationId: '  corr-99 ',
      before: { balance: 1000 },
      after: { balance: 1500 },
      metadata: { reason: 'Premiação' },
    });

    expect(auditLog.id).toMatch(UUID_V4_REGEX);
    expect(auditLog.action).toBe('federation.budget_adjusted');
    expect(auditLog.entityType).toBe('club');
    expect(auditLog.entityId).toBe('club-10');
    expect(auditLog.federationId).toBe('fed-1');
    expect(auditLog.actorUserId).toBeNull();
    expect(auditLog.actorRole).toBe('owner');
    expect(auditLog.ipAddress).toBe('127.0.0.1');
    expect(auditLog.correlationId).toBe('corr-99');
    expect(auditLog.before).toEqual({ balance: 1000 });
    expect(auditLog.after).toEqual({ balance: 1500 });
    expect(auditLog.metadata).toEqual({ reason: 'Premiação' });
    expect(auditLog.createdAt).toBeInstanceOf(Date);
  });

  it('normaliza campos opcionais omitidos ou vazios para null e preserva id/createdAt explícitos', () => {
    const fixedDate = new Date('2026-12-06T22:00:00.000Z');
    const auditLog = new AuditLog(
      {
        action: 'season.closed',
        entityType: 'season',
        entityId: 'season-1',
        federationId: '',
        actorRole: null,
        ipAddress: undefined,
        correlationId: '   ',
        createdAt: fixedDate,
      },
      'audit-fixed-id',
    );

    expect(auditLog.id).toBe('audit-fixed-id');
    expect(auditLog.federationId).toBeNull();
    expect(auditLog.actorUserId).toBeNull();
    expect(auditLog.actorRole).toBeNull();
    expect(auditLog.before).toBeNull();
    expect(auditLog.after).toBeNull();
    expect(auditLog.metadata).toBeNull();
    expect(auditLog.ipAddress).toBeNull();
    expect(auditLog.correlationId).toBeNull();
    expect(auditLog.createdAt).toBe(fixedDate);
  });

  it.each([
    ['action vazio', ''],
    ['action só espaços', '   '],
  ])(
    'lança DomainError (INVALID_AUDIT_LOG_ACTION) para %s',
    (_label, action) => {
      let caught: unknown;
      try {
        new AuditLog({
          action,
          entityType: 'club',
          entityId: 'club-1',
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(DomainError);
      expect(caught).toMatchObject({
        code: 'INVALID_AUDIT_LOG_ACTION',
        kind: 'DOMAIN_RULE',
      });
    },
  );

  it.each([
    ['entityType vazio', '', 'club-1'],
    ['entityType só espaços', '   ', 'club-1'],
    ['entityId vazio', 'club', ''],
    ['entityId só espaços', 'club', '   '],
  ])(
    'lança DomainError (INVALID_AUDIT_LOG_ENTITY) para %s',
    (_label, entityType, entityId) => {
      let caught: unknown;
      try {
        new AuditLog({
          action: 'club.updated',
          entityType,
          entityId,
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(DomainError);
      expect(caught).toMatchObject({
        code: 'INVALID_AUDIT_LOG_ENTITY',
        kind: 'DOMAIN_RULE',
      });
    },
  );
});
