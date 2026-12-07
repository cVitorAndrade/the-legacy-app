import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LocalRegisterRequestDto } from './local-register-request.dto';

describe('LocalRegisterRequestDto', () => {
  it('valida payload válido nos limites exatos de username (4..64) e senha (8..64)', async () => {
    const minValid = plainToInstance(LocalRegisterRequestDto, {
      email: 'castolo@thelegacy.gg',
      name: 'Castolo',
      username: 'user',
      password: 'a'.repeat(8),
    });
    const maxValid = plainToInstance(LocalRegisterRequestDto, {
      email: 'castolo@thelegacy.gg',
      name: 'Castolo Lenda',
      username: 'u'.repeat(64),
      password: 'p'.repeat(64),
    });

    expect(await validate(minValid)).toHaveLength(0);
    expect(await validate(maxValid)).toHaveLength(0);
  });

  it.each([
    [
      'email inválido',
      {
        email: 'invalido',
        name: 'Castolo',
        username: 'castolo',
        password: 'password123',
      },
      'email',
    ],
    [
      'nome vazio',
      {
        email: 'a@b.com',
        name: '',
        username: 'castolo',
        password: 'password123',
      },
      'name',
    ],
    [
      'username com 3 caracteres',
      {
        email: 'a@b.com',
        name: 'Castolo',
        username: 'abc',
        password: 'password123',
      },
      'username',
    ],
    [
      'username com 65 caracteres',
      {
        email: 'a@b.com',
        name: 'Castolo',
        username: 'u'.repeat(65),
        password: 'password123',
      },
      'username',
    ],
    [
      'senha com 7 caracteres',
      {
        email: 'a@b.com',
        name: 'Castolo',
        username: 'castolo',
        password: 'p'.repeat(7),
      },
      'password',
    ],
    [
      'senha com 65 caracteres',
      {
        email: 'a@b.com',
        name: 'Castolo',
        username: 'castolo',
        password: 'p'.repeat(65),
      },
      'password',
    ],
  ])('rejeita %s', async (_label, payload, expectedField) => {
    const dto = plainToInstance(LocalRegisterRequestDto, payload);
    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.property === expectedField)).toBe(true);
  });
});
