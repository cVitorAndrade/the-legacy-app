import { User } from 'src/modules/user/domain/entities/user.entity';
import { UserRepository } from 'src/modules/user/domain/repositories/user.repository';
import { FindUserByIdUseCase } from './find-user-by-id.use-case';

describe('FindUserByIdUseCase', () => {
  const findByIdMock = jest.fn<Promise<User | null>, [string]>();
  const userRepository: UserRepository = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findByUsername: jest.fn(),
    findById: findByIdMock,
  };

  const useCase = new FindUserByIdUseCase(userRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna o usuário correspondente quando encontrado pelo id', async () => {
    const user = new User(
      {
        name: 'Minanda',
        email: 'minanda@thelegacy.gg',
        username: 'minanda',
        password: 'hashed-password',
      },
      'user-42',
    );
    findByIdMock.mockResolvedValue(user);

    const result = await useCase.execute({ id: 'user-42' });

    expect(findByIdMock).toHaveBeenCalledWith('user-42');
    expect(result).toBe(user);
  });

  it('retorna null quando não existe usuário para o id informado', async () => {
    findByIdMock.mockResolvedValue(null);

    const result = await useCase.execute({ id: 'missing-id' });

    expect(findByIdMock).toHaveBeenCalledWith('missing-id');
    expect(result).toBeNull();
  });
});
