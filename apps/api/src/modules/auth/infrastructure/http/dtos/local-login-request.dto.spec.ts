import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LocalLoginRequestDto } from './local-login-request.dto';

describe('LocalLoginRequestDto', () => {
  it('valida payload válido nos limites exatos de senha (8 e 64 caracteres)', async () => {
    const minValid = plainToInstance(LocalLoginRequestDto, {
      email: 'castolo@thelegacy.gg',
      password: 'a'.repeat(8),
    });
    const maxValid = plainToInstance(LocalLoginRequestDto, {
      email: 'castolo@thelegacy.gg',
      password: 'a'.repeat(64),
    });

    expect(await validate(minValid)).toHaveLength(0);
    expect(await validate(maxValid)).toHaveLength(0);
  });

  it('normaliza email com trim + lowercase e aplica teto máximo de 254 caracteres', async () => {
    const normalized = plainToInstance(LocalLoginRequestDto, {
      email: '  CASTOLO@TheLegacy.GG  ',
      password: 'password123',
    });
    expect(normalized.email).toBe('castolo@thelegacy.gg');
    expect(await validate(normalized)).toHaveLength(0);

    const oversizedEmail = plainToInstance(LocalLoginRequestDto, {
      email: `${'a'.repeat(245)}@legacy.gg`, // 255 chars (> 254)
      password: 'password123',
    });
    const errors = await validate(oversizedEmail);
    expect(errors.some((error) => error.property === 'email')).toBe(true);
  });

  it.each([
    [
      'email inválido',
      { email: 'not-an-email', password: 'password123' },
      'email',
    ],
    ['email vazio', { email: '', password: 'password123' }, 'email'],
    [
      'senha com 7 caracteres',
      { email: 'a@b.com', password: 'a'.repeat(7) },
      'password',
    ],
    [
      'senha com 65 caracteres',
      { email: 'a@b.com', password: 'a'.repeat(65) },
      'password',
    ],
    ['senha vazia', { email: 'a@b.com', password: '' }, 'password'],
    ['senha não string', { email: 'a@b.com', password: 12345678 }, 'password'],
  ])('rejeita %s', async (_label, payload, expectedField) => {
    const dto = plainToInstance(LocalLoginRequestDto, payload);
    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.property === expectedField)).toBe(true);
  });
});
