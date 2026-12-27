import { RefreshTokenSession } from '../entities/refresh-token-session.entity';

export abstract class RefreshTokenSessionRepository {
  abstract create(refreshTokenSession: RefreshTokenSession): Promise<void>;
  abstract findByTokenHash(
    tokenHash: string,
  ): Promise<RefreshTokenSession | null>;
  abstract findById(id: string): Promise<RefreshTokenSession | null>;
  abstract save(refreshTokenSession: RefreshTokenSession): Promise<void>;
  abstract revokeIfActive(id: string, revokedAt: Date): Promise<boolean>;
  abstract revokeAllByFamilyId(
    familyId: string,
    revokedAt: Date,
  ): Promise<void>;
  abstract revokeAllByUserId(userId: string, revokedAt: Date): Promise<void>;
}
