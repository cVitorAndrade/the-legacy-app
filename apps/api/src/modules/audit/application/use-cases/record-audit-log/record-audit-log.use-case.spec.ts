import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { AuditLogRepository } from 'src/modules/audit/domain/repositories/audit-log.repository';
import { CorrelationIdProvider } from 'src/shared/application/observability/protocols/correlation-id-provider.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { RecordAuditLogUseCase } from './record-audit-log.use-case';

describe('RecordAuditLogUseCase', () => {
  const fixedNow = new Date('2026-12-06T22:30:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const random: Random = {
    next: jest.fn(),
    nextInt: jest.fn(),
    uuid: jest.fn().mockReturnValue('audit-uuid-1'),
    createSeeded: jest.fn(),
  };

  const getCorrelationIdMock = jest
    .fn<string | null, []>()
    .mockReturnValue(null);
  const correlationIdProvider: CorrelationIdProvider = {
    getCorrelationId: getCorrelationIdMock,
  };

  const createMock = jest.fn<Promise<void>, [AuditLog]>();
  const repository: AuditLogRepository = {
    create: createMock,
    findManyByFederation: jest.fn(),
  };

  const useCase = new RecordAuditLogUseCase(
    repository,
    clock,
    random,
    correlationIdProvider,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    createMock.mockResolvedValue(undefined);
    getCorrelationIdMock.mockReturnValue(null);
  });

  it('registra AuditLog com id/timestamp determinísticos, normaliza campos vazios e devolve DTO leve', async () => {
    const result = await useCase.execute({
      federationId: 'fed-1',
      actorUserId: '   ',
      actorRole: 'owner',
      action: 'federation.budget_adjusted',
      entityType: 'club',
      entityId: 'club-10',
      before: { balance: 1000 },
      after: { balance: 1500 },
      metadata: { reason: 'Premiação extra' },
      ipAddress: '10.0.0.1',
      correlationId: 'corr-123',
    });

    expect(result).toEqual({
      id: 'audit-uuid-1',
      createdAt: fixedNow,
    });
    expect(createMock).toHaveBeenCalledTimes(1);
    const saved = createMock.mock.calls[0][0];
    expect(saved.federationId).toBe('fed-1');
    expect(saved.actorUserId).toBeNull();
    expect(saved.actorRole).toBe('owner');
    expect(saved.before).toEqual({ balance: 1000 });
    expect(saved.after).toEqual({ balance: 1500 });
    expect(saved.metadata).toEqual({ reason: 'Premiação extra' });
    expect(saved.ipAddress).toBe('10.0.0.1');
    expect(saved.correlationId).toBe('corr-123');
  });

  it('usa correlationId do CLS como fallback automático quando omitido na requisição', async () => {
    getCorrelationIdMock.mockReturnValueOnce('cls-correlation-id');

    await useCase.execute({
      action: 'club.updated',
      entityType: 'club',
      entityId: 'club-2',
    });

    const saved = createMock.mock.calls[0][0];
    expect(saved.correlationId).toBe('cls-correlation-id');
  });

  it('persiste campos opcionais como null quando apenas campos obrigatórios são informados', async () => {
    const result = await useCase.execute({
      action: 'system.maintenance',
      entityType: 'system',
      entityId: 'global',
    });

    expect(result).toEqual({
      id: 'audit-uuid-1',
      createdAt: fixedNow,
    });
    const saved = createMock.mock.calls[0][0];
    expect(saved.federationId).toBeNull();
    expect(saved.actorUserId).toBeNull();
    expect(saved.actorRole).toBeNull();
    expect(saved.before).toBeNull();
    expect(saved.after).toBeNull();
    expect(saved.metadata).toBeNull();
    expect(saved.ipAddress).toBeNull();
    expect(saved.correlationId).toBeNull();
  });

  it('rejeita AuditLog sem action, entityType ou entityId com DomainError sem persistir', async () => {
    await expect(
      useCase.execute({
        action: '   ',
        entityType: 'club',
        entityId: 'club-10',
      }),
    ).rejects.toThrow(DomainError);

    await expect(
      useCase.execute({
        action: 'club.updated',
        entityType: '',
        entityId: 'club-10',
      }),
    ).rejects.toThrow(DomainError);

    await expect(
      useCase.execute({
        action: 'club.updated',
        entityType: 'club',
        entityId: '   ',
      }),
    ).rejects.toThrow(DomainError);

    expect(createMock).not.toHaveBeenCalled();
  });

  it('propaga falha de persistência do repositório', async () => {
    createMock.mockRejectedValue(new Error('audit write error'));

    await expect(
      useCase.execute({
        action: 'club.created',
        entityType: 'club',
        entityId: 'club-1',
      }),
    ).rejects.toThrow('audit write error');
  });
});
