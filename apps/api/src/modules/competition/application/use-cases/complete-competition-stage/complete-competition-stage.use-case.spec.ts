import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { CompleteCompetitionStageUseCase } from './complete-competition-stage.use-case';

describe('CompleteCompetitionStageUseCase', () => {
  const now = new Date('2027-01-10T12:00:00.000Z');
  const clock: Clock = { now: () => now, nowMs: () => now.getTime() };

  function makeComp(
    stages: CompetitionStage[],
    status: 'active' | 'finished' = 'active',
  ) {
    const competition = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'ser-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SA',
        color: '#22C55E',
        divisionLevel: 1,
        clubsCount: 4,
        format: stages.length > 1 ? 'points_knockout' : 'points',
        status,
        scheduleConfig: {},
      },
      'comp-1',
    );
    return { competition, stages, qualificationRules: [] };
  }

  function makeStage(
    id: string,
    order: number,
    type: 'LEAGUE' | 'KNOCKOUT',
    status: 'pending' | 'active' | 'finished',
  ) {
    return new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'comp-1',
        name: type === 'LEAGUE' ? 'Pontos Corridos' : 'Mata-Mata',
        order,
        type,
        status,
        config: {},
      },
      id,
    );
  }

  it('CMP-STG-02 / PLT-AUD-01: encerra última etapa ativa e a competição via stage.finish()/competition.finish() gravando COMPETITION_FINISHED', async () => {
    const stage1 = makeStage('stage-1', 1, 'LEAGUE', 'active');
    const findById = jest.fn().mockResolvedValue(makeComp([stage1]));
    const updateStageStatus = jest.fn().mockResolvedValue(true);
    const updateCompetitionStatus = jest.fn().mockResolvedValue(true);
    const auditExecute = jest.fn().mockResolvedValue(undefined);

    const uc = new CompleteCompetitionStageUseCase(
      {
        findById,
        updateStageStatus,
        updateCompetitionStatus,
      } as unknown as CompetitionRepository,
      { execute: auditExecute } as unknown as RecordAuditLogUseCase,
      clock,
    );

    const res = await uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      actorUserId: 'user-owner',
      actorRole: FederationMemberRole.OWNER,
      ipAddress: '127.0.0.1',
    });

    expect(res).toEqual({ stageFinished: true, competitionFinished: true });
    expect(stage1.status).toBe('finished');
    expect(updateStageStatus).toHaveBeenCalledWith(
      'fed-1',
      'stage-1',
      'finished',
      now,
      'active',
    );
    expect(updateCompetitionStatus).toHaveBeenCalledWith(
      'fed-1',
      'comp-1',
      'finished',
      now,
      'active',
    );
    expect(auditExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        federationId: 'fed-1',
        action: 'COMPETITION_FINISHED',
        entityType: 'Competition',
        entityId: 'comp-1',
      }),
    );
  });

  it('CMP-STG-02: em competição com 2 stages não encerra a competição enquanto a Stage 2 não estiver finalizada', async () => {
    const stage1 = makeStage('stage-1', 1, 'LEAGUE', 'active');
    const stage2 = makeStage('stage-2', 2, 'KNOCKOUT', 'pending');
    const updateStageStatus = jest.fn().mockResolvedValue(true);
    const updateCompetitionStatus = jest.fn().mockResolvedValue(true);
    const auditExecute = jest.fn().mockResolvedValue(undefined);

    const uc = new CompleteCompetitionStageUseCase(
      {
        findById: jest.fn().mockResolvedValue(makeComp([stage1, stage2])),
        updateStageStatus,
        updateCompetitionStatus,
      } as unknown as CompetitionRepository,
      { execute: auditExecute } as unknown as RecordAuditLogUseCase,
      clock,
    );

    const res = await uc.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      actorUserId: null,
      actorRole: null,
    });

    expect(res).toEqual({ stageFinished: true, competitionFinished: false });
    expect(updateCompetitionStatus).not.toHaveBeenCalled();
    expect(auditExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'COMPETITION_STAGE_FINISHED',
        entityType: 'CompetitionStage',
        entityId: 'stage-1',
      }),
    );
  });

  it('PLT-TEN-01 / CMP-STG-02: respeita finishCompetitionIfLastStage=false e é idempotente quando competição não existe ou stage já está finished', async () => {
    const stage1 = makeStage('stage-1', 1, 'LEAGUE', 'active');
    const updateStageStatus = jest.fn().mockResolvedValue(true);
    const updateCompetitionStatus = jest.fn().mockResolvedValue(true);
    const auditExecute = jest.fn().mockResolvedValue(undefined);

    const ucNoFinish = new CompleteCompetitionStageUseCase(
      {
        findById: jest.fn().mockResolvedValue(makeComp([stage1])),
        updateStageStatus,
        updateCompetitionStatus,
      } as unknown as CompetitionRepository,
      { execute: auditExecute } as unknown as RecordAuditLogUseCase,
      clock,
    );

    const resNoFinish = await ucNoFinish.execute({
      federationId: 'fed-1',
      competitionId: 'comp-1',
      stageId: 'stage-1',
      finishCompetitionIfLastStage: false,
      actorUserId: null,
      actorRole: null,
    });
    expect(resNoFinish).toEqual({
      stageFinished: true,
      competitionFinished: false,
    });
    expect(updateCompetitionStatus).not.toHaveBeenCalled();

    // Competição de outro tenant -> no-op
    const ucMissing = new CompleteCompetitionStageUseCase(
      {
        findById: jest.fn().mockResolvedValue(null),
        updateStageStatus,
        updateCompetitionStatus,
      } as unknown as CompetitionRepository,
      { execute: auditExecute } as unknown as RecordAuditLogUseCase,
      clock,
    );
    expect(
      await ucMissing.execute({
        federationId: 'fed-other',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        actorUserId: null,
        actorRole: null,
      }),
    ).toEqual({ stageFinished: false, competitionFinished: false });

    // Stage já finalizada -> no-op idempotente
    const finishedStage = makeStage('stage-1', 1, 'LEAGUE', 'finished');
    const ucAlreadyDone = new CompleteCompetitionStageUseCase(
      {
        findById: jest.fn().mockResolvedValue(makeComp([finishedStage])),
        updateStageStatus,
        updateCompetitionStatus,
      } as unknown as CompetitionRepository,
      { execute: auditExecute } as unknown as RecordAuditLogUseCase,
      clock,
    );
    expect(
      await ucAlreadyDone.execute({
        federationId: 'fed-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        actorUserId: null,
        actorRole: null,
      }),
    ).toEqual({ stageFinished: false, competitionFinished: false });
  });
});
