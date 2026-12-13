import { User as PrismaUser } from '@repo/database';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { PrismaUserMapper } from './prisma-user.mapper';

describe('PrismaUserMapper', () => {
  const createdAt = new Date('2026-03-01T10:00:00.000Z');
  const updatedAt = new Date('2026-03-02T15:30:00.000Z');

  it('converte entidade User para modelo Prisma preservando todos os campos', () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'argon2-hash',
        avatarUrl: 'https://cdn.thelegacy.gg/castolo.png',
        role: UserRole.ADMIN,
        status: UserStatus.SUSPENDED,
        createdAt,
        updatedAt,
      },
      'user-1',
    );

    expect(PrismaUserMapper.toPersistence(user)).toEqual({
      id: 'user-1',
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'castolo',
      password: 'argon2-hash',
      avatarUrl: 'https://cdn.thelegacy.gg/castolo.png',
      role: UserRole.ADMIN,
      status: UserStatus.SUSPENDED,
      deletedAt: null,
      createdAt,
      updatedAt,
    });
  });

  it('reconstitui entidade User a partir de registro Prisma (incluindo avatarUrl null)', () => {
    const raw: PrismaUser = {
      id: 'user-2',
      email: 'minanda@thelegacy.gg',
      name: 'Minanda',
      username: 'minanda',
      password: 'argon2-hash-2',
      avatarUrl: null,
      role: 'USER',
      status: 'ACTIVE',
      deletedAt: null,
      createdAt,
      updatedAt,
    };

    const user = PrismaUserMapper.toDomain(raw);

    expect(user).toBeInstanceOf(User);
    expect(user.id).toBe('user-2');
    expect(user.email).toBe('minanda@thelegacy.gg');
    expect(user.name).toBe('Minanda');
    expect(user.username).toBe('minanda');
    expect(user.password).toBe('argon2-hash-2');
    expect(user.avatarUrl).toBeNull();
    expect(user.role).toBe(UserRole.USER);
    expect(user.status).toBe(UserStatus.ACTIVE);
    expect(user.createdAt).toBe(createdAt);
    expect(user.updatedAt).toBe(updatedAt);
  });

  it('IDN-DEL-01: preserva fidelidade completa em round-trip toPersistence -> toDomain incluindo soft-delete (deletedAt)', () => {
    const deletedAt = new Date('2026-03-05T12:00:00.000Z');
    const original = new User(
      {
        name: 'Ximelez',
        email: 'ximelez@thelegacy.gg',
        username: 'ximelez',
        password: 'argon2-hash-3',
        avatarUrl: 'https://cdn.thelegacy.gg/ximelez.png',
        role: UserRole.USER,
        status: UserStatus.DELETED,
        deletedAt,
        createdAt,
        updatedAt,
      },
      'user-3',
    );

    const restored = PrismaUserMapper.toDomain(
      PrismaUserMapper.toPersistence(original),
    );

    expect(PrismaUserMapper.toPersistence(restored)).toEqual(
      PrismaUserMapper.toPersistence(original),
    );
  });
});
