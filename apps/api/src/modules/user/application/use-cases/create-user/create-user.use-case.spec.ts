import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { EmailAlreadyInUseError } from '../../errors/email-already-in-use.error';
import { UsernameAlreadyInUse } from '../../errors/username-already-in-use.error';
import { CreateUserUseCase } from './create-user.use-case';

describe('CreateUserUseCase', () => {
  const fixedNow = new Date('2026-12-27T10:00:00.000Z');
  const clock: Clock = {
    now: () => fixedNow,
    nowMs: () => fixedNow.getTime(),
  };

  const uuidMock = jest.fn().mockReturnValue('user-uuid-fixed');
  const random: Random = {
    next: jest.fn(),
    nextInt: jest.fn(),
    uuid: uuidMock,
    createSeeded: jest.fn(),
  };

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

  const useCase = new CreateUserUseCase(userRepository, clock, random);

  beforeEach(() => {
    jest.clearAllMocks();
    uuidMock.mockReturnValue('user-uuid-fixed');
  });

  it('normaliza email/name/username, injeta Clock/Random deterministicamente e persiste usuário sem password', async () => {
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(null);
    createMock.mockResolvedValue(undefined);

    const createdUser = await useCase.execute({
      name: '  Castolo Lenda  ',
      email: '  Castolo@TheLegacy.GG  ',
      username: '  Castolo_99  ',
    });

    expect(findByEmailMock).toHaveBeenCalledWith('castolo@thelegacy.gg');
    expect(findByUsernameMock).toHaveBeenCalledWith('Castolo_99');
    expect(createMock).toHaveBeenCalledTimes(1);

    const persistedUser = createMock.mock.calls[0][0];
    expect(persistedUser).toBe(createdUser);
    expect(createdUser.id).toBe('user-uuid-fixed');
    expect(createdUser.name).toBe('Castolo Lenda');
    expect(createdUser.email).toBe('castolo@thelegacy.gg');
    expect(createdUser.username).toBe('Castolo_99');
    expect(createdUser.role).toBe(UserRole.USER);
    expect(createdUser.status).toBe(UserStatus.ACTIVE);
    expect(createdUser.createdAt).toBe(fixedNow);
    expect(createdUser.updatedAt).toBe(fixedNow);
  });

  it('lança EmailAlreadyInUseError (CONFLICT) e interrompe fluxo quando email já existe', async () => {
    const existingUser = new User(
      {
        name: 'Outro',
        email: 'castolo@thelegacy.gg',
        username: 'outro',
      },
      'user-existing',
    );
    findByEmailMock.mockResolvedValue(existingUser);

    const caught: unknown = await useCase
      .execute({
        name: 'Castolo',
        email: 'CASTOLO@THELEGACY.GG',
        username: 'castolo',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(EmailAlreadyInUseError);
    expect(caught).toMatchObject({
      code: 'EMAIL_ALREADY_IN_USE',
      kind: 'CONFLICT',
      message: 'O email: castolo@thelegacy.gg já está em uso.',
    });

    expect(findByUsernameMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('lança UsernameAlreadyInUse (CONFLICT) quando username já existe', async () => {
    const existingUser = new User(
      {
        name: 'Outro',
        email: 'outro@thelegacy.gg',
        username: 'castolo',
      },
      'user-existing',
    );
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(existingUser);

    const caught: unknown = await useCase
      .execute({
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'Castolo',
      })
      .catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(UsernameAlreadyInUse);
    expect(caught).toMatchObject({
      code: 'USERNAME_ALREADY_IN_USE',
      kind: 'CONFLICT',
      message: 'O username: Castolo já está em uso.',
    });

    expect(createMock).not.toHaveBeenCalled();
  });

  it('propaga conflito P2002 traduzido pelo repositório em corrida paralela', async () => {
    findByEmailMock.mockResolvedValue(null);
    findByUsernameMock.mockResolvedValue(null);
    createMock.mockRejectedValue(
      new EmailAlreadyInUseError('castolo@thelegacy.gg'),
    );

    await expect(
      useCase.execute({
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyInUseError);
  });
});
