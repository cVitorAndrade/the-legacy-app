import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { RecalculateStageStandingsUseCase } from './recalculate-stage-standings.use-case';

describe('RecalculateStageStandingsUseCase (CMP-PTS-01, FIN-CAP-01, T04-05)', () => {
  const now = new Date('2026-06-10T12:00:00.000Z');

  it('CMP-PTS-01 / FIN-CAP-01: recalcula standings preservando pointsDeduction e previousRank e atualiza no repositório', async () => {
    const league = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SRA',
        color: '#22c55e',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        scheduleConfig: {},
      },
      'league-1',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 1,
        name: 'Pontos Corridos',
        type: 'LEAGUE',
        config: {
          pointsWin: 3,
          pointsDraw: 1,
          pointsLoss: 0,
          tiebreakers: ['wins', 'goal_diff', 'goals_for', 'draw'],
        },
      },
      'st-1',
    );

    const existing = [
      new StageStanding(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c1',
          position: 1,
          pointsDeduction: 2,
        },
        'std-1',
      ),
      new StageStanding(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'league-1',
          stageId: 'st-1',
          clubId: 'c2',
          position: 2,
        },
        'std-2',
      ),
    ];

    const upsertManyStandings = jest.fn().mockResolvedValue(undefined);
    const txExecute = jest.fn(async <T>(fn: () => Promise<T>) => fn());
    const useCase = new RecalculateStageStandingsUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: league,
          stages: [stage],
          qualificationRules: [],
        }),
      } as unknown as CompetitionRepository,
      {
        findStandingsByStage: jest.fn().mockResolvedValue(existing),
        findConfirmedMatchesByStage: jest.fn().mockResolvedValue([
          {
            id: 'm1',
            groupId: null,
            roundNumber: 1,
            homeClubId: 'c1',
            awayClubId: 'c2',
            homeScore: 1,
            awayScore: 1,
            outcomeKind: 'normal',
            confirmedAt: now,
          },
        ]),
        findCardEventsByStage: jest.fn().mockResolvedValue([]),
        findGroupsByStage: jest.fn().mockResolvedValue([]),
        upsertManyStandings,
      } as unknown as CompetitionStandingsRepository,
      {
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: { resultDetailLevel: 'full_with_cards' },
            financesConfig: {},
            draftConfig: {},
          },
        ]),
      } as unknown as CompetitionFederationReadPort,
      { execute: txExecute } as unknown as TransactionManagerService,
      { now: () => now } as Clock,
      {
        uuid: () => 'u-new',
        next: () => 0.5,
        nextInt: (min: number) => min,
        createSeeded: jest.fn(),
      } as Random,
    );

    const updated = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'league-1',
      stageId: 'st-1',
    });

    // c2 tem 1 pt (1º), c1 tem 1 - 2 = -1 pt (2º, preservando pointsDeduction=2 e previousRank=1)
    expect(updated[0].clubId).toBe('c2');
    expect(updated[0].position).toBe(1);
    expect(updated[0].previousRank).toBe(2);
    expect(updated[1].clubId).toBe('c1');
    expect(updated[1].points).toBe(-1);
    expect(updated[1].previousRank).toBe(1);
    expect(txExecute).toHaveBeenCalledTimes(1);
    expect(upsertManyStandings).toHaveBeenCalledTimes(1);
  });
});
