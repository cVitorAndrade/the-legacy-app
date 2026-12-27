import { User as PrismaUser } from '@repo/database';
import { EmailAlreadyInUseError } from 'src/modules/user/application/errors/email-already-in-use.error';
import { UsernameAlreadyInUse } from 'src/modules/user/application/errors/username-already-in-use.error';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaUserRepository } from './prisma-user.repository';

describe('PrismaUserRepository', () => {
  const createMock = jest.fn();
  const findFirstMock = jest.fn();
  const findUniqueMock = jest.fn();

  const prismaService = {
    user: {
      create: createMock,
      findFirst: findFirstMock,
      findUnique: findUniqueMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaUserRepository(prismaService);

  const createdAt = new Date('2026-04-01T10:00:00.000Z');
  const updatedAt = new Date('2026-04-01T11:00:00.000Z');

  const rawUser: PrismaUser = {
    id: 'user-1',
    name: 'Castolo',
    email: 'castolo@thelegacy.gg',
    username: 'castolo',
    avatarUrl: null,
    role: 'USER',
    status: 'ACTIVE',
    deletedAt: null,
    createdAt,
    updatedAt,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste usuário convertido pelo mapper em prismaService.user.create', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt,
        updatedAt,
      },
      'user-1',
    );
    createMock.mockResolvedValue(rawUser);

    await repository.create(user);

    expect(createMock).toHaveBeenCalledWith({
      data: rawUser,
    });
  });

  it('traduz conflito P2002 de email ou username (meta.target e driverAdapterError) para 409 tipado', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        createdAt,
        updatedAt,
      },
      'user-1',
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: {
        driverAdapterError: {
          cause: {
            constraint: { index: 'users_email_lower_key' },
          },
        },
      },
    });
    await expect(repository.create(user)).rejects.toBeInstanceOf(
      EmailAlreadyInUseError,
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['username'] },
    });
    await expect(repository.create(user)).rejects.toBeInstanceOf(
      UsernameAlreadyInUse,
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['other_col'] },
    });
    await expect(repository.create(user)).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('consulta findByEmail de forma case-insensitive e retorna entidade User ou null', async () => {
    findFirstMock.mockResolvedValueOnce(rawUser);
    const found = await repository.findByEmail('  Castolo@TheLegacy.GG ');

    expect(findFirstMock).toHaveBeenCalledWith({
      where: {
        email: {
          equals: 'Castolo@TheLegacy.GG',
          mode: 'insensitive',
        },
      },
    });
    expect(found).toBeInstanceOf(User);
    expect(found?.id).toBe('user-1');

    findFirstMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByEmail('none@thelegacy.gg');
    expect(notFound).toBeNull();
  });

  it('consulta findByUsername de forma case-insensitive e retorna entidade User ou null', async () => {
    findFirstMock.mockResolvedValueOnce(rawUser);
    const found = await repository.findByUsername('  Castolo ');

    expect(findFirstMock).toHaveBeenCalledWith({
      where: {
        username: {
          equals: 'Castolo',
          mode: 'insensitive',
        },
      },
    });
    expect(found).toBeInstanceOf(User);
    expect(found?.username).toBe('castolo');

    findFirstMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByUsername('unknown');
    expect(notFound).toBeNull();
  });

  it('retorna entidade User em findById quando encontrado e null quando ausente', async () => {
    findUniqueMock.mockResolvedValueOnce(rawUser);
    const found = await repository.findById('user-1');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { id: 'user-1' },
    });
    expect(found).toBeInstanceOf(User);
    expect(found?.email).toBe('castolo@thelegacy.gg');

    findUniqueMock.mockResolvedValueOnce(null);
    const notFound = await repository.findById('missing');
    expect(notFound).toBeNull();
  });
});
