import jwt from 'jsonwebtoken';
import {
  DEFAULT_JWT_AUDIENCE,
  DEFAULT_JWT_ISSUER,
  JwtAdapter,
} from './jwt.adapter';

describe('JwtAdapter', () => {
  const adapter = new JwtAdapter();
  const secret = 'test-hs256-secret-key';

  it('assina e verifica payload JWT com algoritmo HS256 incluindo iss e aud padrão', () => {
    const token = adapter.sign({ sub: 'user-1', role: 'USER' }, secret, 300);

    const decoded = adapter.verify<{
      sub: string;
      role: string;
      exp: number;
      iss: string;
      aud: string;
    }>(token, secret);

    expect(decoded.sub).toBe('user-1');
    expect(decoded.role).toBe('USER');
    expect(decoded.iss).toBe(DEFAULT_JWT_ISSUER);
    expect(decoded.aud).toBe(DEFAULT_JWT_AUDIENCE);
    expect(typeof decoded.exp).toBe('number');
  });

  it('rejeita token sem iss/aud ou com iss/aud incompatível', () => {
    const tokenWithoutIssAud = jwt.sign({ sub: 'user-1' }, secret, {
      algorithm: 'HS256',
      expiresIn: 300,
    });
    expect(() => adapter.verify(tokenWithoutIssAud, secret)).toThrow();

    const wrongIssuerToken = adapter.sign({ sub: 'user-1' }, secret, 300, {
      issuer: 'other-issuer',
    });
    expect(() => adapter.verify(wrongIssuerToken, secret)).toThrow();

    const wrongAudienceToken = adapter.sign({ sub: 'user-1' }, secret, 300, {
      audience: 'other-audience',
    });
    expect(() => adapter.verify(wrongAudienceToken, secret)).toThrow();
  });

  it('rejeita token verificado com segredo incorreto ou assinatura adulterada', () => {
    const token = adapter.sign({ sub: 'user-1' }, secret, 300);

    expect(() => adapter.verify(token, 'wrong-secret')).toThrow();

    const [header, payload] = token.split('.');
    const tampered = `${header}.${payload}.invalid-signature`;
    expect(() => adapter.verify(tampered, secret)).toThrow();
  });

  it('rejeita token expirado', () => {
    const expiredToken = adapter.sign({ sub: 'user-1' }, secret, -10);

    expect(() => adapter.verify(expiredToken, secret)).toThrow();
  });

  it('rejeita token forjado com alg: none (proteção contra algorithm confusion)', () => {
    const unsignedHeader = Buffer.from(
      JSON.stringify({ alg: 'none', typ: 'JWT' }),
    ).toString('base64url');
    const unsignedPayload = Buffer.from(
      JSON.stringify({ sub: 'attacker', role: 'ADMIN' }),
    ).toString('base64url');
    const forgedToken = `${unsignedHeader}.${unsignedPayload}.`;

    expect(() => adapter.verify(forgedToken, secret)).toThrow();
  });
});
