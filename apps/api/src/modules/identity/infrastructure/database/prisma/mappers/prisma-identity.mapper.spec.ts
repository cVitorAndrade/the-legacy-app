import { Identity } from 'src/modules/identity/domain/entities/identity.entity';
import { AuthProvider } from 'src/shared/domain/enums/auth-provider.enum';
import { PrismaIdentityMapper } from './prisma-identity.mapper';

describe('PrismaIdentityMapper', () => {
  const createdAt = new Date('2026-03-10T10:00:00.000Z');
  const updatedAt = new Date('2026-03-11T10:00:00.000Z');

  it.each([
    {
      provider: AuthProvider.LOCAL,
      providerId: 'castolo@thelegacy.gg',
      passwordHash: '$argon2id$v=19$hash-local',
    },
    {
      provider: AuthProvider.GOOGLE,
      providerId: 'ext-GOOGLE',
      passwordHash: null,
    },
    {
      provider: AuthProvider.DISCORD,
      providerId: 'ext-DISCORD',
      passwordHash: null,
    },
  ])(
    'realiza conversão round-trip fiel entre domínio e Prisma para o provedor $provider',
    ({ provider, providerId, passwordHash }) => {
      const entity = new Identity(
        {
          userId: 'user-1',
          provider,
          providerId,
          passwordHash,
          createdAt,
          updatedAt,
        },
        'identity-1',
      );

      const persistence = PrismaIdentityMapper.toPersistence(entity);
      expect(persistence).toEqual({
        id: 'identity-1',
        userId: 'user-1',
        provider,
        providerId,
        passwordHash,
        createdAt,
        updatedAt,
      });

      const restored = PrismaIdentityMapper.toDomain(persistence);
      expect(restored).toBeInstanceOf(Identity);
      expect(restored.passwordHash).toBe(passwordHash);
      expect(PrismaIdentityMapper.toPersistence(restored)).toEqual(persistence);
    },
  );
});
