import { Identity as PrismaIdentity } from '@repo/database';
import { IdentityAlreadyInUseError } from 'src/modules/identity/application/errors/identity-already-in-use.error';
import { ProviderAlreadyLinked } from 'src/modules/identity/application/errors/provider-already-linked-error';
import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaIdentityRepository } from './prisma-identity.repository';

describe('PrismaIdentityRepository', () => {
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();

  const prismaService = {
    identity: {
      create: createMock,
      findUnique: findUniqueMock,
    },
  } as unknown as PrismaService;

  const repository = new PrismaIdentityRepository(prismaService);

  const createdAt = new Date('2026-04-01T10:00:00.000Z');
  const updatedAt = new Date('2026-04-01T11:00:00.000Z');

  const rawIdentity: PrismaIdentity = {
    id: 'identity-1',
    userId: 'user-1',
    provider: 'LOCAL',
    providerId: 'castolo@thelegacy.gg',
    passwordHash: '$argon2id$hash-local',
    createdAt,
    updatedAt,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persiste identidade convertida pelo mapper em prismaService.identity.create', async () => {
    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$hash-local',
        createdAt,
        updatedAt,
      },
      'identity-1',
    );
    createMock.mockResolvedValue(rawIdentity);

    await repository.create(identity);

    expect(createMock).toHaveBeenCalledWith({
      data: rawIdentity,
    });
  });

  it('traduz P2002 em provider+providerId para IdentityAlreadyInUseError e userId+provider para ProviderAlreadyLinked', async () => {
    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$hash-local',
        createdAt,
        updatedAt,
      },
      'identity-1',
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['provider', 'providerId'] },
    });
    await expect(repository.create(identity)).rejects.toBeInstanceOf(
      IdentityAlreadyInUseError,
    );

    createMock.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['userId', 'provider'] },
    });
    await expect(repository.create(identity)).rejects.toBeInstanceOf(
      ProviderAlreadyLinked,
    );
  });

  it('consulta pela chave composta provider_providerId e retorna entidade ou null', async () => {
    findUniqueMock.mockResolvedValueOnce(rawIdentity);
    const found = await repository.findByProviderAndProviderId(
      AuthProvider.LOCAL,
      'castolo@thelegacy.gg',
    );

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        provider_providerId: {
          provider: AuthProvider.LOCAL,
          providerId: 'castolo@thelegacy.gg',
        },
      },
    });
    expect(found).toBeInstanceOf(Identity);
    expect(found?.id).toBe('identity-1');
    expect(found?.passwordHash).toBe('$argon2id$hash-local');

    findUniqueMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByProviderAndProviderId(
      AuthProvider.GOOGLE,
      'missing',
    );
    expect(notFound).toBeNull();
  });

  it('consulta pela chave composta userId_provider e retorna entidade ou null', async () => {
    findUniqueMock.mockResolvedValueOnce(rawIdentity);
    const found = await repository.findByProviderAndUserId(
      AuthProvider.LOCAL,
      'user-1',
    );

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        userId_provider: {
          provider: AuthProvider.LOCAL,
          userId: 'user-1',
        },
      },
    });
    expect(found).toBeInstanceOf(Identity);
    expect(found?.userId).toBe('user-1');
    expect(found?.passwordHash).toBe('$argon2id$hash-local');

    findUniqueMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByProviderAndUserId(
      AuthProvider.DISCORD,
      'user-1',
    );
    expect(notFound).toBeNull();
  });
});
