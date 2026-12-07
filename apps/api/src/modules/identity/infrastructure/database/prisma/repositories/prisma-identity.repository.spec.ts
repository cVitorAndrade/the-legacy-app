import { Identity as PrismaIdentity } from '@repo/database';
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
    providerId: 'argon2-hash',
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
        providerId: 'argon2-hash',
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

  it('consulta pela chave composta provider_providerId e retorna entidade ou null', async () => {
    findUniqueMock.mockResolvedValueOnce(rawIdentity);
    const found = await repository.findByProviderAndProviderId(
      AuthProvider.LOCAL,
      'argon2-hash',
    );

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: {
        provider_providerId: {
          provider: AuthProvider.LOCAL,
          providerId: 'argon2-hash',
        },
      },
    });
    expect(found).toBeInstanceOf(Identity);
    expect(found?.id).toBe('identity-1');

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

    findUniqueMock.mockResolvedValueOnce(null);
    const notFound = await repository.findByProviderAndUserId(
      AuthProvider.DISCORD,
      'user-1',
    );
    expect(notFound).toBeNull();
  });
});
