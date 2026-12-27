import { Injectable } from '@nestjs/common';
import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { IdentityRepository } from 'src/modules/identity/domain/repositories/identity.repository';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { IdentityAlreadyInUseError } from '../../errors/identity-already-in-use.error';
import { ProviderAlreadyLinked } from '../../errors/provider-already-linked-error';

interface CreateIdentityRequest {
  userId: string;
  provider: AuthProvider;
  providerId: string;
  passwordHash?: string | null;
}

@Injectable()
export class CreateIdentityUseCase {
  constructor(
    private readonly identityRepository: IdentityRepository,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(createIdentityRequest: CreateIdentityRequest) {
    const normalizedProviderId =
      createIdentityRequest.provider === AuthProvider.LOCAL
        ? createIdentityRequest.providerId.trim().toLowerCase()
        : createIdentityRequest.providerId.trim();

    const passwordHash = createIdentityRequest.passwordHash ?? null;

    // Regra: IDN-AUT-02 — identidade LOCAL exige passwordHash dedicado (sem guardar hash em providerId)
    if (
      createIdentityRequest.provider === AuthProvider.LOCAL &&
      (!passwordHash || passwordHash.trim().length === 0)
    ) {
      throw new DomainError(
        'Identidades locais exigem hash de senha obrigatório.',
        {
          code: 'INVALID_IDENTITY_PASSWORD_HASH',
        },
      );
    }

    const identityAlreadyInUse =
      await this.identityRepository.findByProviderAndProviderId(
        createIdentityRequest.provider,
        normalizedProviderId,
      );

    if (identityAlreadyInUse)
      throw new IdentityAlreadyInUseError(createIdentityRequest.provider);

    const providerAlreadyLinked =
      await this.identityRepository.findByProviderAndUserId(
        createIdentityRequest.provider,
        createIdentityRequest.userId,
      );

    if (providerAlreadyLinked)
      throw new ProviderAlreadyLinked(createIdentityRequest.provider);

    const now = this.clock.now();
    const identity = new Identity(
      {
        userId: createIdentityRequest.userId,
        provider: createIdentityRequest.provider,
        providerId: normalizedProviderId,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );
    await this.identityRepository.create(identity);

    return identity;
  }
}
