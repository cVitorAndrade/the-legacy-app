import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { CompetitionStageNotReadyError } from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { AdvanceCompetitionKnockoutStageUseCase } from './advance-competition-knockout-stage.use-case';

describe('AdvanceCompetitionKnockoutStageUseCase (CMP-FMT-01, CMP-QLF-01, PLT-AUD-01, A17-04)', () => {
  const now = new Date('2026-06-20T12:00:00.000Z');
  let seq = 0;

  function makeEnv(options?: {
    compStatus?: 'pending' | 'active' | 'finished';
    stage1Status?: 'pending' | 'active' | 'finished';
    unconfirmedStage1Matches?: number;
    updateStageStatusResult?: boolean;
  }) {
    seq = 0;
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
        clubsCount: 6,
        format: 'points_knockout',
        status: options?.compStatus ?? 'active',
        scheduleConfig: { roundDateModel: 'none' },
      },
      'league-1',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 1,
        name: 'Fase Classificatória',
        type: 'LEAGUE',
        status: options?.stage1Status ?? 'active',
        config: { advancementRule: { qualifiersCount: 4 } },
      },
      'st-1',
    );
    const st2 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 2,
        name: 'Mata-Mata Final',
        type: 'KNOCKOUT',
        status: 'pending',
        config: {
          qualifiersCount: 4,
          legs: 'two_legs',
          finalLegs: 'single_leg',
          thirdPlaceMatch: true,
        },
      },
      'st-2',
    );

    const standings = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map(
      (clubId, idx) =>
        new StageStanding(
          {
            federationId: 'fed-1',
            seasonId: 'season-1',
            competitionId: 'league-1',
            stageId: 'st-1',
            clubId,
            position: idx + 1,
          },
          `std-${idx + 1}`,
        ),
    );

    const createManyKnockoutRounds = jest.fn().mockResolvedValue(undefined);
    const createManyKnockoutTies = jest.fn().mockResolvedValue(undefined);
    const updateParticipantSeedRanks = jest.fn().mockResolvedValue(undefined);
    const updateStageStatus = jest
      .fn()
      .mockResolvedValue(options?.updateStageStatusResult ?? true);
    const recordAuditLog = jest.fn().mockResolvedValue(undefined);

    const useCase = new AdvanceCompetitionKnockoutStageUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: league,
          stages: [st1, st2],
          qualificationRules: [] as CompetitionQualificationRule[],
        }),
        updateStageStatus,
      } as unknown as CompetitionRepository,
      {
        findKnockoutRoundsByStage: jest.fn().mockResolvedValue([]),
        countUnconfirmedMatchesByStage: jest
          .fn()
          .mockResolvedValue(options?.unconfirmedStage1Matches ?? 0),
        findStandingsByStage: jest.fn().mockResolvedValue(standings),
        findParticipantsByCompetition: jest
          .fn()
          .mockResolvedValue([] as CompetitionParticipant[]),
        findGroupsByStage: jest.fn().mockResolvedValue([]),
        updateParticipantSeedRanks,
        createManyKnockoutRounds,
        createManyKnockoutTies,
        createManyRounds: jest.fn().mockResolvedValue(undefined),
        createManyScheduledMatches: jest.fn().mockResolvedValue(undefined),
      } as unknown as CompetitionStandingsRepository,
      {
        findFederationMeta: jest.fn().mockResolvedValue({
          id: 'fed-1',
          name: 'Fed',
          slug: 'fed',
          timezone: 'America/Sao_Paulo',
          currencySymbol: '€',
          assignmentMode: 'self_pick',
          hidePreDrawnRoster: false,
        }),
        listSeasonsByFederation: jest.fn().mockResolvedValue([
          {
            id: 'season-1',
            number: 1,
            name: 'T1',
            status: 'active',
            operationsConfig: {},
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue(
          ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map((id) => ({
            id,
            name: id,
            divisionCompetitionId: 'league-1',
          })),
        ),
      } as unknown as CompetitionFederationReadPort,
      {
        execute: async <T>(fn: () => Promise<T>) => fn(),
      } as unknown as TransactionManagerService,
      { execute: recordAuditLog } as unknown as RecordAuditLogUseCase,
      { now: () => now } as Clock,
      {
        uuid: () => `id-${++seq}`,
        next: () => 0.5,
        nextInt: (min: number) => min,
        createSeeded: jest.fn(),
      } as Random,
    );

    return {
      useCase,
      updateStageStatus,
      updateParticipantSeedRanks,
      createManyKnockoutRounds,
      recordAuditLog,
    };
  }

  it('CMP-FMT-01 / PLT-AUD-01: promove Stage 1 encerrada de liga points_knockout (Top 4) para Stage 2 Mata-Mata Final, persiste seedRank e grava audit_log', async () => {
    const env = makeEnv();
    const res = await env.useCase.execute({
      federationId: 'fed-1',
      competitionId: 'league-1',
    });

    expect(res.stage2Id).toBe('st-2');
    expect(res.knockoutClubsCount).toBe(4);
    expect(res.roundsCreated).toBe(3); // SF, 3º Lugar, Final
    expect(res.tiesCreated).toBe(4);
    expect(res.matchesCreated).toBe(4); // 2 semis × 2 jogos = 4 jogos
    expect(env.updateStageStatus).toHaveBeenCalledWith(
      'fed-1',
      'st-1',
      'finished',
      now,
      'active',
    );
    expect(env.updateStageStatus).toHaveBeenCalledWith(
      'fed-1',
      'st-2',
      'active',
      now,
      'pending',
    );
    expect(env.updateParticipantSeedRanks).toHaveBeenCalledWith(
      'fed-1',
      'league-1',
      [
        { clubId: 'c1', seedRank: 1 },
        { clubId: 'c2', seedRank: 2 },
        { clubId: 'c3', seedRank: 3 },
        { clubId: 'c4', seedRank: 4 },
      ],
      now,
    );
    expect(env.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'COMPETITION_STAGE_ADVANCED' }),
    );
  });

  it('consistencia-e-concorrencia: bloqueia promoção com partidas não confirmadas na Stage 1, competição inativa ou transição concorrente', async () => {
    await expect(
      makeEnv({ unconfirmedStage1Matches: 2 }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'league-1',
      }),
    ).rejects.toBeInstanceOf(CompetitionStageNotReadyError);

    await expect(
      makeEnv({ compStatus: 'pending' }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'league-1',
      }),
    ).rejects.toBeInstanceOf(CompetitionStageNotReadyError);

    await expect(
      makeEnv({ updateStageStatusResult: false }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'league-1',
      }),
    ).rejects.toBeInstanceOf(CompetitionStageNotReadyError);
  });
});
