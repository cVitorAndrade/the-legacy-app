import { Prisma } from '@repo/database';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  MatchComplementAlreadySubmittedError,
  MatchIdempotencyConflictError,
  MatchInvalidIdempotencyKeyError,
  MatchStatusInvalidError,
} from 'src/modules/match/application/errors/match.errors';
import {
  MatchConflict,
  MatchConflictAttachment,
  MatchConflictEvidenceRequest,
} from 'src/modules/match/domain/entities/match-conflict.entity';
import { MatchEvent } from 'src/modules/match/domain/entities/match-event.entity';
import { MatchPlayerAppearance } from 'src/modules/match/domain/entities/match-player-appearance.entity';
import { MatchReport } from 'src/modules/match/domain/entities/match-report.entity';
import { Match } from 'src/modules/match/domain/entities/match.entity';
import { PlayerSuspension } from 'src/modules/match/domain/entities/player-suspension.entity';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { PrismaMatchMapper } from './database/prisma/mappers/prisma-match.mapper';
import {
  PrismaMatchConflictRepository,
  PrismaMatchRepository,
  PrismaMatchRoundRepository,
  PrismaPlayerSuspensionRepository,
} from './database/prisma/repositories/prisma-match.repository';
import { FederationMatchesController } from './http/controllers/federation-matches.controller';
import {
  ApplyWalkoverRequestDto,
  ExtendCompetitionRoundRequestDto,
  GetMatchesOverviewQueryDto,
  OpenMatchConflictRequestDto,
  RectifyMatchRequestDto,
  SubmitMatchReportRequestDto,
} from './http/dtos/match.dto';
import { BullMqMatchTimerScheduler } from './queues/bullmq-match-timer.scheduler';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';
const UUID_4 = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2027-01-02T12:00:00.000Z');

