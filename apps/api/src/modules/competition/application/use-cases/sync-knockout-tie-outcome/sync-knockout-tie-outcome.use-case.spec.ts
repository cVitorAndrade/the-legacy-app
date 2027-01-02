import { CompetitionStageNotReadyError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionRound } from 'src/modules/competition/domain/entities/competition-round.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import {
  KnockoutRound,
  KnockoutTie,
} from 'src/modules/competition/domain/entities/knockout.entities';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionMatchReadRecord,
  CompetitionStandingsRepository,
} from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SyncKnockoutTieOutcomeUseCase } from './sync-knockout-tie-outcome.use-case';

describe('SyncKnockoutTieOutcomeUseCase', () => {
  const fixedNow = new Date('2026-06-01T15:00:00.000Z');
  const clock: Clock = { now: () => fixedNow, nowMs: () => fixedNow.getTime() };
  let seq = 0;
  const random: Random = {
    next: () => 0.5,
    nextInt: (min) => min,
    uuid: () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
    createSeeded: () => ({
      next: () => 0.5,
      nextInt: (min) => min,
      shuffle: <T>(items: readonly T[]) => [...items],
    }),
  };
  const txManager = {
    execute: <T>(fn: () => Promise<T>) => fn(),
  } as unknown as TransactionManagerService;

  function makeTwoLegSetup(options?: {
    awayGoalsRule?: boolean;
    leg1Score?: [number, number];
    leg2Score?: [number, number];
    penalties?: [number, number] | null;
    nextTieMatches?: CompetitionMatchReadRecord[];
  }) {
    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        name: 'Copa Nacional',
        acronym: 'CN',
        kind: 'cup',
        category: 'main',
        format: 'knockout',
        clubsCount: 4,
        color: '#22C55E',
        status: 'active',
        scheduleConfig: {},
      },
      'comp-1',
    );
    const koStage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'comp-1',
        name: 'Mata-Mata',
        order: 1,
        type: 'KNOCKOUT',
        status: 'active',
        config: {
          legs: 'two_legs',
          finalLegs: 'single_leg',
          tiebreak: 'extra_time_penalties',
          awayGoalsRule: options?.awayGoalsRule ?? false,
          thirdPlaceMatch: true,
        },
      },
      'stage-ko',
    );
    const sfRound = new KnockoutRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        name: 'Semifinais',
        shortName: 'SF',
        roundOrder: 1,
        roundType: 'regular',
        legsFormat: 'two_legs',
        isThirdPlace: false,
      },
      'kr-sf',
    );
    const finalRound = new KnockoutRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        name: 'Final',
        shortName: 'FIN',
        roundOrder: 2,
        roundType: 'final',
        legsFormat: 'single_leg',
        isThirdPlace: false,
      },
      'kr-fin',
    );
    const thirdRound = new KnockoutRound(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        name: '3º Lugar',
        shortName: '3L',
        roundOrder: 2,
        roundType: 'third_place',
        legsFormat: 'single_leg',
        isThirdPlace: true,
      },
      'kr-3rd',
    );

    const sfTie1 = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        roundId: 'kr-sf',
        tieCode: 'SF1',
        slotOrder: 1,
        status: 'scheduled',
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        homeSeedLabel: '#1',
        awaySeedLabel: '#4',
        nextTieId: 'tie-fin',
        nextTieSlot: 'home',
        loserNextTieId: 'tie-3rd',
        loserNextTieSlot: 'home',
      },
      'tie-sf1',
    );
    const finalTie = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        roundId: 'kr-fin',
        tieCode: 'FIN',
        slotOrder: 1,
        status: 'tbd',
        homeClubId: null,
        awayClubId: 'club-c',
        homeSeedLabel: 'Vencedor SF1',
        awaySeedLabel: 'Vencedor SF2',
      },
      'tie-fin',
    );
    const thirdTie = new KnockoutTie(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        roundId: 'kr-3rd',
        tieCode: '3RD',
        slotOrder: 1,
        status: 'tbd',
        homeClubId: null,
        awayClubId: 'club-d',
        homeSeedLabel: 'Perdedor SF1',
        awaySeedLabel: 'Perdedor SF2',
      },
      'tie-3rd',
    );

    const compRounds = [
      new CompetitionRound(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-ko',
          roundNumber: 1,
          label: 'Semifinais — Ida',
          status: 'open',
          opensAt: fixedNow,
        },
        'cr-1',
      ),
      new CompetitionRound(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-ko',
          roundNumber: 2,
          label: 'Semifinais — Volta',
          status: 'open',
          opensAt: fixedNow,
        },
        'cr-2',
      ),
      new CompetitionRound(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-ko',
          roundNumber: 3,
          label: 'Final',
          status: 'pending',
        },
        'cr-3',
      ),
    ];

    // Leg 1: awayClub (club-b) manda em casa; Leg 2: melhor seed (club-a) decide em casa
    const tieMatches: CompetitionMatchReadRecord[] = [];
    if (options?.leg1Score) {
      tieMatches.push({
        id: 'm-leg1',
        stageId: 'stage-ko',
        competitionRoundId: 'cr-1',
        groupId: null,
        knockoutTieId: 'tie-sf1',
        legNumber: 1,
        roundNumber: 1,
        homeClubId: 'club-b',
        awayClubId: 'club-a',
        homeScore: options.leg1Score[0],
        awayScore: options.leg1Score[1],
        penaltiesHome: null,
        penaltiesAway: null,
        outcomeKind: 'normal',
        status: 'confirmed',
        motmPlayerId: null,
        confirmedAt: fixedNow,
      });
    }
    if (options?.leg2Score) {
      tieMatches.push({
        id: 'm-leg2',
        stageId: 'stage-ko',
        competitionRoundId: 'cr-2',
        groupId: null,
        knockoutTieId: 'tie-sf1',
        legNumber: 2,
        roundNumber: 2,
        homeClubId: 'club-a',
        awayClubId: 'club-b',
        homeScore: options.leg2Score[0],
        awayScore: options.leg2Score[1],
        penaltiesHome: options.penalties ? options.penalties[0] : null,
        penaltiesAway: options.penalties ? options.penalties[1] : null,
        outcomeKind: options.penalties ? 'penalties' : 'normal',
        status: 'confirmed',
        motmPlayerId: null,
        confirmedAt: fixedNow,
      });
    }

    const updatedTies: KnockoutTie[] = [];
    const createdMatches: unknown[] = [];

    const compRepo = {
      findById: jest.fn().mockResolvedValue({
        competition: comp,
        stages: [koStage],
        qualificationRules: [],
      }),
      updateStageStatus: jest.fn().mockResolvedValue(true),
      updateCompetitionStatus: jest.fn().mockResolvedValue(true),
    } as unknown as CompetitionRepository;

    const standingsRepo = {
      findKnockoutTieById: jest
        .fn()
        .mockImplementation((_fedId: string, tieId: string) =>
          Promise.resolve(
            [sfTie1, finalTie, thirdTie].find((t) => t.id === tieId) ?? null,
          ),
        ),
      lockKnockoutTiesForUpdate: jest
        .fn()
        .mockImplementation((_fedId: string, tieIds: readonly string[]) =>
          Promise.resolve(
            [sfTie1, finalTie, thirdTie].filter((t) => tieIds.includes(t.id)),
          ),
        ),
      findKnockoutRoundsByStage: jest
        .fn()
        .mockResolvedValue([sfRound, finalRound, thirdRound]),
      findKnockoutTiesByStage: jest
        .fn()
        .mockResolvedValue([sfTie1, finalTie, thirdTie]),
      findRoundsByStage: jest.fn().mockResolvedValue(compRounds),
      findMatchesByKnockoutTie: jest
        .fn()
        .mockImplementation((_fedId: string, tieId: string) => {
          if (tieId === 'tie-sf1') return Promise.resolve(tieMatches);
          if (tieId === 'tie-fin') {
            return Promise.resolve(options?.nextTieMatches ?? []);
          }
          return Promise.resolve([]);
        }),
      updateKnockoutTie: jest.fn((t: KnockoutTie) => {
        updatedTies.push(t);
        return Promise.resolve(true);
      }),
      createManyScheduledMatches: jest.fn((list: unknown[]) => {
        createdMatches.push(...list);
        return Promise.resolve();
      }),
      deleteScheduledMatchesByKnockoutTie: jest
        .fn()
        .mockResolvedValue(undefined),
    } as unknown as CompetitionStandingsRepository;

    const uc = new SyncKnockoutTieOutcomeUseCase(
      compRepo,
      standingsRepo,
      txManager,
      clock,
      random,
    );

    return { uc, updatedTies, createdMatches, compRepo, standingsRepo };
  }

  it('CMP-FMT-01 / CMP-STG-02: marca in_progress após Leg 1 e propaga vencedor à Final e perdedor ao 3º lugar após Leg 2 com criação automática de partidas', async () => {
    const leg1Only = makeTwoLegSetup({ leg1Score: [1, 2] });
    const res1 = await leg1Only.uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-ko',
      knockoutTieId: 'tie-sf1',
    });
    expect(res1.tieStatus).toBe('in_progress');
    expect(res1.winnerClubId).toBeNull();
    expect(leg1Only.createdMatches).toHaveLength(0);

    // Leg 1: club-b 1x2 club-a; Leg 2: club-a 1x1 club-b → Agregado club-a 3x2 club-b
    const bothLegs = makeTwoLegSetup({
      leg1Score: [1, 2],
      leg2Score: [1, 1],
    });
    const res2 = await bothLegs.uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-ko',
      knockoutTieId: 'tie-sf1',
    });
    expect(res2.tieStatus).toBe('finished');
    expect(res2.winnerClubId).toBe('club-a');
    expect(res2.loserClubId).toBe('club-b');
    expect(res2.decidedBy).toBe('regular');
    expect(res2.nextMatchesCreated).toBe(2); // 1 Final + 1 Disputa 3º lugar
    expect(bothLegs.createdMatches).toHaveLength(2);
  });

  it('CMP-FMT-01: resolve empate no agregado por awayGoalsRule quando ativo e por pênaltis quando inativo', async () => {
    // Leg 1: club-b 1x2 club-a (club-a fez 2 fora); Leg 2: club-a 0x1 club-b (club-b fez 1 fora) → 2x2 agregado, club-a avança por gol fora
    const awayRule = makeTwoLegSetup({
      awayGoalsRule: true,
      leg1Score: [1, 2],
      leg2Score: [0, 1],
    });
    const resAway = await awayRule.uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-ko',
      knockoutTieId: 'tie-sf1',
    });
    expect(resAway.decidedBy).toBe('away_goals');
    expect(resAway.winnerClubId).toBe('club-a');

    // Sem awayGoalsRule: exige pênaltis
    const penSetup = makeTwoLegSetup({
      awayGoalsRule: false,
      leg1Score: [1, 2],
      leg2Score: [0, 1],
      penalties: [4, 5],
    });
    const resPen = await penSetup.uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-ko',
      knockoutTieId: 'tie-sf1',
    });
    expect(resPen.decidedBy).toBe('penalties');
    expect(resPen.winnerClubId).toBe('club-b');
  });

  it('MAT-RET-01: bloqueia alteração de classificado se a fase seguinte já tiver partida confirmada', async () => {
    const blocked = makeTwoLegSetup({
      leg1Score: [1, 2],
      leg2Score: [1, 1],
      nextTieMatches: [
        {
          id: 'm-fin',
          stageId: 'stage-ko',
          competitionRoundId: 'cr-3',
          groupId: null,
          knockoutTieId: 'tie-fin',
          legNumber: 1,
          roundNumber: 3,
          homeClubId: 'club-b',
          awayClubId: 'club-c',
          homeScore: 2,
          awayScore: 1,
          penaltiesHome: null,
          penaltiesAway: null,
          outcomeKind: 'normal',
          status: 'confirmed',
          motmPlayerId: null,
          confirmedAt: fixedNow,
        },
      ],
    });

    await expect(
      blocked.uc.execute({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        stageId: 'stage-ko',
        knockoutTieId: 'tie-sf1',
      }),
    ).rejects.toBeInstanceOf(CompetitionStageNotReadyError);
  });
});
