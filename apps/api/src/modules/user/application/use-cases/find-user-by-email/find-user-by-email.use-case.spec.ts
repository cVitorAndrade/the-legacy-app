import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { FindUserByEmailUseCase } from './find-user-by-email.use-case';

describe('FindUserByEmailUseCase', () => {
  const findByEmailMock = jest.fn<Promise<User | null>, [string]>();
  const userRepository: UserRepository = {
    create: jest.fn(),
    findByEmail: findByEmailMock,
    findByUsername: jest.fn(),
    findById: jest.fn(),
  };

  const useCase = new FindUserByEmailUseCase(userRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna o usuário correspondente quando encontrado pelo email', async () => {
    const user = new User(
      {
        name: 'Castolo',
        email: 'castolo@thelegacy.gg',
        username: 'castolo',
        password: 'hashed-password',
      },
      'user-1',
    );
    findByEmailMock.mockResolvedValue(user);

    const result = await useCase.execute({ email: 'castolo@thelegacy.gg' });

    expect(findByEmailMock).toHaveBeenCalledWith('castolo@thelegacy.gg');
    expect(result).toBe(user);
  });

  it('retorna null quando não existe usuário para o email informado', async () => {
    findByEmailMock.mockResolvedValue(null);

    const result = await useCase.execute({ email: 'inexistente@thelegacy.gg' });

    expect(findByEmailMock).toHaveBeenCalledWith('inexistente@thelegacy.gg');
    expect(result).toBeNull();
  });
});
