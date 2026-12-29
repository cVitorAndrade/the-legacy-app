import { Injectable } from '@nestjs/common';
import { ActiveDraftSessionCheckerPort } from 'src/modules/federation/application/ports/active-draft-session-checker.port';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';

@Injectable()
export class PrismaActiveDraftSessionCheckerAdapter
  implements ActiveDraftSessionCheckerPort
{
  constructor(private readonly prismaService: PrismaService) {}

  async hasActiveDraftSession(
    federationId: string,
    seasonId: string,
  ): Promise<boolean> {
    const existing = await this.prismaService.draftSession.findFirst({
      where: {
        federationId,
        seasonId,
        status: { in: ['live', 'paused'] },
      },
      select: { id: true },
    });
    return existing !== null;
  }
}
