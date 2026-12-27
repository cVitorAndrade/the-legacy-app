import { randomUUID } from 'crypto';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

// Regra: IDN-AUT-02 — espelha identities_password_hash_consistency_check (M3)
function assertValidPasswordHash(
  provider: AuthProvider,
  passwordHash: string | null,
): void {
  if (passwordHash === null) {
    return;
  }

  if (provider !== AuthProvider.LOCAL) {
    throw new DomainError(
      'Apenas identidades locais podem armazenar hash de senha.',
      {
        code: 'INVALID_IDENTITY_PASSWORD_HASH',
      },
    );
  }

  if (passwordHash.trim().length === 0) {
    throw new DomainError(
      'O hash de senha da identidade não pode estar vazio.',
      {
        code: 'INVALID_IDENTITY_PASSWORD_HASH',
      },
    );
  }
}

interface IdentityProps {
  userId: string;
  provider: AuthProvider;
  providerId: string;
  passwordHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Identity {
  private _id: string;
  private props: IdentityProps;

  constructor(
    props: Replace<
      IdentityProps,
      { passwordHash?: string | null; createdAt?: Date; updatedAt?: Date }
    >,
    id?: string,
  ) {
    const passwordHash = props.passwordHash ?? null;
    assertValidPasswordHash(props.provider, passwordHash);

    this._id = id ?? randomUUID();
    this.props = {
      ...props,
      passwordHash,
      createdAt: props.createdAt ?? new Date(),
      updatedAt: props.updatedAt ?? new Date(),
    };
  }

  get id(): string {
    return this._id;
  }

  set id(id: string) {
    this._id = id;
  }

  get userId(): string {
    return this.props.userId;
  }

  set userId(userId: string) {
    this.props.userId = userId;
  }

  get provider(): AuthProvider {
    return this.props.provider;
  }

  set provider(provider: AuthProvider) {
    assertValidPasswordHash(provider, this.props.passwordHash);
    this.props.provider = provider;
  }

  get providerId(): string {
    return this.props.providerId;
  }

  set providerId(providerId: string) {
    this.props.providerId = providerId;
  }

  get passwordHash(): string | null {
    return this.props.passwordHash;
  }

  set passwordHash(passwordHash: string | null) {
    assertValidPasswordHash(this.props.provider, passwordHash);
    this.props.passwordHash = passwordHash;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  set createdAt(createdAt: Date) {
    this.props.createdAt = createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  set updatedAt(updatedAt: Date) {
    this.props.updatedAt = updatedAt;
  }
}
