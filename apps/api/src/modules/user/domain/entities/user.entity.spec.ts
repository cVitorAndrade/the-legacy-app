import { User } from './user.entity';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('User (Domain Entity)', () => {
  it('IDN-AUT-02: cria usuário sem campo password com valores padrão (UUID v4, role USER, status ACTIVE, avatarUrl null e timestamps)', () => {
    const user = new User({
      name: 'Castolo',
      email: 'castolo@thelegacy.gg',
      username: 'castolo',
    });

    expect(user.id).toMatch(UUID_V4_REGEX);
    expect(user.name).toBe('Castolo');
    expect(user.email).toBe('castolo@thelegacy.gg');
    expect(user.username).toBe('castolo');
    expect('password' in user).toBe(false);
    expect(user.role).toBe(UserRole.USER);
    expect(user.status).toBe(UserStatus.ACTIVE);
    expect(user.avatarUrl).toBeNull();
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('gera ids distintos para instâncias diferentes sem id explícito', () => {
    const first = new User({
      name: 'Castolo',
      email: 'castolo@thelegacy.gg',
      username: 'castolo',
    });
    const second = new User({
      name: 'Minanda',
      email: 'minanda@thelegacy.gg',
      username: 'minanda',
    });

    expect(first.id).not.toBe(second.id);
  });

  it('reconstitui usuário preservando id, role, status, avatarUrl e timestamps explícitos', () => {
    const createdAt = new Date('2026-01-10T10:00:00.000Z');
    const updatedAt = new Date('2026-01-11T12:30:00.000Z');

    const user = new User(
      {
        name: 'Admin Master',
        email: 'admin@thelegacy.gg',
        username: 'adminmaster',
        role: UserRole.ADMIN,
        status: UserStatus.SUSPENDED,
        avatarUrl: 'https://cdn.thelegacy.gg/avatars/admin.png',
        createdAt,
        updatedAt,
      },
      'user-fixed-id',
    );

    expect(user.id).toBe('user-fixed-id');
    expect(user.role).toBe(UserRole.ADMIN);
    expect(user.status).toBe(UserStatus.SUSPENDED);
    expect(user.avatarUrl).toBe('https://cdn.thelegacy.gg/avatars/admin.png');
    expect(user.createdAt).toBe(createdAt);
    expect(user.updatedAt).toBe(updatedAt);
  });

  it('permite atualizar propriedades mutáveis via setters sem alterar id nem username', () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
      },
      'user-1',
    );

    const newCreatedAt = new Date('2026-02-01T00:00:00.000Z');
    const newUpdatedAt = new Date('2026-02-02T00:00:00.000Z');

    user.name = 'Castolo Lenda';
    user.email = 'lenda@thelegacy.gg';
    user.role = UserRole.ADMIN;
    user.status = UserStatus.DELETED;
    user.avatarUrl = 'https://cdn.thelegacy.gg/avatars/castolo.png';
    user.createdAt = newCreatedAt;
    user.updatedAt = newUpdatedAt;

    expect(user.id).toBe('user-1');
    expect(user.username).toBe('castolo');
    expect(user.name).toBe('Castolo Lenda');
    expect(user.email).toBe('lenda@thelegacy.gg');
    expect(user.role).toBe(UserRole.ADMIN);
    expect(user.status).toBe(UserStatus.DELETED);
    expect(user.avatarUrl).toBe('https://cdn.thelegacy.gg/avatars/castolo.png');
    expect(user.createdAt).toBe(newCreatedAt);
    expect(user.updatedAt).toBe(newUpdatedAt);

    user.avatarUrl = null;
    expect(user.avatarUrl).toBeNull();
  });
});
