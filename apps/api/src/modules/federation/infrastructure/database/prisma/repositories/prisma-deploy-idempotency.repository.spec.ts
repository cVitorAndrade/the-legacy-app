import { DeployIdempotencyKeyConflictError } from 'src/modules/federation/application/errors/deploy-idempotency.errors';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaDeployIdempotencyRepository } from './prisma-deploy-idempotency.repository';

describe('PrismaDeployIdempotencyRepository (A11-06)', () => {
  const findUniqueMock = jest.fn();
  const createMock = jest.fn();

  const prismaService = {
    deployIdempotencyRecord: {
      findUnique: findUniqueMock,
      create: createMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaDeployIdempotencyRepository(prismaService);
  const now = new Date('2026-12-27T12:00:00.000Z');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('A11-06: busca registro idempotente por chave composta (ownerUserId, idempotencyKey) e retorna null quando ausente', async () => {
    findUniqueMock.mockResolvedValueOnce(null);
    expect(
      await repository.findByOwnerAndKey('owner-1', 'deploy-key-01'),
    ).toBeNull();
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        ownerUserId_idempotencyKey: {
          ownerUserId: 'owner-1',
          idempotencyKey: 'deploy-key-01',
        },
      },
    });

    findUniqueMock.mockResolvedValueOnce({
      ownerUserId: 'owner-1',
      idempotencyKey: 'deploy-key-01',
      federationId: 'fed-1',
      requestPayloadHash: 'a'.repeat(64),
      responseJson: { federationId: 'fed-1', slug: 'liga-1' },
      createdAt: now,
    });

    const found = await repository.findByOwnerAndKey(
      'owner-1',
      'deploy-key-01',
    );
    expect(found).toEqual({
      ownerUserId: 'owner-1',
      idempotencyKey: 'deploy-key-01',
      federationId: 'fed-1',
      requestPayloadHash: 'a'.repeat(64),
      responseJson: { federationId: 'fed-1', slug: 'liga-1' },
      createdAt: now,
    });

    // JSON não-objeto normalizado com segurança para {}
    findUniqueMock.mockResolvedValueOnce({
      ownerUserId: 'owner-1',
      idempotencyKey: 'deploy-key-02',
      federationId: 'fed-1',
      requestPayloadHash: 'b'.repeat(64),
      responseJson: ['invalid'],
      createdAt: now,
    });
    const malformed = await repository.findByOwnerAndKey(
      'owner-1',
      'deploy-key-02',
    );
    expect(malformed?.responseJson).toEqual({});
  });

  it('A11-06: persiste registro idempotente e traduz P2002 para DeployIdempotencyKeyConflictError (409)', async () => {
    const record = {
      ownerUserId: 'owner-1',
      idempotencyKey: 'deploy-key-01',
      federationId: 'fed-1',
      requestPayloadHash: 'a'.repeat(64),
      responseJson: { federationId: 'fed-1' },
      createdAt: now,
    };

    createMock.mockResolvedValueOnce(record);
    await repository.create(record);
    expect(createMock).toHaveBeenCalledWith({
      data: record,
    });

    createMock.mockRejectedValueOnce({ code: 'P2002' });
    await expect(repository.create(record)).rejects.toBeInstanceOf(
      DeployIdempotencyKeyConflictError,
    );

    const unexpected = new Error('db connection lost');
    createMock.mockRejectedValueOnce(unexpected);
    await expect(repository.create(record)).rejects.toBe(unexpected);
  });
});
