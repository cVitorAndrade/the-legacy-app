import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LocalRegisterRequestDto } from './local-register-request.dto';

describe('LocalRegisterRequestDto', () => {
  it('valida payload válido nos limites exatos de name (4..100), username (4..64), email (<=254) e senha (8..64) e normaliza espaços/caixa', async () => {
    const minValid = plainToInstance(LocalRegisterRequestDto, {
      email: '  Castolo@TheLegacy.GG  ',
      name: '  João  ',
      username: '  u_1.a-2  ',
      password: 'a'.repeat(8),
    });
    const maxValid = plainToInstance(LocalRegisterRequestDto, {
      email: 'castolo@thelegacy.gg',
      name: 'N'.repeat(100),
      username: 'u'.repeat(64),
      password: 'p'.repeat(64),
    });

    expect(await validate(minValid)).toHaveLength(0);
    expect(minValid.email).toBe('castolo@thelegacy.gg');
    expect(minValid.name).toBe('João');
    expect(minValid.username).toBe('u_1.a-2');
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
      'email acima de 254 caracteres',
      {
        email: `${'a'.repeat(245)}@thelegacy.gg`,
        name: 'Castolo',
        username: 'castolo',
        password: 'password123',
      },
      'email',
    ],
    [
      'nome apenas espaços',
      {
        email: 'a@b.com',
        name: '      ',
        username: 'castolo',
        password: 'password123',
      },
      'name',
    ],
    [
      'nome com 3 caracteres',
      {
        email: 'a@b.com',
        name: 'Ana',
        username: 'castolo',
        password: 'password123',
      },
      'name',
    ],
    [
      'nome com 101 caracteres',
      {
        email: 'a@b.com',
        name: 'N'.repeat(101),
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
      'username com espaços ou caracteres inválidos',
      {
        email: 'a@b.com',
        name: 'Castolo',
        username: 'castolo 99!',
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
