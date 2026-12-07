import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { HasheProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { EmailAlreadyInUseError } from '../../errors/email-already-in-use.error';
import { UsernameAlreadyInUse } from '../../errors/username-already-in-use.error';
import { CreateUserUseCase } from './create-user.use-case';

describe('CreateUserUseCase', () => {
  const createMock = jest.fn<Promise<void>, [User]>();
  const findByEmailMock = jest.fn<Promise<User | null>, [string]>();
  const findByUsernameMock = jest.fn<Promise<User | null>, [string]>();
  const findByIdMock = jest.fn<Promise<User | null>, [string]>();

  const userRepository: UserRepository = {
    create: createMock,
    findByEmail: findByEmailMock,
    findByUsername: findByUsernameMock,
    findById: findByIdMock,
  };

  const hashMock = jest.fn<Promise<string>, [string]>();
  const hashProvider: HasheProvider = {
    hash: hashMock,
    compare: jest.fn(),
  };

  const useCase = new CreateUserUseCase(userRepository, hashProvider);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('cria usuário com senha hasheada (nunca em texto puro) e persiste no repositório', async () => {
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(null);
    hashMock.mockResolvedValue('argon2-hash-secreto');
    createMock.mockResolvedValue(undefined);

    const createdUser = await useCase.execute({
      name: 'Castolo',
      email: 'castolo@thelegacy.gg',
      username: 'castolo',
      password: 'plain-password-123',
    });

    expect(findByEmailMock).toHaveBeenCalledWith('castolo@thelegacy.gg');
    expect(findByUsernameMock).toHaveBeenCalledWith('castolo');
    expect(hashMock).toHaveBeenCalledWith('plain-password-123');
    expect(createMock).toHaveBeenCalledTimes(1);

    const persistedUser = createMock.mock.calls[0][0];
    expect(persistedUser).toBe(createdUser);
    expect(createdUser.name).toBe('Castolo');
    expect(createdUser.email).toBe('castolo@thelegacy.gg');
    expect(createdUser.username).toBe('castolo');
    expect(createdUser.password).toBe('argon2-hash-secreto');
    expect(createdUser.password).not.toBe('plain-password-123');
    expect(createdUser.role).toBe(UserRole.USER);
    expect(createdUser.status).toBe(UserStatus.ACTIVE);
  });

  it('lança EmailAlreadyInUseError (CONFLICT) e interrompe fluxo quando email já existe', async () => {
    const existingUser = new User(
      {
        name: 'Outro',
        email: 'castolo@thelegacy.gg',
        username: 'outro',
        password: 'existing-hash',
      },
      'user-existing',
    );
    findByEmailMock.mockResolvedValue(existingUser);

    const caught: unknown = await useCase
      .execute({
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'plain-password-123',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(EmailAlreadyInUseError);
    expect(caught).toMatchObject({
      code: 'EMAIL_ALREADY_IN_USE',
      kind: 'CONFLICT',
      message: 'O email: castolo@thelegacy.gg já está em uso.',
    });

    expect(findByUsernameMock).not.toHaveBeenCalled();
    expect(hashMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('lança UsernameAlreadyInUse (CONFLICT) sem hashear ou persistir quando username já existe', async () => {
    const existingUser = new User(
      {
        name: 'Outro',
        email: 'outro@thelegacy.gg',
        username: 'castolo',
        password: 'existing-hash',
      },
      'user-existing',
    );
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(existingUser);

    const caught: unknown = await useCase
      .execute({
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'plain-password-123',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(UsernameAlreadyInUse);
    expect(caught).toMatchObject({
      code: 'USERNAME_ALREADY_IN_USE',
      kind: 'CONFLICT',
      message: 'O username: castolo já está em uso.',
    });

    expect(hashMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('propaga falha do hashProvider sem tentar persistir usuário no repositório', async () => {
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(null);
    hashMock.mockRejectedValue(new Error('argon2 failure'));

    await expect(
      useCase.execute({
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'plain-password-123',
      }),
    ).rejects.toThrow('argon2 failure');

    expect(createMock).not.toHaveBeenCalled();
  });
});
