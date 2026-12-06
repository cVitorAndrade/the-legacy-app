import { AuditLog } from 'src/modules/audit/domain/entities/audit-log.entity';
import { AuditLogRepository } from 'src/modules/audit/domain/repositories/audit-log.repository';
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

  const createMock = jest.fn<Promise<void>, [AuditLog]>();
  const repository: AuditLogRepository = {
    create: createMock,
    findManyByFederation: jest.fn(),
  };

  const useCase = new RecordAuditLogUseCase(repository, clock, random);

  beforeEach(() => {
    jest.clearAllMocks();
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
    });

    expect(result).toEqual({
      id: 'audit-uuid-1',
      createdAt: fixedNow,
    });
    expect(createMock).toHaveBeenCalledTimes(1);
    const saved = createMock.mock.calls[0][0];
    expect(saved.federationId).toBe('fed-1');
    expect(saved.actorUserId).toBeNull();
    expect(saved.before).toEqual({ balance: 1000 });
    expect(saved.after).toEqual({ balance: 1500 });
  });

  it('rejeita AuditLog sem action ou entityType/entityId com DomainError', async () => {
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

    expect(createMock).not.toHaveBeenCalled();
  });
});
