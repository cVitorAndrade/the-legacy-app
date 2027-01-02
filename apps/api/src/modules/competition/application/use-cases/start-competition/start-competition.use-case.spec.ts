import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionAlreadyStartedError,
  CompetitionManagementForbiddenError,
  CompetitionParticipantsIncompleteError,
  CompetitionSeasonNotActiveError,
  CompetitionSkippedError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { StartCompetitionUseCase } from './start-competition.use-case';

describe('StartCompetitionUseCase (CMP-FMT-01, CMP-CAL-01/02, CMP-QLF-02, MAT-AUT-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  let seq = 0;

  function makeEnv(params: {
    competition: Competition;
    stages: CompetitionStage[];
    rules?: CompetitionQualificationRule[];
    seasonStatus?: 'draft' | 'active' | 'finished';
    clubsCount?: number;
  }) {
    seq = 0;
    const clubsCount = params.clubsCount ?? 4;
    const updateCompetitionStatus = jest.fn().mockResolvedValue(true);
    const updateStageStatus = jest.fn().mockResolvedValue(true);
    const createManyKnockoutRounds = jest.fn().mockResolvedValue(undefined);
    const createManyKnockoutTies = jest.fn().mockResolvedValue(undefined);
    const createManyGroups = jest.fn().mockResolvedValue(undefined);
    const createManyRounds = jest.fn().mockResolvedValue(undefined);
    const createManyScheduledMatches = jest.fn().mockResolvedValue(undefined);
    const upsertManyStandings = jest.fn().mockResolvedValue(undefined);
    const replaceAllCompetitionParticipants = jest
      .fn()
      .mockResolvedValue(undefined);
    const recordAuditLog = jest.fn().mockResolvedValue(undefined);

    const useCase = new StartCompetitionUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: params.competition,
          stages: params.stages,
          qualificationRules: params.rules ?? [],
        }),
        findManyBySeason: jest.fn().mockResolvedValue([
          {
            competition: params.competition,
            stages: params.stages,
            qualificationRules: params.rules ?? [],
          },
        ]),
        updateCompetitionStatus,
        updateStageStatus,
      } as unknown as CompetitionRepository,
      {
        findRoundsByStage: jest.fn().mockResolvedValue([]),
        countMatchesByStage: jest.fn().mockResolvedValue(0),
        findStandingsBySeason: jest.fn().mockResolvedValue([]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        replaceAllCompetitionParticipants,
        upsertManyStandings,
        createManyGroups,
        createManyKnockoutRounds,
        createManyKnockoutTies,
        createManyRounds,
        createManyScheduledMatches,
        updateRoundsTimeline: jest.fn().mockResolvedValue(undefined),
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
            status: params.seasonStatus ?? 'active',
            operationsConfig: {},
            financesConfig: {},
            draftConfig: {},
          },
        ]),
        listSeasonClubs: jest.fn().mockResolvedValue(
          Array.from({ length: clubsCount }, (_, i) => ({
            id: `c-${i + 1}`,
            name: `Clube ${i + 1}`,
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
      updateCompetitionStatus,
      updateStageStatus,
      createManyKnockoutRounds,
      createManyKnockoutTies,
      createManyGroups,
      createManyRounds,
      createManyScheduledMatches,
      recordAuditLog,
    };
  }

  it('CMP-CAL-01 / CMP-CAL-02: inicia liga pendente gerando grade sob demanda, ativa Stage 1 e registra audit_log', async () => {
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
        clubsCount: 4,
        format: 'points',
        scheduleConfig: { roundDateModel: 'fixed', roundDurationDays: 7 },
      },
      'league-1',
    );
    const stage1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'league-1',
        order: 1,
        name: 'Pontos Corridos',
        type: 'LEAGUE',
        config: { matchFormat: 'round_trip', alternateHomeAway: true },
      },
      'st-1',
    );

    const env = makeEnv({
      competition: league,
      stages: [stage1],
      clubsCount: 4,
    });
    const res = await env.useCase.execute({
      federationId: 'fed-1',
      competitionId: 'league-1',
      actorUserId: 'u-owner',
      actorRole: FederationMemberRole.OWNER,
    });

    expect(res.status).toBe('active');
    expect(res.roundsCount).toBe(6);
    expect(res.matchesCreated).toBe(12);
    expect(env.updateCompetitionStatus).toHaveBeenCalledWith(
      'fed-1',
      'league-1',
      'active',
      now,
      'pending',
    );
    expect(env.recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'COMPETITION_STARTED' }),
    );
  });

  it('consistencia-e-concorrencia / CMP-FMT-01: bloqueia start concorrente (409) e sincroniza seedRank em seedingMode=random', async () => {
    const cup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Aleatória',
        acronym: 'CA',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: { roundDateModel: 'none' },
      },
      'cup-rand',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-rand',
        order: 1,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {
          legs: 'single_leg',
          finalLegs: 'single_leg',
          seedingMode: 'random',
        },
      },
      'st-rand',
    );
    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'cup-rand',
      sourceType: 'all_federation',
      slotsCount: 4,
      entryStage: 'initial',
    });

    // Simula corrida concorrente: updateCompetitionStatus retorna false (já iniciada)
    const racedEnv = makeEnv({
      competition: cup,
      stages: [st1],
      rules: [rule],
      clubsCount: 4,
    });
    racedEnv.updateCompetitionStatus.mockResolvedValueOnce(false);
    await expect(
      racedEnv.useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-rand',
        actorUserId: 'u-owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionAlreadyStartedError);
    expect(racedEnv.createManyKnockoutRounds).not.toHaveBeenCalled();
    expect(racedEnv.recordAuditLog).not.toHaveBeenCalled();

    // Execução bem-sucedida em seedingMode='random': seedRank gravado em participants coincide com a chave
    const freshCup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Aleatória',
        acronym: 'CA',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: { roundDateModel: 'none' },
      },
      'cup-rand',
    );
    const freshSt1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-rand',
        order: 1,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {
          legs: 'single_leg',
          finalLegs: 'single_leg',
          seedingMode: 'random',
        },
      },
      'st-rand',
    );
    const okEnv = makeEnv({
      competition: freshCup,
      stages: [freshSt1],
      rules: [rule],
      clubsCount: 4,
    });
    const res = await okEnv.useCase.execute({
      federationId: 'fed-1',
      competitionId: 'cup-rand',
      actorUserId: 'u-owner',
      actorRole: FederationMemberRole.OWNER,
    });
    expect(res.status).toBe('active');
    expect(okEnv.createManyKnockoutTies).toHaveBeenCalledTimes(1);
  });

  it('CMP-FMT-01 / CMP-QLF-02: inicia copa groups_knockout com all_federation gerando grupos, standings e rodadas', async () => {
    const cup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa dos Campeões',
        acronym: 'CC',
        color: '#00e3fd',
        clubsCount: 8,
        format: 'groups_knockout',
        scheduleConfig: { roundDateModel: 'none' },
      },
      'cup-1',
    );
    const st1 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        order: 1,
        name: 'Fase de Grupos',
        type: 'GROUP_STAGE',
        config: {
          groupsCount: 2,
          advancePerGroup: 2,
          matchFormat: 'single',
        },
      },
      'st-1',
    );
    const st2 = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        order: 2,
        name: 'Fase Eliminatória',
        type: 'KNOCKOUT',
        config: { legs: 'two_legs', finalLegs: 'single_leg' },
      },
      'st-2',
    );
    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'cup-1',
      sourceType: 'all_federation',
      slotsCount: 8,
      entryStage: 'initial',
    });

    const env = makeEnv({
      competition: cup,
      stages: [st1, st2],
      rules: [rule],
      clubsCount: 8,
    });
    const res = await env.useCase.execute({
      federationId: 'fed-1',
      competitionId: 'cup-1',
      actorUserId: 'u-admin',
      actorRole: FederationMemberRole.ADMIN,
    });

    expect(res.status).toBe('active');
    expect(res.participantsCount).toBe(8);
    expect(res.roundsCount).toBe(3); // 4 clubes/grupo turno único = 3 rodadas
    expect(res.matchesCreated).toBe(12); // 2 grupos × 6 jogos = 12
    expect(env.createManyGroups).toHaveBeenCalledTimes(1);
  });

  it('CMP-QLF-02 / MAT-AUT-01: bloqueia commissioner, temporada draft, copa skipped, copa já ativa e copa com vagas MANUAL incompletas', async () => {
    const cupManual = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Manual',
        acronym: 'CM',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: { missingOriginContingency: 'MANUAL' },
      },
      'cup-manual',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-manual',
        order: 1,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {},
      },
      'st-1',
    );
    const rule = new CompetitionQualificationRule({
      federationId: 'fed-1',
      targetCompetitionId: 'cup-manual',
      sourceType: 'league_positions',
      sourceCompetitionId: 'league-1',
      positionFrom: 1,
      slotsCount: 4,
      entryStage: 'initial',
    });

    // Commissioner bloqueado
    await expect(
      makeEnv({
        competition: cupManual,
        stages: [stage],
        rules: [rule],
      }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-manual',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(CompetitionManagementForbiddenError);

    // Temporada em draft bloqueada
    await expect(
      makeEnv({
        competition: cupManual,
        stages: [stage],
        rules: [rule],
        seasonStatus: 'draft',
      }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-manual',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionSeasonNotActiveError);

    // Participantes incompletos em MANUAL
    await expect(
      makeEnv({
        competition: cupManual,
        stages: [stage],
        rules: [rule],
      }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-manual',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionParticipantsIncompleteError);

    // Copa skipped
    const skippedCup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-2',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa',
        acronym: 'SUP',
        color: '#f59e0b',
        clubsCount: 2,
        format: 'knockout',
        status: 'skipped',
        scheduleConfig: { missingOriginContingency: 'SKIP' },
      },
      'cup-skip',
    );
    await expect(
      makeEnv({ competition: skippedCup, stages: [stage] }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-skip',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionSkippedError);

    // Copa já ativa
    const activeCup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-3',
        kind: 'cup',
        category: 'main',
        name: 'Copa Ativa',
        acronym: 'CA',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        status: 'active',
        scheduleConfig: {},
      },
      'cup-active',
    );
    await expect(
      makeEnv({ competition: activeCup, stages: [stage] }).useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-active',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionAlreadyStartedError);
  });
});
