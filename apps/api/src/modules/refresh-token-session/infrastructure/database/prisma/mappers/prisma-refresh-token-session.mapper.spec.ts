import { RefreshTokenSession as PrismaRefreshTokenSession } from '@repo/database';
import { RefreshTokenSession } from 'src/modules/refresh-token-session/domain/entities/refresh-token-session.entity';
import { PrismaRefreshTokenSessionMapper } from './prisma-refresh-token-session.mapper';

describe('PrismaRefreshTokenSessionMapper', () => {
  const createdAt = new Date('2026-12-01T10:00:00.000Z');
  const expiresAt = new Date('2026-12-08T10:00:00.000Z');
  const revokedAt = new Date('2026-12-03T18:00:00.000Z');

  it('converte sessão ativa (revokedAt null) em round-trip fiel', () => {
    const session = new RefreshTokenSession(
      {
        userId: 'user-1',
        tokenHash: 'sha256:active',
        familyId: 'fam-1',
        device: 'Chrome',
        ipAddress: '127.0.0.1',
        createdAt,
        expiresAt,
        revokedAt: null,
      },
      'sess-1',
    );

    const persistence = PrismaRefreshTokenSessionMapper.toPersistence(session);
    expect(persistence).toEqual({
      id: 'sess-1',
      userId: 'user-1',
      tokenHash: 'sha256:active',
      familyId: 'fam-1',
      device: 'Chrome',
      ipAddress: '127.0.0.1',
      createdAt,
      expiresAt,
      revokedAt: null,
    });

    const restored = PrismaRefreshTokenSessionMapper.toDomain(persistence);
    expect(restored).toBeInstanceOf(RefreshTokenSession);
    expect(PrismaRefreshTokenSessionMapper.toPersistence(restored)).toEqual(
      persistence,
    );
  });

  it('reconstitui sessão revogada preservando revokedAt', () => {
    const raw: PrismaRefreshTokenSession = {
      id: 'sess-2',
      userId: 'user-1',
      tokenHash: 'sha256:revoked',
      familyId: 'fam-2',
      device: 'Firefox',
      ipAddress: '10.0.0.2',
      createdAt,
      expiresAt,
      revokedAt,
    };

    const domain = PrismaRefreshTokenSessionMapper.toDomain(raw);

    expect(domain.id).toBe('sess-2');
    expect(domain.revokedAt).toBe(revokedAt);
    expect(domain.familyId).toBe('fam-2');
  });
});
