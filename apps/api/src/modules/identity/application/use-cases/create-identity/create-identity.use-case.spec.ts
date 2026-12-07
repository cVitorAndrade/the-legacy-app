import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { IdentityRepository } from 'src/modules/identity/domain/repositories/identity.repository';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { IndetityAlreadyInUseError } from '../../errors/identity-already-in-use.error';
import { ProviderAlreadyLinked } from '../../errors/provider-already-linked-error';
import { CreateIdentityUseCase } from './create-identity.use-case';

describe('CreateIdentityUseCase', () => {
  const createMock = jest.fn<Promise<void>, [Identity]>();
  const findByProviderAndProviderIdMock = jest.fn<
    Promise<Identity | null>,
    [AuthProvider, string]
  >();
  const findByProviderAndUserIdMock = jest.fn<
    Promise<Identity | null>,
    [AuthProvider, string]
  >();

  const identityRepository: IdentityRepository = {
    create: createMock,
    findByProviderAndProviderId: findByProviderAndProviderIdMock,
    findByProviderAndUserId: findByProviderAndUserIdMock,
  };

  const useCase = new CreateIdentityUseCase(identityRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([AuthProvider.LOCAL, AuthProvider.GOOGLE, AuthProvider.DISCORD])(
    'cria e persiste identidade para o provedor %s quando não há conflito',
    async (provider) => {
      findByProviderAndProviderIdMock.mockResolvedValue(null);
      findByProviderAndUserIdMock.mockResolvedValue(null);
      createMock.mockResolvedValue(undefined);

      const created = await useCase.execute({
        userId: 'user-1',
        provider,
        providerId: `${provider.toLowerCase()}-external-id`,
      });

      expect(findByProviderAndProviderIdMock).toHaveBeenCalledWith(
        provider,
        `${provider.toLowerCase()}-external-id`,
      );
      expect(findByProviderAndUserIdMock).toHaveBeenCalledWith(
        provider,
        'user-1',
      );
      expect(createMock).toHaveBeenCalledTimes(1);
      expect(createMock.mock.calls[0][0]).toBe(created);
      expect(created.userId).toBe('user-1');
      expect(created.provider).toBe(provider);
      expect(created.providerId).toBe(`${provider.toLowerCase()}-external-id`);
    },
  );

  it('lança IndetityAlreadyInUseError (CONFLICT) quando o par provider+providerId já está em uso', async () => {
    const existing = new Identity(
      {
        userId: 'other-user',
        provider: AuthProvider.GOOGLE,
        providerId: 'google-123',
      },
      'id-existing',
    );
    findByProviderAndProviderIdMock.mockResolvedValue(existing);

    const caught: unknown = await useCase
      .execute({
        userId: 'user-1',
        provider: AuthProvider.GOOGLE,
        providerId: 'google-123',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(IndetityAlreadyInUseError);
    expect(caught).toMatchObject({
      code: 'IDENTITY_ALREADY_IN_USE',
      kind: 'CONFLICT',
      message: 'Esta conta do GOOGLE já está em uso por outro usuário.',
    });

    expect(findByProviderAndUserIdMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('lança ProviderAlreadyLinked (CONFLICT) quando o usuário já vinculou o mesmo provedor', async () => {
    const existing = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.DISCORD,
        providerId: 'discord-old',
      },
      'id-existing',
    );
    findByProviderAndProviderIdMock.mockResolvedValue(null);
    findByProviderAndUserIdMock.mockResolvedValue(existing);

    const caught: unknown = await useCase
      .execute({
        userId: 'user-1',
        provider: AuthProvider.DISCORD,
        providerId: 'discord-new',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(ProviderAlreadyLinked);
    expect(caught).toMatchObject({
      code: 'PROVIDER_ALREADY_LINKED',
      kind: 'CONFLICT',
      message: 'Você já possui uma conta via DISCORD vinculada a este perfil.',
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it('propaga erro de persistência quando o repositório falha ao salvar', async () => {
    findByProviderAndProviderIdMock.mockResolvedValue(null);
    findByProviderAndUserIdMock.mockResolvedValue(null);
    createMock.mockRejectedValue(new Error('unique constraint failed'));

    await expect(
      useCase.execute({
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'hash-1',
      }),
    ).rejects.toThrow('unique constraint failed');
  });
});
