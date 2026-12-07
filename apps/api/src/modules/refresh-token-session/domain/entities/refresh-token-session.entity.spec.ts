import { RefreshTokenSession } from './refresh-token-session.entity';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('RefreshTokenSession (Domain Entity)', () => {
  const expiresAt = new Date('2026-12-20T00:00:00.000Z');

  it('cria sessão com UUID v4 para id e familyId, revokedAt null e createdAt padrão', () => {
    const session = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'sha256-hash-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt,
    });

    expect(session.id).toMatch(UUID_V4_REGEX);
    expect(session.familyId).toMatch(UUID_V4_REGEX);
    expect(session.id).not.toBe(session.familyId);
    expect(session.userId).toBe('user-1');
    expect(session.tokenHash).toBe('sha256-hash-1');
    expect(session.device).toBe('Chrome');
    expect(session.ipAddress).toBe('127.0.0.1');
    expect(session.expiresAt).toBe(expiresAt);
    expect(session.revokedAt).toBeNull();
    expect(session.createdAt).toBeInstanceOf(Date);
  });

  it('reconstitui sessão preservando id, familyId, createdAt e revokedAt explícitos', () => {
    const createdAt = new Date('2026-12-01T10:00:00.000Z');
    const revokedAt = new Date('2026-12-05T15:00:00.000Z');

    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256-hash-2',
        familyId: 'family-fixed',
        device: 'Firefox',
        ipAddress: '10.0.0.1',
        createdAt,
        expiresAt,
        revokedAt,
      },
      'session-fixed-id',
    );

    expect(session.id).toBe('session-fixed-id');
    expect(session.familyId).toBe('family-fixed');
    expect(session.createdAt).toBe(createdAt);
    expect(session.revokedAt).toBe(revokedAt);
  });

  it('revoga sessão com timestamp determinístico e suporta fallback padrão em revoke()', () => {
    const session = new RefreshTokenSession({
      userId: 'user-1',
      tokenHash: 'sha256-hash-3',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      expiresAt,
    });

    const fixedRevokedAt = new Date('2026-12-10T12:00:00.000Z');
    session.revoke(fixedRevokedAt);
    expect(session.revokedAt).toBe(fixedRevokedAt);

    session.revokedAt = null;
    expect(session.revokedAt).toBeNull();

    session.revoke();
    expect(session.revokedAt).toBeInstanceOf(Date);
  });

  it('retorna política de revogação determinística em getRevocationPolicy()', () => {
    const fixedDate = new Date('2026-12-10T12:00:00.000Z');
    expect(RefreshTokenSession.getRevocationPolicy(fixedDate)).toEqual({
      revokedAt: fixedDate,
    });

    const defaultPolicy = RefreshTokenSession.getRevocationPolicy();
    expect(defaultPolicy.revokedAt).toBeInstanceOf(Date);
  });

  it('permite atualizar campos mutáveis via setters', () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256-hash-4',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        expiresAt,
      },
      'sess-1',
    );

    const newExpiresAt = new Date('2026-12-30T00:00:00.000Z');
    const newRevokedAt = new Date('2026-12-15T00:00:00.000Z');

    session.userId = 'user-2';
    session.device = 'Safari';
    session.ipAddress = '192.168.1.50';
    session.expiresAt = newExpiresAt;
    session.revokedAt = newRevokedAt;

    expect(session.userId).toBe('user-2');
    expect(session.device).toBe('Safari');
    expect(session.ipAddress).toBe('192.168.1.50');
    expect(session.expiresAt).toBe(newExpiresAt);
    expect(session.revokedAt).toBe(newRevokedAt);
  });
});