describe('Match Infrastructure Layer (Mapper, Repositories, BullMQ Scheduler, DTOs, Controller)', () => {
  describe('PrismaMatchMapper', () => {
    it('realiza round-trip completo de Match, MatchReport (com DbNull e JSON corrompido), Event, Appearance, Conflict, Suspension e Round', () => {
      const match = new Match(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          stageId: 'stage-1',
          competitionRoundId: 'round-1',
          roundNumber: 1,
          homeClubId: 'club-h',
          awayClubId: 'club-a',
          homeScore: 2,
          awayScore: 1,
          outcomeKind: 'normal',
          status: 'confirmed',
          confirmedAt: NOW,
          technicalStatsJson: { possessionHome: 55, possessionAway: 45 },
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      const updateData = PrismaMatchMapper.toMatchUpdateData(match);
      expect(updateData.homeScore).toBe(2);
      expect(updateData.technicalStatsJson).toEqual({
        possessionHome: 55,
        possessionAway: 45,
      });

      const matchWithNullStats = match.withUpdate({ technicalStatsJson: null });
      expect(
        PrismaMatchMapper.toMatchUpdateData(matchWithNullStats)
          .technicalStatsJson,
      ).toBe(Prisma.DbNull);

      const roundTripMatch = PrismaMatchMapper.toMatchDomain({
        id: 'match-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        groupId: null,
        knockoutTieId: null,
        competitionRoundId: 'round-1',
        roundNumber: 1,
        legNumber: null,
        homeClubId: 'club-h',
        awayClubId: 'club-a',
        homeScore: 2,
        awayScore: 1,
        penaltiesHome: null,
        penaltiesAway: null,
        outcomeKind: 'normal',
        status: 'confirmed',
        registrationMethod: 'manual',
        scheduleStatus: 'unscheduled',
        scheduledAt: null,
        proposedByClubId: null,
        serverRoom: null,
        scheduleNote: null,
        autoApprovalAt: null,
        complementSubmittedAt: null,
        complementSubmittedByUserId: null,
        confirmedAt: NOW,
        rectifiedAt: null,
        rectifiedByUserId: null,
        motmPlayerId: null,
        technicalStatsJson: { possessionHome: 55 },
        version: 2,
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(roundTripMatch.id).toBe('match-1');
      expect(roundTripMatch.version).toBe(2);
      expect(roundTripMatch.technicalStatsJson).toEqual({ possessionHome: 55 });

      const report = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          submittedByUserId: 'user-1',
          submittedByClubId: 'club-h',
          reportRole: 'primary',
          method: 'manual',
          homeScore: 2,
          awayScore: 1,
          proposedEvents: [
            {
              clubId: 'club-h',
              playerId: 'p-1',
              relatedPlayerId: null,
              type: 'goal',
              goalStyle: 'normal',
              minute: 33,
            },
          ],
          proposedAppearances: null,
          technicalStatsJson: null,
          idempotencyKey: 'idem-key-1234',
          submittedAt: NOW,
          createdAt: NOW,
        },
        'rep-1',
      );
      const repData = PrismaMatchMapper.toReportPersistence(report);
      expect(repData.proposedAppearancesJson).toBe(Prisma.DbNull);
      expect(repData.technicalStatsJson).toBe(Prisma.DbNull);

      // Dados corrompidos no JSON são filtrados com segurança sem lançar
      const mappedReport = PrismaMatchMapper.toReportDomain({
        id: 'rep-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        matchId: 'match-1',
        submittedByUserId: 'user-1',
        submittedByClubId: 'club-h',
        reportRole: 'primary',
        method: 'manual',
        homeScore: 2,
        awayScore: 1,
        penaltiesHome: null,
        penaltiesAway: null,
        proposedEventsJson: [
          null,
          'invalid',
          { clubId: 'club-h', type: 'goal', playerId: 'p-1', minute: 12 },
        ],
        proposedAppearancesJson: [
          'corrupted',
          {
            clubId: 'club-h',
            playerId: 'p-1',
            isStarter: true,
            participated: true,
            playedPosition: 'CF',
            isGoalkeeperAppearance: false,
            rating: 7.5,
            isMotm: true,
          },
        ],
        motmPlayerId: 'p-1',
        technicalStatsJson: 'not-an-object',
        note: null,
        isWalkoverRequest: false,
        walkoverWinnerSide: null,
        idempotencyKey: 'idem-key-1234',
        submittedAt: NOW,
        createdAt: NOW,
      });
      expect(mappedReport.proposedEvents).toHaveLength(1);
      expect(mappedReport.proposedAppearances).toHaveLength(1);
      expect(mappedReport.technicalStatsJson).toBeNull();

      const ev = new MatchEvent(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          clubId: 'club-h',
          playerId: null,
          relatedPlayerId: null,
          type: 'own_goal',
          goalStyle: null,
          minute: 45,
          createdAt: NOW,
        },
        'ev-1',
      );
      expect(PrismaMatchMapper.toEventPersistence(ev).type).toBe('own_goal');

      const app = new MatchPlayerAppearance(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          clubId: 'club-h',
          playerId: 'p-1',
          isStarter: true,
          participated: true,
          playedPosition: 'GK',
          isGoalkeeperAppearance: true,
          rating: 8.2,
          isMotm: true,
          source: 'manual',
          createdAt: NOW,
          updatedAt: NOW,
        },
        'app-1',
      );
      expect(
        Number(PrismaMatchMapper.toAppearancePersistence(app).rating),
      ).toBe(8.2);

      const conflict = new MatchConflict(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          scope: 'layer1',
          openedByUserId: 'user-2',
          reason: 'Placar diverge do print final da partida.',
          discrepancies: [
            {
              layer: 'layer1',
              field: 'score',
              summary: 'Placar divergente',
            },
          ],
          openedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'conf-1',
      );
      expect(
        PrismaMatchMapper.toConflictPersistence(conflict).officialEventsJson,
      ).toBe(Prisma.DbNull);

      const reqEv = new MatchConflictEvidenceRequest(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          conflictId: 'conf-1',
          requestedByUserId: 'admin-1',
          targetSide: 'both',
          message: 'Enviem print do placar e cartões.',
          createdAt: NOW,
          updatedAt: NOW,
        },
        'req-1',
      );
      expect(
        PrismaMatchMapper.toEvidenceRequestPersistence(reqEv).targetSide,
      ).toBe('both');

      const att = new MatchConflictAttachment(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          matchId: 'match-1',
          conflictId: 'conf-1',
          uploadedByUserId: 'user-1',
          storageKey: 'proofs/fed-1/match-1/a.webp',
          mimeType: 'image/webp',
          sizeBytes: 12000,
          sha256: 'a'.repeat(64),
          createdAt: NOW,
        },
        'att-1',
      );
      expect(
        PrismaMatchMapper.toConflictAttachmentPersistence(att).sizeBytes,
      ).toBe(12000);

      const susp = new PlayerSuspension(
        {
          federationId: 'fed-1',
          seasonId: 'season-1',
          competitionId: 'comp-1',
          playerId: 'p-1',
          clubId: 'club-h',
          sourceMatchId: 'match-1',
          reason: 'direct_red',
          cardScopeApplied: 'per_competition',
          matchesRequired: 1,
          matchesServed: 0,
          status: 'active',
          createdAt: NOW,
          updatedAt: NOW,
        },
        'susp-1',
      );
      expect(PrismaMatchMapper.toSuspensionPersistence(susp).reason).toBe(
        'direct_red',
      );

      const round = PrismaMatchMapper.toRoundDomain({
        id: 'round-1',
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'comp-1',
        stageId: 'stage-1',
        roundNumber: 1,
        label: 'Rodada 1',
        status: 'open',
        opensAt: NOW,
        closesAt: new Date(NOW.getTime() + 86_400_000),
        graceEndsAt: null,
        extendedClosesAt: null,
        closedAt: null,
        payrollBilledAt: null,
        trainingProcessedAt: null,
        version: 1,
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(round.status).toBe('open');
    });
  });

  describe('Prisma Repositories (multi-tenant e tradução de erros)', () => {
    it('PLT-TEN-01: PrismaMatchRepository filtra por federationId e traduz P2002 de complemento e idempotencyKey', async () => {
      const matchFindFirst = jest.fn().mockResolvedValue(null);
      const matchUpdateMany = jest.fn().mockResolvedValue({ count: 0 });
      const matchCount = jest.fn().mockResolvedValue(0);
      const matchFindMany = jest.fn().mockResolvedValue([]);
      const matchReportCreate = jest.fn();
      const queryRaw = jest.fn().mockResolvedValue([]);
      const prismaMock = {
        match: {
          findFirst: matchFindFirst,
          updateMany: matchUpdateMany,
          count: matchCount,
          findMany: matchFindMany,
        },
        matchReport: {
          create: matchReportCreate,
        },
        $queryRaw: queryRaw,
      } as unknown as PrismaService;

      const repo = new PrismaMatchRepository(prismaMock);

      expect(await repo.findById('fed-1', 'match-1')).toBeNull();
      expect(matchFindFirst).toHaveBeenCalledWith({
        where: { id: 'match-1', federationId: 'fed-1' },
      });

      expect(await repo.lockMatchForUpdate('fed-1', 'match-1')).toBeNull();
      expect(queryRaw).toHaveBeenCalledTimes(1);

      const match = new Match(
        {
          federationId: 'fed-1',
          seasonId: 's-1',
          competitionId: 'c-1',
          stageId: 'st-1',
          homeClubId: 'h',
          awayClubId: 'a',
          createdAt: NOW,
          updatedAt: NOW,
        },
        'match-1',
      );
      expect(await repo.saveWithOptimisticLock(match, 1)).toBe(false);
      expect(matchUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'match-1', federationId: 'fed-1', version: 1 },
        }),
      );

      await repo.listPaginated({
        federationId: 'fed-1',
        seasonId: 's-1',
        competitionId: 'c-1',
        status: 'scheduled',
        clubId: 'h',
        clubIdsSearch: ['h', 'a'],
        page: 1,
        limit: 20,
      });
      expect(matchCount).toHaveBeenCalledTimes(1);

      const rep = new MatchReport(
        {
          federationId: 'fed-1',
          seasonId: 's-1',
          matchId: 'match-1',
          submittedByUserId: 'u-1',
          reportRole: 'complement',
          method: 'manual',
          homeScore: 1,
          awayScore: 0,
          idempotencyKey: 'idem-key-1234',
          submittedAt: NOW,
          createdAt: NOW,
        },
        'rep-1',
      );
      matchReportCreate.mockRejectedValueOnce({
        code: 'P2002',
        meta: { constraint: 'mrep_single_complement_per_match_key' },
      });
      await expect(repo.createReport(rep)).rejects.toBeInstanceOf(
        MatchComplementAlreadySubmittedError,
      );

      matchReportCreate.mockRejectedValueOnce({
        code: 'P2002',
        meta: { target: ['federationId', 'idempotencyKey'] },
      });
      await expect(repo.createReport(rep)).rejects.toBeInstanceOf(
        MatchIdempotencyConflictError,
      );
    });

    it('PLT-TEN-01: PrismaMatchConflictRepository traduz P2002 de conflito único aberto e PrismaMatchRoundRepository / SuspensionRepository escopam por federationId', async () => {
      const roundFindFirst = jest.fn().mockResolvedValue(null);
      const suspFindMany = jest.fn().mockResolvedValue([]);
      const prismaMock = {
        matchConflict: {
          create: jest.fn().mockRejectedValue({
            code: 'P2002',
            meta: { constraint: 'mcnf_single_open_per_match_key' },
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        competitionRound: {
          findFirst: roundFindFirst,
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        playerSuspension: {
          findMany: suspFindMany,
        },
      } as unknown as PrismaService;

      const conflictRepo = new PrismaMatchConflictRepository(prismaMock);
      const conflict = new MatchConflict(
        {
          federationId: 'fed-1',
          seasonId: 's-1',
          matchId: 'm-1',
          scope: 'layer1',
          openedByUserId: 'u-1',
          reason: 'Placar diverge completamente.',
          openedAt: NOW,
          createdAt: NOW,
          updatedAt: NOW,
        },
        'c-1',
      );
      await expect(conflictRepo.create(conflict)).rejects.toBeInstanceOf(
        MatchStatusInvalidError,
      );

      const roundRepo = new PrismaMatchRoundRepository(prismaMock);
      expect(await roundRepo.findById('fed-1', 'round-1')).toBeNull();
      expect(roundFindFirst).toHaveBeenCalledWith({
        where: { id: 'round-1', federationId: 'fed-1' },
      });

      const suspRepo = new PrismaPlayerSuspensionRepository(prismaMock);
      expect(
        await suspRepo.listActiveForClubs({
          federationId: 'fed-1',
          seasonId: 's-1',
          clubIds: [],
        }),
      ).toEqual([]);
      await suspRepo.listActiveForClubs({
        federationId: 'fed-1',
        seasonId: 's-1',
        clubIds: ['club-1'],
      });
      const suspWhereArg = (
        suspFindMany.mock.calls[0] as [{ where: Record<string, unknown> }]
      )[0].where;
      expect(suspWhereArg).toMatchObject({
        federationId: 'fed-1',
        seasonId: 's-1',
        status: 'active',
      });
    });
  });

  describe('BullMqMatchTimerScheduler (modo test/no-op)', () => {
    it('opera em modo no-op seguro em NODE_ENV=test ou sem REDIS_URL', async () => {
      const envConfig = {
        getRedisUrl: jest.fn().mockReturnValue(null),
        getNodeEnv: jest.fn().mockReturnValue('test'),
      } as unknown as EnvConfig;
      const clock: Clock = {
        now: () => NOW,
        nowMs: () => NOW.getTime(),
      };
      const scheduler = new BullMqMatchTimerScheduler(envConfig, clock);
      scheduler.onModuleInit();
      scheduler.registerHandler(() => Promise.resolve());
      await expect(
        scheduler.scheduleMatchAutoApproval({
          federationId: 'fed-1',
          seasonId: 's-1',
          matchId: 'm-1',
          runAt: new Date(NOW.getTime() + 60_000),
        }),
      ).resolves.toBeUndefined();
      await expect(
        scheduler.cancelMatchAutoApproval('m-1'),
      ).resolves.toBeUndefined();
      await expect(
        scheduler.scheduleRoundLifecycleTimer({
          kind: 'round_expire_eval',
          federationId: 'fed-1',
          seasonId: 's-1',
          roundId: 'r-1',
          runAt: new Date(NOW.getTime() + 60_000),
        }),
      ).resolves.toBeUndefined();
      await expect(scheduler.cancelRoundTimers('r-1')).resolves.toBeUndefined();
      await expect(scheduler.onModuleDestroy()).resolves.toBeUndefined();
    });
  });

  describe('HTTP DTOs — limites exatos (class-validator)', () => {
    it('MAT-RPT-01 / T01-09: valida limites de placar (0..30), pênaltis (0..50), rating (1.0..10.0) e posições oficiais PES 6 (sem SWB)', async () => {
      const valid = plainToInstance(SubmitMatchReportRequestDto, {
        expectedVersion: 1,
        method: 'manual',
        homeScore: 30,
        awayScore: 0,
        penaltiesHome: 50,
        penaltiesAway: 49,
        events: [
          {
            clubId: UUID_1,
            playerId: UUID_2,
            type: 'goal',
            goalStyle: 'normal',
            minute: 120,
          },
        ],
        appearances: [
          {
            clubId: UUID_1,
            playerId: UUID_2,
            isStarter: true,
            participated: true,
            playedPosition: 'CB',
            isGoalkeeperAppearance: false,
            rating: 7.2,
            isMotm: true,
            source: 'manual',
          },
        ],
      });
      expect(await validate(valid)).toHaveLength(0);

      const invalid = plainToInstance(SubmitMatchReportRequestDto, {
        expectedVersion: 0,
        homeScore: 31,
        awayScore: -1,
        penaltiesHome: 51,
        penaltiesAway: -1,
        events: [
          {
            clubId: UUID_1,
            playerId: UUID_2,
            type: 'goal',
            minute: 121,
          },
        ],
        appearances: [
          {
            clubId: UUID_1,
            playerId: UUID_2,
            isStarter: true,
            participated: true,
            playedPosition: 'SWB',
            isGoalkeeperAppearance: false,
            rating: 10.1,
            isMotm: false,
          },
        ],
      });
      const errs = await validate(invalid);
      expect(errs.length).toBeGreaterThanOrEqual(5);
    });

    it('MAT-PRZ-01 / MAT-WO-01 / MAT-RET-01: valida limites exatos de justificativa, extendHours e query pagination', async () => {
      expect(
        await validate(
          plainToInstance(OpenMatchConflictRequestDto, {
            expectedVersion: 1,
            reason: '12',
          }),
        ),
      ).not.toHaveLength(0);
      expect(
        await validate(
          plainToInstance(OpenMatchConflictRequestDto, {
            expectedVersion: 1,
            reason: '123',
          }),
        ),
      ).toHaveLength(0);

      expect(
        await validate(
          plainToInstance(ApplyWalkoverRequestDto, {
            expectedVersion: 1,
            outcomeKind: 'wo_home',
            justification: 'ab',
          }),
        ),
      ).not.toHaveLength(0);
      expect(
        await validate(
          plainToInstance(RectifyMatchRequestDto, {
            expectedVersion: 1,
            outcomeKind: 'wo_home',
            justification: 'Comprovado não comparecimento do adversário.',
          }),
        ),
      ).toHaveLength(0);

      expect(
        await validate(
          plainToInstance(ExtendCompetitionRoundRequestDto, {
            expectedVersion: 1,
            extendHours: 0,
          }),
        ),
      ).not.toHaveLength(0);
      expect(
        await validate(
          plainToInstance(ExtendCompetitionRoundRequestDto, {
            expectedVersion: 1,
            extendHours: 72,
          }),
        ),
      ).toHaveLength(0);
      expect(
        await validate(
          plainToInstance(ExtendCompetitionRoundRequestDto, {
            expectedVersion: 1,
            extendHours: 73,
          }),
        ),
      ).not.toHaveLength(0);

      const query = plainToInstance(GetMatchesOverviewQueryDto, {
        page: '1',
        limit: '50',
        onlyMyClub: 'true',
      });
      expect(query.onlyMyClub).toBe(true);
      expect(await validate(query)).toHaveLength(0);
    });
  });

  describe('FederationMatchesController', () => {
    function makeController() {
      const mocks = {
        getOverviewUseCase: { execute: jest.fn().mockResolvedValue({ ok: 1 }) },
        getMatchDetailUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 2 }),
        },
        manageScheduleUseCase: {
          propose: jest.fn().mockResolvedValue({ ok: 3 }),
          accept: jest.fn().mockResolvedValue({ ok: 4 }),
        },
        submitReportUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 5 }),
        },
        confirmReportUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 6 }),
        },
        openConflictUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 7 }),
        },
        resolveConflictUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 8 }),
        },
        manageEvidenceUseCase: {
          requestEvidence: jest.fn().mockResolvedValue({ ok: 9 }),
          addAttachment: jest.fn().mockResolvedValue({ ok: 10 }),
        },
        applyWalkoverUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 11 }),
        },
        rectifyMatchUseCase: {
          execute: jest.fn().mockResolvedValue({ ok: 12 }),
        },
        manageRoundsUseCase: {
          listByCompetition: jest.fn().mockResolvedValue({ ok: 13 }),
          openRound: jest.fn().mockResolvedValue({ ok: 14 }),
          updateSchedule: jest.fn().mockResolvedValue({ ok: 15 }),
          extendRoundOnce: jest.fn().mockResolvedValue({ ok: 16 }),
          closeRound: jest.fn().mockResolvedValue({ ok: 17 }),
        },
      };
      const controller = new FederationMatchesController(
        mocks.getOverviewUseCase as never,
        mocks.getMatchDetailUseCase as never,
        mocks.manageScheduleUseCase as never,
        mocks.submitReportUseCase as never,
        mocks.confirmReportUseCase as never,
        mocks.openConflictUseCase as never,
        mocks.resolveConflictUseCase as never,
        mocks.manageEvidenceUseCase as never,
        mocks.applyWalkoverUseCase as never,
        mocks.rectifyMatchUseCase as never,
        mocks.manageRoundsUseCase as never,
      );
      return { controller, mocks };
    }

    it('rejeita Idempotency-Key ausente/curta/longa em submitReport e openConflict e delega com federationId do contexto autenticado', async () => {
      const { controller, mocks } = makeController();
      const access = {
        federationId: UUID_1,
        userId: UUID_4,
        role: FederationMemberRole.OWNER,
        memberStatus: 'staff' as const,
        clubId: UUID_2,
        memberId: UUID_3,
      };
      const user = {
        id: UUID_4,
        email: 'owner@test.local',
        name: 'Owner',
        username: 'owner_test',
        role: 'USER' as const,
        sessionId: UUID_1,
      };

      await expect(
        controller.submitReport(
          access,
          user,
          UUID_3,
          '123',
          { expectedVersion: 1, method: 'manual', homeScore: 2, awayScore: 1 },
          '127.0.0.1',
        ),
      ).rejects.toBeInstanceOf(MatchInvalidIdempotencyKeyError);

      await expect(
        controller.openConflict(
          access,
          user,
          UUID_3,
          undefined,
          { expectedVersion: 1, reason: 'Placar diverge completamente.' },
          '127.0.0.1',
        ),
      ).rejects.toBeInstanceOf(MatchInvalidIdempotencyKeyError);

      await controller.submitReport(
        access,
        user,
        UUID_3,
        '  valid-idempotency-key-01  ',
        { expectedVersion: 1, method: 'manual', homeScore: 2, awayScore: 1 },
        '127.0.0.1',
      );
      expect(mocks.submitReportUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          federationId: UUID_1,
          actorUserId: UUID_4,
          idempotencyKey: 'valid-idempotency-key-01',
        }),
      );

      await controller.getMatchesOverview(access, user, {});
      await controller.getMatchDetail(access, user, UUID_3);
      await controller.proposeSchedule(
        access,
        user,
        UUID_3,
        { expectedVersion: 1, scheduledAt: NOW.toISOString() },
        '127.0.0.1',
      );
      await controller.acceptSchedule(
        access,
        user,
        UUID_3,
        { expectedVersion: 1 },
        '127.0.0.1',
      );
      await controller.confirmReport(
        access,
        user,
        UUID_3,
        'idem-confirm-1234',
        { expectedVersion: 1, mode: 'confirm' },
        '127.0.0.1',
      );
      await controller.openConflict(
        access,
        user,
        UUID_3,
        'idem-conflict-1234',
        { expectedVersion: 1, reason: 'Placar diverge completamente.' },
        '127.0.0.1',
      );
      await controller.resolveConflict(
        access,
        user,
        UUID_3,
        UUID_4,
        {
          expectedMatchVersion: 2,
          expectedConflictVersion: 1,
          verdict: 'accept_home',
          justification: 'Print confirma vitória do mandante.',
        },
        '127.0.0.1',
      );
      await controller.requestConflictEvidence(
        access,
        user,
        UUID_3,
        UUID_4,
        { targetSide: 'both', message: 'Enviem print do placar final.' },
        '127.0.0.1',
      );
      await controller.addConflictAttachment(
        access,
        user,
        UUID_3,
        UUID_4,
        {
          storageKey: 'proofs/a.webp',
          mimeType: 'image/webp',
          sizeBytes: 2048,
          sha256: 'a'.repeat(64),
        },
        '127.0.0.1',
      );
      await controller.applyWalkover(
        access,
        user,
        UUID_3,
        {
          expectedVersion: 1,
          outcomeKind: 'wo_home',
          justification: 'Adversário não compareceu no horário combinado.',
        },
        '127.0.0.1',
      );
      await controller.rectifyMatch(
        access,
        user,
        UUID_3,
        {
          expectedVersion: 2,
          outcomeKind: 'wo_home',
          justification: 'Retificando W.O. duplo após comprovação.',
        },
        '127.0.0.1',
      );
      await controller.listCompetitionRounds(access, UUID_2);
      await controller.openRound(
        access,
        user,
        UUID_2,
        { expectedVersion: 1 },
        '127.0.0.1',
      );
      await controller.updateRoundSchedule(
        access,
        user,
        UUID_2,
        { expectedVersion: 1 },
        '127.0.0.1',
      );
      await controller.extendRoundOnce(
        access,
        user,
        UUID_2,
        { expectedVersion: 1, extendHours: 24 },
        '127.0.0.1',
      );
      await controller.closeRound(
        access,
        user,
        UUID_2,
        { expectedVersion: 1 },
        '127.0.0.1',
      );

      expect(mocks.manageRoundsUseCase.closeRound).toHaveBeenCalledWith(
        expect.objectContaining({ federationId: UUID_1, roundId: UUID_2 }),
      );
    });
  });
});
