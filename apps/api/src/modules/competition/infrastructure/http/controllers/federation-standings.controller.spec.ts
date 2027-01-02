import 'reflect-metadata';
import { DrawCompetitionParticipantsUseCase } from 'src/modules/competition/application/use-cases/draw-competition-participants/draw-competition-participants.use-case';
import { GetCompetitionRankingUseCase } from 'src/modules/competition/application/use-cases/get-competition-ranking/get-competition-ranking.use-case';
import { GetCompetitionStandingsUseCase } from 'src/modules/competition/application/use-cases/get-competition-standings/get-competition-standings.use-case';
import { GetFederationStandingsOverviewUseCase } from 'src/modules/competition/application/use-cases/get-federation-standings-overview/get-federation-standings-overview.use-case';
import { SetCompetitionParticipantsUseCase } from 'src/modules/competition/application/use-cases/set-competition-participants/set-competition-participants.use-case';
import { StartCompetitionUseCase } from 'src/modules/competition/application/use-cases/start-competition/start-competition.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { FEDERATION_ROLES_KEY } from 'src/shared/infrastructure/http/decorators/federation-roles.decorator';
import { FederationStandingsController } from './federation-standings.controller';

describe('FederationStandingsController (PLT-TEN-03, MAT-AUT-01)', () => {
  const getOverview = { execute: jest.fn() };
  const getDetail = { execute: jest.fn() };
  const getRanking = { execute: jest.fn() };
  const setParticipants = { execute: jest.fn() };
  const drawParticipants = { execute: jest.fn() };
  const startComp = { execute: jest.fn() };

  const controller = new FederationStandingsController(
    getOverview as unknown as GetFederationStandingsOverviewUseCase,
    getDetail as unknown as GetCompetitionStandingsUseCase,
    getRanking as unknown as GetCompetitionRankingUseCase,
    setParticipants as unknown as SetCompetitionParticipantsUseCase,
    drawParticipants as unknown as DrawCompetitionParticipantsUseCase,
    startComp as unknown as StartCompetitionUseCase,
  );

  const access = {
    federationId: 'fed-1',
    memberId: 'mem-1',
    userId: 'user-1',
    role: FederationMemberRole.OWNER,
    clubId: 'club-1',
  };
  const user = {
    id: 'user-1',
    email: 'owner@test.com',
    name: 'Owner',
    username: 'owner',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PLT-TEN-03: delega todas as rotas usando federationId validado do contexto autenticado', async () => {
    await controller.getStandingsOverview(access, {
      seasonId: 's1',
      scope: 'home',
    });
    expect(getOverview.execute).toHaveBeenCalledWith({
      federationId: 'fed-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: 'club-1',
      seasonId: 's1',
      competitionId: undefined,
      scope: 'home',
      stageId: undefined,
    });

    await controller.getCompetitionStandings(access, 'comp-1', {
      scope: 'away',
    });
    expect(getDetail.execute).toHaveBeenCalledWith({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      viewerRole: FederationMemberRole.OWNER,
      viewerClubId: 'club-1',
      scope: 'away',
      stageId: undefined,
    });

    await controller.getCompetitionRanking(access, 'comp-1', 'mvp', {
      mvpMode: 'rating',
      page: 1,
      limit: 20,
    });
    expect(getRanking.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        slug: 'mvp',
        mvpMode: 'rating',
        page: 1,
        limit: 20,
      }),
    );

    await controller.setCompetitionParticipants(
      access,
      user,
      'comp-1',
      { participants: [{ clubId: 'c1' }] },
      '127.0.0.1',
    );
    expect(setParticipants.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        actorUserId: 'user-1',
        actorRole: FederationMemberRole.OWNER,
      }),
    );

    await controller.drawCompetitionParticipants(
      access,
      user,
      'comp-1',
      { adminTag: 't1' },
      '127.0.0.1',
    );
    expect(drawParticipants.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        adminTag: 't1',
      }),
    );

    await controller.startCompetition(access, user, 'comp-1', '127.0.0.1');
    expect(startComp.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        competitionId: 'comp-1',
      }),
    );
  });

  it('MAT-AUT-01: restringe rotas de mutação (participants, draw, start) exclusivamente a OWNER e ADMIN (sem COMMISSIONER)', () => {
    for (const methodName of [
      'setCompetitionParticipants',
      'drawCompetitionParticipants',
      'startCompetition',
    ] as const) {
      const roles = Reflect.getMetadata(
        FEDERATION_ROLES_KEY,
        FederationStandingsController.prototype[methodName],
      ) as FederationMemberRole[];
      expect(roles).toEqual([
        FederationMemberRole.OWNER,
        FederationMemberRole.ADMIN,
      ]);
      expect(roles).not.toContain(FederationMemberRole.COMMISSIONER);
    }
  });
});
