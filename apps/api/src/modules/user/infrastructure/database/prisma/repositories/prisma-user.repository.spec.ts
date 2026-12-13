import { User as PrismaUser } from '@repo/database';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaUserRepository } from './prisma-user.repository';

describe('PrismaUserRepository', () => {
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();

  const prismaService = {
    user: {
      create: createMock,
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
    password: 'hashed-password',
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
        password: 'hashed-password',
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

  it('retorna entidade User em findByEmail quando encontrado e null quando ausente', async () => {
    findUniqueMock.mockResolvedValueOnce(rawUser);
    const found = await repository.findByEmail('castolo@thelegacy.gg');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { email: 'castolo@thelegacy.gg' },
    });
    expect(found).toBeInstanceOf(User);
    expect(found?.id).toBe('user-1');

    findUniqueMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByEmail('none@thelegacy.gg');
    expect(notFound).toBeNull();
  });

  it('retorna entidade User em findByUsername quando encontrado e null quando ausente', async () => {
    findUniqueMock.mockResolvedValueOnce(rawUser);
    const found = await repository.findByUsername('castolo');

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { username: 'castolo' },
    });
    expect(found).toBeInstanceOf(User);
    expect(found?.username).toBe('castolo');

    findUniqueMock.mockResolvedValueOnce(null);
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
