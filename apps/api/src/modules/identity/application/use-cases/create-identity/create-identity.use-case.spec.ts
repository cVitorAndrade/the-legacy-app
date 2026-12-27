import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { IdentityRepository } from 'src/modules/identity/domain/repositories/identity.repository';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { IdentityAlreadyInUseError } from '../../errors/identity-already-in-use.error';
import { ProviderAlreadyLinked } from '../../errors/provider-already-linked-error';
import { CreateIdentityUseCase } from './create-identity.use-case';

describe('CreateIdentityUseCase', () => {
  const fixedNow = new Date('2026-12-27T10:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const uuidMock = jest.fn().mockReturnValue('identity-uuid-fixed');
  const random: Random = {
    next: jest.fn(),
    nextInt: jest.fn(),
    uuid: uuidMock,
    createSeeded: jest.fn(),
  };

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

  const useCase = new CreateIdentityUseCase(identityRepository, clock, random);

  beforeEach(() => {
    jest.clearAllMocks();
    uuidMock.mockReturnValue('identity-uuid-fixed');
  });

  it('IDN-AUT-02: cria identidade LOCAL normalizando providerId para lowercase e exigindo passwordHash dedicado', async () => {
    findByProviderAndProviderIdMock.mockResolvedValue(null);
    findByProviderAndUserIdMock.mockResolvedValue(null);
    createMock.mockResolvedValue(undefined);

    const created = await useCase.execute({
      userId: 'user-1',
      provider: AuthProvider.LOCAL,
      providerId: '  Castolo@TheLegacy.GG  ',
      passwordHash: '$argon2id$hash-1',
    });

    expect(findByProviderAndProviderIdMock).toHaveBeenCalledWith(
      AuthProvider.LOCAL,
      'castolo@thelegacy.gg',
    );
    expect(created.id).toBe('identity-uuid-fixed');
    expect(created.providerId).toBe('castolo@thelegacy.gg');
    expect(created.passwordHash).toBe('$argon2id$hash-1');
    expect(created.createdAt).toBe(fixedNow);
    expect(created.updatedAt).toBe(fixedNow);
  });

  it('IDN-AUT-02: rejeita identidade LOCAL sem passwordHash válido', async () => {
    await expect(
      useCase.execute({
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'castolo@thelegacy.gg',
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(createMock).not.toHaveBeenCalled();
  });

  it.each([AuthProvider.GOOGLE, AuthProvider.DISCORD])(
    'cria e persiste identidade OAuth %s com passwordHash null',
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
      expect(created.passwordHash).toBeNull();
    },
  );

  it('lança IdentityAlreadyInUseError (CONFLICT) quando o par provider+providerId já está em uso', async () => {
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

    expect(caught).toBeInstanceOf(IdentityAlreadyInUseError);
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
        providerId: 'castolo@thelegacy.gg',
        passwordHash: '$argon2id$hash-1',
      }),
    ).rejects.toThrow('unique constraint failed');
  });
});
