import { ClubManagerTenureRepository } from 'src/modules/club/domain/repositories/club-manager-tenure.repository';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import {
  CloseClubManagerTenureUseCase,
  OpenClubManagerTenureUseCase,
} from './manage-club-tenure.use-case';

describe('OpenClubManagerTenureUseCase & CloseClubManagerTenureUseCase', () => {
  const now = new Date('2026-12-14T00:00:00.000Z');
  const create = jest.fn();
  const closeActiveByMember = jest.fn();
  const closeActiveByClub = jest.fn();

  const repo = {
    create,
    closeActiveByClub,
    closeActiveByMember,
    findActiveByClub: jest.fn(),
    findActiveByMember: jest.fn(),
    findHistoryByClub: jest.fn(),
    findHistoryByMember: jest.fn(),
  } as ClubManagerTenureRepository;

  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };
  const random: Random = {
    uuid: () => 'tenure-uuid-1',
    next: () => 0,
    nextInt: (min) => min,
    createSeeded: jest.fn(),
  };

  const openUseCase = new OpenClubManagerTenureUseCase(repo, clock, random);
  const closeUseCase = new CloseClubManagerTenureUseCase(repo, clock);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FED-MEM-11: abre mandato de técnico com startedAt determinístico e bindingOrigin válido', async () => {
    create.mockResolvedValueOnce(undefined);

    const res = await openUseCase.execute({
      federationId: 'fed-1',
      clubId: 'club-1',
      memberId: 'mem-1',
      startedSeasonId: 'season-1',
      bindingOrigin: 'club_invite',
    });

    expect(res).toEqual({ id: 'tenure-uuid-1', startedAt: now });
    expect(create).toHaveBeenCalledTimes(1);
    const createCalls = create.mock.calls as Array<
      [{ clubId: string; bindingOrigin: string }]
    >;
    const createdTenure = createCalls[0]?.[0];
    expect(createdTenure?.clubId).toBe('club-1');
    expect(createdTenure?.bindingOrigin).toBe('club_invite');
  });

  it('FED-MEM-11: encerra mandato ativo por memberId e por clubId com endReason auditável', async () => {
    closeActiveByMember.mockResolvedValueOnce(1);
    closeActiveByClub.mockResolvedValueOnce(1);

    const byMember = await closeUseCase.closeByMember({
      federationId: 'fed-1',
      memberId: 'mem-1',
      endedSeasonId: 'season-1',
      endReason: 'club_change_approved',
    });
    const byClub = await closeUseCase.closeByClub({
      federationId: 'fed-1',
      clubId: 'club-1',
      endedSeasonId: null,
      endReason: 'admin_unassigned',
    });

    expect(byMember).toBe(1);
    expect(byClub).toBe(1);
    expect(closeActiveByMember).toHaveBeenCalledWith({
      federationId: 'fed-1',
      memberId: 'mem-1',
      endedAt: now,
      endedSeasonId: 'season-1',
      endReason: 'club_change_approved',
    });
    expect(closeActiveByClub).toHaveBeenCalledWith({
      federationId: 'fed-1',
      clubId: 'club-1',
      endedAt: now,
      endedSeasonId: null,
      endReason: 'admin_unassigned',
    });
  });
});
