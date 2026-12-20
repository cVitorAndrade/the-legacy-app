import { parseAuthenticatedAccessTokenClaims } from './parse-access-token-claims';

describe('parseAuthenticatedAccessTokenClaims (fonte-unica-de-regras)', () => {
  it('valida claims completos do JWT e faz trim dos campos válidos', () => {
    const parsed = parseAuthenticatedAccessTokenClaims({
      sub: ' u-1 ',
      email: ' tec@test.local ',
      name: ' Técnico 1 ',
      username: ' tec1 ',
      role: 'USER',
      sessionId: ' sess-1 ',
    });

    expect(parsed).toEqual({
      id: 'u-1',
      email: 'tec@test.local',
      name: 'Técnico 1',
      username: 'tec1',
      role: 'USER',
      sessionId: 'sess-1',
    });

    expect(
      parseAuthenticatedAccessTokenClaims({
        sub: 'u-2',
        email: 'admin@test.local',
        name: 'Admin',
        username: 'admin',
        role: 'ADMIN',
        sessionId: 'sess-2',
      })?.role,
    ).toBe('ADMIN');
  });

  it.each([
    ['payload null', null],
    ['payload undefined', undefined],
    [
      'sem sessionId',
      { sub: 'u-1', email: 'a@b.c', name: 'A', username: 'a', role: 'USER' },
    ],
    [
      'sem username',
      { sub: 'u-1', email: 'a@b.c', name: 'A', role: 'USER', sessionId: 's-1' },
    ],
    [
      'sem name',
      {
        sub: 'u-1',
        email: 'a@b.c',
        username: 'a',
        role: 'USER',
        sessionId: 's-1',
      },
    ],
    [
      'role inválida',
      {
        sub: 'u-1',
        email: 'a@b.c',
        name: 'A',
        username: 'a',
        role: 'SUPERADMIN',
        sessionId: 's-1',
      },
    ],
    [
      'sub em branco',
      {
        sub: '   ',
        email: 'a@b.c',
        name: 'A',
        username: 'a',
        role: 'USER',
        sessionId: 's-1',
      },
    ],
  ])('rejeita claims inválidos (%s)', (_label, input) => {
    expect(parseAuthenticatedAccessTokenClaims(input)).toBeNull();
  });
});
