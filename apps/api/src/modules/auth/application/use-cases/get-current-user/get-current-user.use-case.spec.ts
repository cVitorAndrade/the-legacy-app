import { InactiveUserError } from 'src/modules/auth/application/errors/inactive-user.error';
import { FindUserByIdUseCase } from 'src/modules/user/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRole } from 'src/modules/user/domain/enums/user-role.enum';
import { UserStatus } from 'src/modules/user/domain/enums/user-status.enum';
import { GetCurrentUserUseCase } from './get-current-user.use-case';

describe('GetCurrentUserUseCase', () => {
  const findUserByIdExecuteMock = jest.fn();
  const findUserByIdUseCase = {
    execute: findUserByIdExecuteMock,
  } as unknown as FindUserByIdUseCase;

  const useCase = new GetCurrentUserUseCase(findUserByIdUseCase);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('IDN-AUT-02: retorna projeção segura do usuário ativo sem expor campos sensíveis', async () => {
    findUserByIdExecuteMock.mockResolvedValue(
      new User(
        {
          email: 'castolo@thelegacy.gg',
          name: 'Castolo Atualizado',
          username: 'castolo',
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE,
        },
        'user-1',
      ),
    );

    const result = await useCase.execute({ userId: 'user-1' });

    expect(findUserByIdExecuteMock).toHaveBeenCalledWith({ id: 'user-1' });
    expect(result).toEqual({
      user: {
        id: 'user-1',
        email: 'castolo@thelegacy.gg',
        name: 'Castolo Atualizado',
        username: 'castolo',
        role: UserRole.ADMIN,
      },
    });
    expect('password' in result.user).toBe(false);
    expect('passwordHash' in result.user).toBe(false);
    expect('sessionId' in result.user).toBe(false);
  });

  it.each([
    ['usuário inexistente', null],
    [
      'conta SUSPENDED',
      new User(
        {
          email: 'castolo@thelegacy.gg',
          name: 'Castolo',
          username: 'castolo',
          status: UserStatus.SUSPENDED,
        },
        'user-1',
      ),
    ],
    [
      'conta DELETED',
      new User(
        {
          email: 'castolo@thelegacy.gg',
          name: 'Castolo',
          username: 'castolo',
          status: UserStatus.DELETED,
        },
        'user-1',
      ),
    ],
  ])(
    'IDN-DEL-01: rejeita %s lançando InactiveUserError',
    async (_label, user) => {
      findUserByIdExecuteMock.mockResolvedValue(user);

      await expect(
        useCase.execute({ userId: 'user-1' }),
      ).rejects.toBeInstanceOf(InactiveUserError);
    },
  );
});
