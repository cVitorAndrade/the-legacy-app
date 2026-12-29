import { Injectable } from '@nestjs/common';
import { Prisma } from '@repo/database';
import { ClubDrawError } from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaFederationOnboardingMapper } from '../mappers/prisma-federation-onboarding.mapper';

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

@Injectable()
export class PrismaClubDrawSessionRepository
  implements ClubDrawSessionRepository
{
  constructor(private readonly prismaService: PrismaService) {}

  async createSession(session: ClubDrawSession): Promise<void> {
    try {
      await this.prismaService.clubDrawSession.create({
        data: PrismaFederationOnboardingMapper.toDrawSessionPersistence(
          session,
        ),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'Já existe uma sessão de lobby ativa para esta temporada.',
          'CONFLICT',
        );
      }
      throw error;
    }
  }

  async updateSession(session: ClubDrawSession): Promise<boolean> {
    // Regra: FED-MEM-05 — atualização condicional exige sessão ainda em lobby
    const result = await this.prismaService.clubDrawSession.updateMany({
      where: {
        id: session.id,
        federationId: session.federationId,
        status: 'lobby',
      },
      data: {
        drawMode: session.drawMode,
        seed: session.seed,
        serverNonce: session.serverNonce,
        fingerprint: session.fingerprint,
        respectDivisions: session.respectDivisions,
        status: session.status,
        pairsJson: session.pairs as unknown as Prisma.InputJsonValue,
        unassignedClubIdsJson:
          session.unassignedClubIds as unknown as Prisma.InputJsonValue,
        unassignedMemberIdsJson:
          session.unassignedMemberIds as unknown as Prisma.InputJsonValue,
        executedByUserId: session.executedByUserId,
        executedAt: session.executedAt,
        updatedAt: session.updatedAt,
      },
    });
    return result.count === 1;
  }

  async lockSessionForUpdate(
    federationId: string,
    sessionId: string,
  ): Promise<ClubDrawSession | null> {
    // Regra: FED-MEM-05 — lock pessimista FOR UPDATE na linha da sessão dentro da transação ativa
    await this.prismaService.$queryRaw`
      SELECT id FROM club_draw_sessions
      WHERE id = ${sessionId} AND "federationId" = ${federationId}
      FOR UPDATE
    `;
    const raw = await this.prismaService.clubDrawSession.findFirst({
      where: {
        id: sessionId,
        federationId,
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toDrawSessionDomain(raw);
  }

  async findLatestBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubDrawSession | null> {
    const raw = await this.prismaService.clubDrawSession.findFirst({
      where: { federationId, seasonId },
      orderBy: [{ roundNumber: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toDrawSessionDomain(raw);
  }

  async findLobbyBySeason(
    federationId: string,
    seasonId: string,
  ): Promise<ClubDrawSession | null> {
    const raw = await this.prismaService.clubDrawSession.findFirst({
      where: {
        federationId,
        seasonId,
        status: 'lobby',
      },
    });
    if (!raw) return null;
    return PrismaFederationOnboardingMapper.toDrawSessionDomain(raw);
  }

  async listCheckins(
    federationId: string,
    sessionId: string,
  ): Promise<ClubDrawCheckin[]> {
    const rows = await this.prismaService.clubDrawCheckin.findMany({
      where: { federationId, sessionId },
      orderBy: [{ checkedInAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) =>
      PrismaFederationOnboardingMapper.toDrawCheckinDomain(row),
    );
  }

  async addCheckin(checkin: ClubDrawCheckin): Promise<void> {
    try {
      await this.prismaService.clubDrawCheckin.create({
        data: PrismaFederationOnboardingMapper.toDrawCheckinPersistence(
          checkin,
        ),
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        // Idempotente se já tiver check-in
        return;
      }
      throw error;
    }
  }

  async removeCheckin(
    federationId: string,
    sessionId: string,
    memberId: string,
  ): Promise<boolean> {
    const result = await this.prismaService.clubDrawCheckin.deleteMany({
      where: {
        federationId,
        sessionId,
        memberId,
      },
    });
    return result.count > 0;
  }
}
