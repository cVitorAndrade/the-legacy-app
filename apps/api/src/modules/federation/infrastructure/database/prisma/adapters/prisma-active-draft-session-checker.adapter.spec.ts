import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { PrismaActiveDraftSessionCheckerAdapter } from './prisma-active-draft-session-checker.adapter';

describe('PrismaActiveDraftSessionCheckerAdapter (FED-MEM-03, FED-MEM-05, FED-MEM-10)', () => {
  it('PLT-TEN-01 / A12-04: consulta draft_sessions escopado por federationId e seasonId para status IN (live, paused)', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'draft-1' })
      .mockResolvedValueOnce(null);
    const prisma = {
      draftSession: { findFirst },
    } as unknown as PrismaService;
    const adapter = new PrismaActiveDraftSessionCheckerAdapter(prisma);

    expect(await adapter.hasActiveDraftSession('fed-1', 'season-1')).toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        federationId: 'fed-1',
        seasonId: 'season-1',
        status: { in: ['live', 'paused'] },
      },
      select: { id: true },
    });

    expect(await adapter.hasActiveDraftSession('fed-1', 'season-1')).toBe(
      false,
    );
  });
});
