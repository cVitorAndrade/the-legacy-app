import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { IdentityRepository } from 'src/modules/identity/domain/repositories/identity.repository';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { FindIdentityByProviderAndUserIdUseCase } from './find-identity-by-provider-and-user-id.use-case';

describe('FindIdentityByProviderAndUserIdUseCase', () => {
  const findByProviderAndUserIdMock = jest.fn<
    Promise<Identity | null>,
    [AuthProvider, string]
  >();
  const identityRepository: IdentityRepository = {
    create: jest.fn(),
    findByProviderAndProviderId: jest.fn(),
    findByProviderAndUserId: findByProviderAndUserIdMock,
  };

  const useCase = new FindIdentityByProviderAndUserIdUseCase(
    identityRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna identidade quando encontrada para o par provider e userId', async () => {
    const identity = new Identity(
      {
        userId: 'user-1',
        provider: AuthProvider.LOCAL,
        providerId: 'hash-password',
      },
      'identity-1',
    );
    findByProviderAndUserIdMock.mockResolvedValue(identity);

    const result = await useCase.execute({
      provider: AuthProvider.LOCAL,
      userId: 'user-1',
    });

    expect(findByProviderAndUserIdMock).toHaveBeenCalledWith(
      AuthProvider.LOCAL,
      'user-1',
    );
    expect(result).toBe(identity);
  });

  it('retorna null quando não existe identidade vinculada para o provedor e usuário', async () => {
    findByProviderAndUserIdMock.mockResolvedValue(null);

    const result = await useCase.execute({
      provider: AuthProvider.GOOGLE,
      userId: 'user-1',
    });

    expect(findByProviderAndUserIdMock).toHaveBeenCalledWith(
      AuthProvider.GOOGLE,
      'user-1',
    );
    expect(result).toBeNull();
  });
});
