import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionDrawNotAvailableError,
  CompetitionManagementForbiddenError,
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
import { DrawCompetitionParticipantsUseCase } from './draw-competition-participants.use-case';

describe('DrawCompetitionParticipantsUseCase (CMP-QLF-02, MAT-AUT-01, PLT-AUD-01)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  let seq = 0;

  function buildSetup(contingency: 'RANDOM' | 'MANUAL' = 'RANDOM') {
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
        clubsCount: 4,
        format: 'knockout',
        scheduleConfig: { missingOriginContingency: contingency },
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
        sourceType: 'league_positions',
        sourceCompetitionId: 'league-1',
        positionFrom: 1,
        slotsCount: 4,
        entryStage: 'initial',
        priority: 0,
      },
      'rule-1',
    );

    const replaceParticipantsByOriginTypes = jest
      .fn()
      .mockResolvedValue(undefined);
    const recordAuditLog = jest.fn().mockResolvedValue(undefined);

    const useCase = new DrawCompetitionParticipantsUseCase(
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
        uuid: () => `nonce-${++seq}`,
        next: () => 0.5,
        nextInt: (min: number) => min,
        createSeeded: jest.fn(),
      } as Random,
    );

    return { useCase, replaceParticipantsByOriginTypes, recordAuditLog };
  }

  it('CMP-QLF-02 / PLT-AUD-01: sorteia 4 clubes auditáveis com drawSeed SHA-256, persiste e grava audit_log', async () => {
    const { useCase, replaceParticipantsByOriginTypes, recordAuditLog } =
      buildSetup('RANDOM');

    const res = await useCase.execute({
      federationId: 'fed-1',
      competitionId: 'cup-1',
      actorUserId: 'u-owner',
      actorRole: FederationMemberRole.OWNER,
      adminTag: 'abertura-t1',
    });

    expect(res.drawSeed).toMatch(/^[a-f0-9]{64}$/);
    expect(res.drawnClubIds).toHaveLength(4);
    expect(new Set(res.drawnClubIds).size).toBe(4);
    expect(res.canStart).toBe(true);
    expect(replaceParticipantsByOriginTypes).toHaveBeenCalledTimes(1);
    expect(recordAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'COMPETITION_PARTICIPANTS_DRAWN',
      }),
    );
  });

  it('MAT-AUT-01 / CMP-QLF-02: bloqueia commissioner e rejeita sorteio quando contingência não é RANDOM', async () => {
    const { useCase } = buildSetup('RANDOM');
    await expect(
      useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u-comm',
        actorRole: FederationMemberRole.COMMISSIONER,
      }),
    ).rejects.toBeInstanceOf(CompetitionManagementForbiddenError);

    const manualSetup = buildSetup('MANUAL');
    await expect(
      manualSetup.useCase.execute({
        federationId: 'fed-1',
        competitionId: 'cup-1',
        actorUserId: 'u-owner',
        actorRole: FederationMemberRole.OWNER,
      }),
    ).rejects.toBeInstanceOf(CompetitionDrawNotAvailableError);
  });
});
