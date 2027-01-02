import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionAlreadyStartedError,
  CompetitionInvalidParticipantsError,
  CompetitionManagementForbiddenError,
  CompetitionSkippedError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SetCompetitionParticipantsUseCase } from './set-competition-participants.use-case';

describe('SetCompetitionParticipantsUseCase (CMP-QLF-01, CMP-QLF-02, MAT-AUT-01, PLT-AUD-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  let seq = 0;

  function buildSetup(cupStatus: 'pending' | 'active' | 'skipped' = 'pending') {
    seq = 0;
    const cup = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'main',
        name: 'Copa Nacional',
        acronym: 'CN',
        color: '#00e3fd',
        clubsCount: 2,
        format: 'knockout',
        status: cupStatus,
        scheduleConfig: { missingOriginContingency: 'MANUAL' },
        createdAt: now,
        updatedAt: now,
      },
      'cup-1',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-1',
        order: 1,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {},
      },
      'st-1',
    );
    const rule = new CompetitionQualificationRule(
      {
        federationId: 'fed-1',
        targetCompetitionId: 'cup-1',
        sourceType: 'manual_invite',
        slotsCount: 2,
        entryStage: 'initial',
        priority: 0,
      },
      'rule-1',
    );

    const replaceParticipantsByOriginTypes = jest
      .fn()
      .mockResolvedValue(undefined);
    const recordAuditLog = jest.fn().mockResolvedValue(undefined);

    const useCase = new SetCompetitionParticipantsUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: cup,
          stages: [stage],
          qualificationRules: [rule],
        }),
        findManyBySeason: jest
          .fn()
          .mockResolvedValue([
            { competition: cup, stages: [stage], qualificationRules: [rule] },
          ]),
      } as unknown as CompetitionRepository,
      {
        findStandingsBySeason: jest.fn().mockResolvedValue([]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        replaceParticipantsByOriginTypes,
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
        listSeasonClubs: jest.fn().mockResolvedValue([
          { id: 'c1', name: 'A', divisionCompetitionId: 'div-1' },
          { id: 'c2', name: 'B', divisionCompetitionId: 'div-1' },
          { id: 'c3', name: 'C', divisionCompetitionId: 'div-1' },
        ]),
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

    return { useCase, replaceParticipantsByOriginTypes, recordAuditLog };
  }

  it('MAT-AUT-01: bloqueia commissioner e member na definição manual de participantes', async () => {
    const { useCase } = buildSetup();
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.COMMISSIONER,
        participants: [{ clubId: 'c1' }, { clubId: 'c2' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionManagementForbiddenError);
  });

  it('CMP-QLF-01 / PLT-AUD-01: persiste participantes manuais, grava audit_log e marca canStart=true quando preenche 100% das vagas', async () => {
    const { useCase, replaceParticipantsByOriginTypes, recordAuditLog } =
      buildSetup();
    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'cup-1',
      actorUserId: 'u-admin',
      actorRole: FederationMemberRole.ADMIN,
      ipAddress: '127.0.0.1',
      participants: [{ clubId: 'c1' }, { clubId: 'c2' }],
    });

    expect(res).toEqual({
      competitionId: 'cup-1',
      savedCount: 2,
      totalResolvedCount: 2,
      totalSlots: 2,
      canStart: true,
    });
    expect(replaceParticipantsByOriginTypes).toHaveBeenCalledTimes(1);
    expect(recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'COMPETITION_PARTICIPANTS_UPDATED',
        entityId: 'cup-1',
      }),
    );
  });

  it('CMP-QLF-01 / CMP-QLF-02: rejeita clubes duplicados, fora da temporada, copa skipped ou já iniciada', async () => {
    const { useCase } = buildSetup();
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c1' }, { clubId: 'c1' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionInvalidParticipantsError);

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'club-other-tenant' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionInvalidParticipantsError);

    const skippedSetup = buildSetup('skipped');
    await expect(
      skippedSetup.useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c1' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionSkippedError);

    const activeSetup = buildSetup('active');
    await expect(
      activeSetup.useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c1' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionAlreadyStartedError);
  });

  it('CMP-QLF-02: bloqueia seleção manual quando a copa usa contingência RANDOM ou aguarda origem sem manual_invite', async () => {
    const cupWaiting = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-cup',
        kind: 'cup',
        category: 'supercup',
        name: 'Supercopa',
        acronym: 'SUP',
        color: '#00e3fd',
        clubsCount: 2,
        format: 'knockout',
        status: 'pending',
        scheduleConfig: {},
        createdAt: now,
        updatedAt: now,
      },
      'cup-wait',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-wait',
        order: 1,
        name: 'Final',
        type: 'KNOCKOUT',
        config: {},
      },
      'st-wait',
    );
    const leagueRule = new CompetitionQualificationRule(
      {
        federationId: 'fed-1',
        targetCompetitionId: 'cup-wait',
        sourceType: 'league_positions',
        sourceCompetitionId: 'league-1',
        positionFrom: 1,
        slotsCount: 2,
        entryStage: 'initial',
        priority: 0,
      },
      'rule-league',
    );

    const useCase = new SetCompetitionParticipantsUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: cupWaiting,
          stages: [stage],
          qualificationRules: [leagueRule],
        }),
        findManyBySeason: jest.fn().mockResolvedValue([
          {
            competition: cupWaiting,
            stages: [stage],
            qualificationRules: [leagueRule],
          },
        ]),
      } as unknown as CompetitionRepository,
      {
        findStandingsBySeason: jest.fn().mockResolvedValue([]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findParticipantsByCompetition: jest.fn().mockResolvedValue([]),
        replaceParticipantsByOriginTypes: jest.fn(),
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
        listSeasonClubs: jest.fn().mockResolvedValue([
          { id: 'c1', name: 'A', divisionCompetitionId: 'league-1' },
          { id: 'c2', name: 'B', divisionCompetitionId: 'league-1' },
        ]),
      } as unknown as CompetitionFederationReadPort,
      {
        execute: async <T>(fn: () => Promise<T>) => fn(),
      } as unknown as TransactionManagerService,
      { execute: jest.fn() } as unknown as RecordAuditLogUseCase,
      { now: () => now } as Clock,
      {
        uuid: () => `id-${++seq}`,
        next: () => 0.5,
        nextInt: (min: number) => min,
        createSeeded: jest.fn(),
      } as Random,
    );

    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-wait',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c1' }, { clubId: 'c2' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionInvalidParticipantsError);
  });

  it('CMP-QLF-01 / CMP-QLF-02: em copa manual_invite + RANDOM preserva contingency_random sem colidir manualOrder/clubId e distribui 2+ regras manual_invite corretamente', async () => {
    const cupHybrid = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-hybrid',
        kind: 'cup',
        category: 'main',
        name: 'Copa Híbrida',
        acronym: 'CH',
        color: '#00e3fd',
        clubsCount: 4,
        format: 'knockout',
        status: 'pending',
        scheduleConfig: { missingOriginContingency: 'RANDOM' },
        createdAt: now,
        updatedAt: now,
      },
      'cup-hybrid',
    );
    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'cup-hybrid',
        order: 1,
        name: 'Mata-Mata',
        type: 'KNOCKOUT',
        config: {},
      },
      'st-hybrid',
    );
    // 2 regras manual_invite (1 vaga cada) + 1 regra pendente (2 vagas sorteadas em RANDOM)
    const rules = [
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: 'cup-hybrid',
          sourceType: 'manual_invite',
          slotsCount: 1,
          entryStage: 'initial',
          priority: 0,
        },
        'r-m1',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: 'cup-hybrid',
          sourceType: 'manual_invite',
          slotsCount: 1,
          entryStage: 'initial',
          priority: 1,
        },
        'r-m2',
      ),
      new CompetitionQualificationRule(
        {
          federationId: 'fed-1',
          targetCompetitionId: 'cup-hybrid',
          sourceType: 'league_positions',
          sourceCompetitionId: 'league-1',
          positionFrom: 1,
          slotsCount: 2,
          entryStage: 'initial',
          priority: 2,
        },
        'r-lp',
      ),
    ];

    const existingRandom = [
      new CompetitionParticipant(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-hybrid',
          clubId: 'c3',
          originType: 'contingency_random',
          manualOrder: 1,
          drawSeed: 'seed-1',
        },
        'p-rand-1',
      ),
      new CompetitionParticipant(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'cup-hybrid',
          clubId: 'c4',
          originType: 'contingency_random',
          manualOrder: 2,
          drawSeed: 'seed-1',
        },
        'p-rand-2',
      ),
    ];

    const replaceParticipantsByOriginTypes = jest
      .fn()
      .mockResolvedValue(undefined);
    const useCase = new SetCompetitionParticipantsUseCase(
      {
        findById: jest.fn().mockResolvedValue({
          competition: cupHybrid,
          stages: [stage],
          qualificationRules: rules,
        }),
        findManyBySeason: jest.fn().mockResolvedValue([
          {
            competition: cupHybrid,
            stages: [stage],
            qualificationRules: rules,
          },
        ]),
      } as unknown as CompetitionRepository,
      {
        findStandingsBySeason: jest.fn().mockResolvedValue([]),
        findFinalTiesBySeason: jest.fn().mockResolvedValue(new Map()),
        findParticipantsByCompetition: jest
          .fn()
          .mockResolvedValue(existingRandom),
        replaceParticipantsByOriginTypes,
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
        listSeasonClubs: jest.fn().mockResolvedValue([
          { id: 'c1', name: 'A', divisionCompetitionId: 'league-1' },
          { id: 'c2', name: 'B', divisionCompetitionId: 'league-1' },
          { id: 'c3', name: 'C', divisionCompetitionId: 'league-1' },
          { id: 'c4', name: 'D', divisionCompetitionId: 'league-1' },
        ]),
      } as unknown as CompetitionFederationReadPort,
      {
        execute: async <T>(fn: () => Promise<T>) => fn(),
      } as unknown as TransactionManagerService,
      { execute: jest.fn() } as unknown as RecordAuditLogUseCase,
      { now: () => now } as Clock,
      {
        uuid: () => `id-${++seq}`,
        next: () => 0.5,
        nextInt: (min: number) => min,
        createSeeded: jest.fn(),
      } as Random,
    );

    // Rejeita escolher clube já sorteado em contingency_random
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-hybrid',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c3' }, { clubId: 'c2' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionInvalidParticipantsError);

    // Rejeita qualificationRuleId inexistente
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-hybrid',
        actorUserId: 'u1',
        actorRole: FederationMemberRole.OWNER,
        participants: [{ clubId: 'c1', qualificationRuleId: 'rule-ghost' }],
      }),
    ).rejects.toBeInstanceOf(CompetitionInvalidParticipantsError);

    // Salva c1 e c2 sem qualificationRuleId -> distribui em r-m1 e r-m2, manualOrder 3 e 4 (sem colidir com 1 e 2) -> canStart=true!
    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'cup-hybrid',
      actorUserId: 'u1',
      actorRole: FederationMemberRole.OWNER,
      participants: [{ clubId: 'c1' }, { clubId: 'c2' }],
    });
    expect(res.canStart).toBe(true);
    expect(res.totalResolvedCount).toBe(4);
    const savedEntities = (
      replaceParticipantsByOriginTypes.mock.calls[0] as [
        string,
        string,
        string[],
        CompetitionParticipant[],
      ]
    )[3];
    expect(savedEntities.map((e) => e.qualificationRuleId)).toEqual([
      'r-m1',
      'r-m2',
    ]);
    expect(savedEntities.map((e) => e.manualOrder)).toEqual([3, 4]);
  });
});
