import { RefreshTokenSession as PrismaRefreshTokenSession } from '@repo/database';
import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaRefreshTokenSessionRepository } from './prisma-refresh-token-session.repository';

describe('PrismaRefreshTokenSessionRepository', () => {
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();
  const updateMock = jest.fn();
  const updateManyMock = jest.fn();

  const prismaService = {
    refreshTokenSession: {
      create: createMock,
      findUnique: findUniqueMock,
      update: updateMock,
      updateMany: updateManyMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaRefreshTokenSessionRepository(prismaService);

  const createdAt = new Date('2026-12-01T10:00:00.000Z');
  const expiresAt = new Date('2026-12-08T10:00:00.000Z');
  const rawSession: PrismaRefreshTokenSession = {
    id: 'sess-1',
    userId: 'user-1',
    tokenHash: 'sha256:token-1',
    familyId: 'fam-1',
    device: 'Chrome',
    ipAddress: '127.0.0.1',
    createdAt,
    expiresAt,
    revokedAt: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('cria sessão via prismaService.refreshTokenSession.create', async () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:token-1',
        familyId: 'fam-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        createdAt,
        expiresAt,
        revokedAt: null,
      },
      'sess-1',
    );
    createMock.mockResolvedValue(rawSession);

    await repository.create(session);

    expect(createMock).toHaveBeenCalledWith({
      data: rawSession,
    });
  });

  it('busca sessão por tokenHash retornando entidade ou null', async () => {
    findUniqueMock.mockResolvedValueOnce(rawSession);
    const found = await repository.findByTokenHash('sha256:token-1');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { tokenHash: 'sha256:token-1' },
    });
    expect(found).toBeInstanceOf(RefreshTokenSession);
    expect(found?.id).toBe('sess-1');

    findUniqueMock.mockResolvedValueOnce(null);
    expect(await repository.findByTokenHash('sha256:missing')).toBeNull();
  });

  it('busca sessão por id retornando entidade ou null', async () => {
    findUniqueMock.mockResolvedValueOnce(rawSession);
    const found = await repository.findById('sess-1');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { id: 'sess-1' },
    });
    expect(found).toBeInstanceOf(RefreshTokenSession);
    expect(found?.familyId).toBe('fam-1');

    findUniqueMock.mockResolvedValueOnce(null);
    expect(await repository.findById('missing')).toBeNull();
  });

  it('atualiza sessão existente via save() filtrando por id', async () => {
    const revokedAt = new Date('2026-12-02T12:00:00.000Z');
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:token-1',
        familyId: 'fam-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        createdAt,
        expiresAt,
        revokedAt,
      },
      'sess-1',
    );
    updateMock.mockResolvedValue({ ...rawSession, revokedAt });

    await repository.save(session);

    expect(updateMock).toHaveBeenCalledWith({
      where: { id: 'sess-1' },
      data: { ...rawSession, revokedAt },
    });
  });

  it('revoga atomicamente apenas quando revokedAt é null e retorna true apenas se count === 1', async () => {
    const revokedAt = new Date('2026-12-02T12:00:00.000Z');
    updateManyMock.mockResolvedValueOnce({ count: 1 });

    const revoked = await repository.revokeIfActive('sess-1', revokedAt);

    expect(updateManyMock).toHaveBeenCalledWith({
      where: {
        id: 'sess-1',
        revokedAt: null,
      },
      data: {
        revokedAt,
      },
    });
    expect(revoked).toBe(true);

    updateManyMock.mockResolvedValueOnce({ count: 0 });
    const alreadyRevoked = await repository.revokeIfActive('sess-1', revokedAt);
    expect(alreadyRevoked).toBe(false);
  });

  it('IDN-SES-01: revoga todas as sessões ativas de uma família filtrando revokedAt: null para preservar trilha forense', async () => {
    const revokedAt = new Date('2026-12-02T12:00:00.000Z');
    updateManyMock.mockResolvedValue({ count: 3 });

    await repository.revokeAllByFamilyId('fam-1', revokedAt);

    expect(updateManyMock).toHaveBeenCalledWith({
      where: { familyId: 'fam-1', revokedAt: null },
      data: { revokedAt },
    });
  });

  it('IDN-DEL-01: revoga todas as sessões ativas de um usuário filtrando revokedAt: null', async () => {
    const revokedAt = new Date('2026-12-02T12:00:00.000Z');
    updateManyMock.mockResolvedValue({ count: 2 });

    await repository.revokeAllByUserId('user-1', revokedAt);

    expect(updateManyMock).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt },
    });
  });
});
