import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';
import { SyncKnockoutTieOutcomeUseCase } from './../src/modules/competition/application/use-cases/sync-knockout-tie-outcome/sync-knockout-tie-outcome.use-case';
import { MatchVersionConflictError } from './../src/modules/match/application/errors/match.errors';
import { MatchLifecycleOrchestratorService } from './../src/modules/match/application/services/match-lifecycle-orchestrator.service';
import { ApplyWalkoverUseCase } from './../src/modules/match/application/use-cases/apply-walkover/apply-walkover.use-case';
import { RectifyMatchUseCase } from './../src/modules/match/application/use-cases/rectify-match/rectify-match.use-case';
import { SubmitMatchReportUseCase } from './../src/modules/match/application/use-cases/submit-match-report/submit-match-report.use-case';
import { FederationMemberRole } from './../src/shared/domain/enums/federation-member-role.enum';
import { PrismaService } from './../src/shared/infrastructure/database/prisma/prisma.service';

async function cleanupSyntheticFederation(
  prisma: PrismaService,
  params: { federationId: string; userIds: readonly string[] },
): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run test cleanup with NODE_ENV=production');
  }
  if (!params.federationId.startsWith('test-fed-8c1-')) {
    throw new Error(
      `Refusing to cleanup non-synthetic federationId: ${params.federationId}`,
    );
  }
  for (const userId of params.userIds) {
    if (!userId.startsWith('test-8c1-')) {
      throw new Error(`Refusing to cleanup non-synthetic userId: ${userId}`);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL session_replication_role = 'replica'`;
    await tx.matchAiExtractionTelemetry.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.financialLedgerEntry.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.auditLog.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.$executeRaw`SET LOCAL session_replication_role = 'origin'`;

    await tx.playerSuspension.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchConflictAttachment.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchConflictEvidenceRequest.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchConflict.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchPlayerAppearance.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchEvent.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchReportAttachment.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.matchReport.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.match.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competitionRound.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.trophy.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competitionParticipant.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.knockoutTie.updateMany({
      where: { federationId: params.federationId },
      data: {
        nextTieId: null,
        nextTieSlot: null,
        loserNextTieId: null,
        loserNextTieSlot: null,
      },
    });
    await tx.knockoutTie.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.knockoutRound.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.stageStanding.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.stageGroup.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.outboxEvent.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.seasonDivisionPayrollBilling.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.financeIdempotencyRecord.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubFinancialAccount.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubPlayer.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.seasonClub.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competitionStage.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competition.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competitionSeries.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.federationMember.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.player.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.club.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.season.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.federation.deleteMany({
      where: { id: params.federationId },
    });
    await tx.user.deleteMany({
      where: { id: { in: [...params.userIds] } },
    });
  });
}

describe('Match Core, Round Auto-Closing, Concurrency & Rectification (Real PostgreSQL E2E)', () => {
  let moduleFixture: TestingModule;
  let prisma: PrismaService;
  let submitMatchReportUseCase: SubmitMatchReportUseCase;
  let applyWalkoverUseCase: ApplyWalkoverUseCase;
  let rectifyMatchUseCase: RectifyMatchUseCase;
  let orchestrator: MatchLifecycleOrchestratorService;
  let syncKnockoutTieOutcomeUseCase: SyncKnockoutTieOutcomeUseCase;

  const suffix = randomUUID().slice(0, 8);
  const ownerId = `test-8c1-owner-${suffix}`;
  const userA1 = `test-8c1-a1-${suffix}`;
  const userA2 = `test-8c1-a2-${suffix}`;
  const userB1 = `test-8c1-b1-${suffix}`;
  const userB2 = `test-8c1-b2-${suffix}`;
  const allUserIds = [ownerId, userA1, userA2, userB1, userB2];

  const federationId = `test-fed-8c1-${suffix}`;
  const seasonId = randomUUID();
  const seriesAId = randomUUID();
  const seriesBId = randomUUID();
  const compAId = randomUUID();
  const compBId = randomUUID();
  const stageAId = randomUUID();
  const stageBId = randomUUID();
  const roundA1Id = randomUUID();
  const roundA2Id = randomUUID();
  const roundB1Id = randomUUID();

  const clubA1Id = randomUUID();
  const clubA2Id = randomUUID();
  const clubB1Id = randomUUID();
  const clubB2Id = randomUUID();

  const playerA1Id = randomUUID();
  const playerA2Id = randomUUID();
  const playerB1Id = randomUUID();
  const playerB2Id = randomUUID();

  const matchA1Id = randomUUID();
  const matchB1Id = randomUUID();
  const matchB2Id = randomUUID();

  const now = new Date();
  const opensAt = new Date(now.getTime() - 60 * 60 * 1000);
  const closesAt = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const graceEndsAt = new Date(now.getTime() + 60 * 60 * 60 * 1000);

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    prisma = moduleFixture.get(PrismaService);
    submitMatchReportUseCase = moduleFixture.get(SubmitMatchReportUseCase);
    applyWalkoverUseCase = moduleFixture.get(ApplyWalkoverUseCase);
    rectifyMatchUseCase = moduleFixture.get(RectifyMatchUseCase);
    orchestrator = moduleFixture.get(MatchLifecycleOrchestratorService);
    syncKnockoutTieOutcomeUseCase = moduleFixture.get(
      SyncKnockoutTieOutcomeUseCase,
    );

    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          name: 'Owner 8C1',
          email: `owner-8c1-${suffix}@e2e.test`,
          username: `owner_8c1_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: userA1,
          name: 'Tech A1',
          email: `a1-8c1-${suffix}@e2e.test`,
          username: `a1_8c1_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: userA2,
          name: 'Tech A2',
          email: `a2-8c1-${suffix}@e2e.test`,
          username: `a2_8c1_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: userB1,
          name: 'Tech B1',
          email: `b1-8c1-${suffix}@e2e.test`,
          username: `b1_8c1_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: userB2,
          name: 'Tech B2',
          email: `b2-8c1-${suffix}@e2e.test`,
          username: `b2_8c1_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.federation.create({
      data: {
        id: federationId,
        ownerId,
        name: `Fed 8C1 ${suffix}`,
        slug: `fed-8c1-${suffix}`,
        visibility: 'private',
        isPublic: false,
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: { mode: 'self_pick' },
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        economyModel: 'Economia Completa',
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.season.create({
      data: {
        id: seasonId,
        federationId,
        number: 1,
        name: 'Temporada 1',
        status: 'active',
        launchMode: 'active_season',
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: {
          economyEnabled: true,
          payrollEnabled: true,
          winBonusEnabled: true,
          winBonusAmount: 300_000,
          drawBonusEnabled: true,
          drawBonusAmount: 100_000,
          goalScoredBonusEnabled: true,
          goalScoredBonusAmount: 50_000,
          cleanSheetBonusEnabled: true,
          cleanSheetBonusAmount: 100_000,
          lossPenaltyEnabled: false,
          lossPenaltyAmount: 0,
        },
        operationsConfig: {
          registerMode: 'any',
          approvalMode: 'auto_timed',
          autoApprovalHours: 24,
          autoConfirmMatchingScore: true,
          requireScoreScreenshot: false,
          playerRatingsMode: 'optional',
          resultDetailLevel: 'full_with_cards',
          conflictResolver: 'admin_or_commissioner',
          woDefaultWinnerGoals: 3,
          woFineEnabled: true,
          woFineAmount: 250_000,
          postRoundGraceHours: 12,
          expireAction: 'auto_wo',
          autoOpenNextRound: true,
        },
        draftConfig: {},
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.competitionSeries.createMany({
      data: [
        {
          id: seriesAId,
          federationId,
          kind: 'league',
          name: 'Série A',
          acronym: 'SEA',
          color: '#22C55E',
          divisionLevel: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: seriesBId,
          federationId,
          kind: 'league',
          name: 'Série B',
          acronym: 'SEB',
          color: '#3B82F6',
          divisionLevel: 2,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.competition.createMany({
      data: [
        {
          id: compAId,
          federationId,
          seasonId,
          seriesId: seriesAId,
          kind: 'league',
          name: 'Série A',
          acronym: 'SEA',
          color: '#22C55E',
          divisionLevel: 1,
          clubsCount: 4,
          format: 'points',
          status: 'active',
          scheduleConfig: { autoOpenNextRound: true },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: compBId,
          federationId,
          seasonId,
          seriesId: seriesBId,
          kind: 'league',
          name: 'Série B',
          acronym: 'SEB',
          color: '#3B82F6',
          divisionLevel: 2,
          clubsCount: 4,
          format: 'points',
          status: 'active',
          scheduleConfig: { autoOpenNextRound: true },
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.competitionStage.createMany({
      data: [
        {
          id: stageAId,
          federationId,
          competitionId: compAId,
          name: 'Pontos Corridos A',
          order: 1,
          type: 'LEAGUE',
          status: 'active',
          config: { pointsWin: 3, pointsDraw: 1, pointsLoss: 0 },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: stageBId,
          federationId,
          competitionId: compBId,
          name: 'Pontos Corridos B',
          order: 1,
          type: 'LEAGUE',
          status: 'active',
          config: { pointsWin: 3, pointsDraw: 1, pointsLoss: 0 },
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.competitionRound.createMany({
      data: [
        {
          id: roundA1Id,
          federationId,
          seasonId,
          competitionId: compAId,
          stageId: stageAId,
          roundNumber: 1,
          label: 'Rodada 1',
          status: 'open',
          opensAt,
          closesAt,
          graceEndsAt,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: roundA2Id,
          federationId,
          seasonId,
          competitionId: compAId,
          stageId: stageAId,
          roundNumber: 2,
          label: 'Rodada 2',
          status: 'pending',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: roundB1Id,
          federationId,
          seasonId,
          competitionId: compBId,
          stageId: stageBId,
          roundNumber: 1,
          label: 'Rodada 1',
          status: 'open',
          opensAt,
          closesAt,
          graceEndsAt,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.club.createMany({
      data: [
        {
          id: clubA1Id,
          federationId,
          optClubIndex: 1,
          name: 'Milan A1',
          abbreviation: 'MA1',
          isEconomyFrozen: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: clubA2Id,
          federationId,
          optClubIndex: 2,
          name: 'Inter A2',
          abbreviation: 'IA2',
          isEconomyFrozen: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: clubB1Id,
          federationId,
          optClubIndex: 3,
          name: 'Roma B1',
          abbreviation: 'RB1',
          isEconomyFrozen: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: clubB2Id,
          federationId,
          optClubIndex: 4,
          name: 'Lazio B2',
          abbreviation: 'LB2',
          isEconomyFrozen: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.federationMember.createMany({
      data: [
        {
          id: randomUUID(),
          federationId,
          userId: ownerId,
          role: 'owner',
          status: 'staff',
          joinedAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          userId: userA1,
          role: 'member',
          status: 'bound',
          clubId: clubA1Id,
          joinedAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          userId: userA2,
          role: 'member',
          status: 'bound',
          clubId: clubA2Id,
          joinedAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          userId: userB1,
          role: 'member',
          status: 'bound',
          clubId: clubB1Id,
          joinedAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          userId: userB2,
          role: 'member',
          status: 'bound',
          clubId: clubB2Id,
          joinedAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.seasonClub.createMany({
      data: [
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubA1Id,
          divisionCompetitionId: compAId,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubA2Id,
          divisionCompetitionId: compAId,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubB1Id,
          divisionCompetitionId: compBId,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubB2Id,
          divisionCompetitionId: compBId,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.competitionParticipant.createMany({
      data: [
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compAId,
          clubId: clubA1Id,
          originType: 'division_member',
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compAId,
          clubId: clubA2Id,
          originType: 'division_member',
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compBId,
          clubId: clubB1Id,
          originType: 'division_member',
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compBId,
          clubId: clubB2Id,
          originType: 'division_member',
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.stageStanding.createMany({
      data: [
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compAId,
          stageId: stageAId,
          clubId: clubA1Id,
          position: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compAId,
          stageId: stageAId,
          clubId: clubA2Id,
          position: 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compBId,
          stageId: stageBId,
          clubId: clubB1Id,
          position: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          competitionId: compBId,
          stageId: stageBId,
          clubId: clubB2Id,
          position: 2,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.clubFinancialAccount.createMany({
      data: [clubA1Id, clubA2Id, clubB1Id, clubB2Id].map((clubId) => ({
        id: randomUUID(),
        federationId,
        clubId,
        accountingBalance: 5_000_000n,
        availableBalance: 5_000_000n,
        escrowReserved: 0n,
        lastSequence: 0,
        currentRoundNumber: 0,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })),
    });

    await prisma.player.createMany({
      data: [
        {
          id: playerA1Id,
          federationId,
          optPlayerId: 1001,
          name: 'Kaka',
          shirtName: 'KAKA',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 24,
          heightCm: 186,
          weightKg: 73,
          preferredFoot: 'R',
          favouredSide: 'B',
          injuryTolerance: 'A',
          registeredPosition: 'AM',
          playablePositions: ['AM'],
          attributes99: { attack: 88 },
          baseAttributes99: { attack: 88 },
          attributes8: { condition: 7 },
          baseAttributes8: { condition: 7 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 85,
          baseOverall: 85,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: playerA2Id,
          federationId,
          optPlayerId: 1002,
          name: 'Adriano',
          shirtName: 'ADRIANO',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 24,
          heightCm: 189,
          weightKg: 87,
          preferredFoot: 'L',
          favouredSide: 'S',
          injuryTolerance: 'B',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          attributes99: { attack: 95 },
          baseAttributes99: { attack: 95 },
          attributes8: { condition: 7 },
          baseAttributes8: { condition: 7 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 85,
          baseOverall: 85,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: playerB1Id,
          federationId,
          optPlayerId: 1003,
          name: 'Totti',
          shirtName: 'TOTTI',
          nationality: 'Italy',
          nationalityCode: 30,
          age: 30,
          heightCm: 180,
          weightKg: 82,
          preferredFoot: 'R',
          favouredSide: 'B',
          injuryTolerance: 'A',
          registeredPosition: 'SS',
          playablePositions: ['SS'],
          attributes99: { attack: 92 },
          baseAttributes99: { attack: 92 },
          attributes8: { condition: 7 },
          baseAttributes8: { condition: 7 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 85,
          baseOverall: 85,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: playerB2Id,
          federationId,
          optPlayerId: 1004,
          name: 'Pandev',
          shirtName: 'PANDEV',
          nationality: 'Macedonia',
          nationalityCode: 55,
          age: 23,
          heightCm: 184,
          weightKg: 75,
          preferredFoot: 'L',
          favouredSide: 'S',
          injuryTolerance: 'B',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          attributes99: { attack: 83 },
          baseAttributes99: { attack: 83 },
          attributes8: { condition: 7 },
          baseAttributes8: { condition: 7 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 85,
          baseOverall: 85,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.clubPlayer.createMany({
      data: [
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubA1Id,
          playerId: playerA1Id,
          shirtNumber: 22,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubA2Id,
          playerId: playerA2Id,
          shirtNumber: 10,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubB1Id,
          playerId: playerB1Id,
          shirtNumber: 10,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: randomUUID(),
          federationId,
          seasonId,
          clubId: clubB2Id,
          playerId: playerB2Id,
          shirtNumber: 19,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.match.createMany({
      data: [
        {
          id: matchA1Id,
          federationId,
          seasonId,
          competitionId: compAId,
          stageId: stageAId,
          competitionRoundId: roundA1Id,
          roundNumber: 1,
          homeClubId: clubA1Id,
          awayClubId: clubA2Id,
          status: 'scheduled',
          outcomeKind: 'normal',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: matchB1Id,
          federationId,
          seasonId,
          competitionId: compBId,
          stageId: stageBId,
          competitionRoundId: roundB1Id,
          roundNumber: 1,
          homeClubId: clubB1Id,
          awayClubId: clubB2Id,
          status: 'scheduled',
          outcomeKind: 'normal',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: matchB2Id,
          federationId,
          seasonId,
          competitionId: compBId,
          stageId: stageBId,
          competitionRoundId: roundB1Id,
          roundNumber: 1,
          homeClubId: clubB2Id,
          awayClubId: clubB1Id,
          status: 'scheduled',
          outcomeKind: 'normal',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
  }, 30_000);

  afterAll(async () => {
    if (prisma) {
      await cleanupSyntheticFederation(prisma, {
        federationId,
        userIds: allUserIds,
      });
    }
    if (moduleFixture) {
      await moduleFixture.close();
    }
  }, 30_000);

  it('FIN-SAL-01 / CMP-CAL-02 / MAT-RPT-01: confirmar última partida da Série A R1 fecha rodada automaticamente, abre R2 e cobra folha isolada apenas da Série A', async () => {
    const first = await submitMatchReportUseCase.execute({
      federationId,
      matchId: matchA1Id,
      actorUserId: userA1,
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: clubA1Id,
      idempotencyKey: `e2e-a1-home-${suffix}`,
      expectedVersion: 1,
      method: 'manual',
      homeScore: 2,
      awayScore: 0,
      events: [
        {
          clubId: clubA1Id,
          playerId: playerA1Id,
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'normal',
          minute: 25,
        },
        {
          clubId: clubA1Id,
          playerId: playerA1Id,
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'normal',
          minute: 70,
        },
      ],
    });
    expect(first.status).toBe('pending_approval');

    const second = await submitMatchReportUseCase.execute({
      federationId,
      matchId: matchA1Id,
      actorUserId: userA2,
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: clubA2Id,
      idempotencyKey: `e2e-a1-away-${suffix}`,
      expectedVersion: first.version,
      method: 'manual',
      homeScore: 2,
      awayScore: 0,
      events: [
        {
          clubId: clubA1Id,
          playerId: playerA1Id,
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'normal',
          minute: 25,
        },
        {
          clubId: clubA1Id,
          playerId: playerA1Id,
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'normal',
          minute: 70,
        },
      ],
    });
    expect(second.status).toBe('confirmed');

    // Rodada 1 da Série A fechou e cobrou folha; Rodada 2 abriu automaticamente!
    const [roundA1, roundA2, roundB1, payrollBillings, standingsA] =
      await Promise.all([
        prisma.competitionRound.findUnique({ where: { id: roundA1Id } }),
        prisma.competitionRound.findUnique({ where: { id: roundA2Id } }),
        prisma.competitionRound.findUnique({ where: { id: roundB1Id } }),
        prisma.seasonDivisionPayrollBilling.findMany({
          where: { federationId, seasonId },
        }),
        prisma.stageStanding.findMany({
          where: { federationId, stageId: stageAId },
          orderBy: { position: 'asc' },
        }),
      ]);

    expect(roundA1?.status).toBe('closed');
    expect(roundA1?.payrollBilledAt).not.toBeNull();
    expect(roundA2?.status).toBe('open');
    expect(roundB1?.status).toBe('open');

    // Folha cobrada EXCLUSIVAMENTE na Série A (nunca na Série B!)
    expect(payrollBillings).toHaveLength(1);
    expect(payrollBillings[0]?.divisionCompetitionId).toBe(compAId);
    expect(payrollBillings[0]?.roundNumber).toBe(1);

    // Classificação da Série A atualizada
    expect(standingsA[0]?.clubId).toBe(clubA1Id);
    expect(standingsA[0]?.points).toBe(3);
    expect(standingsA[0]?.goalsFor).toBe(2);
    expect(standingsA[1]?.clubId).toBe(clubA2Id);
    expect(standingsA[1]?.points).toBe(0);

    // Bônus de partida (win 300k + 2 gols 100k + clean sheet 100k = 500k) - salário OVR 85 (150k) = +350k para A1
    const [accA1, accA2, accB1] = await Promise.all([
      prisma.clubFinancialAccount.findFirst({
        where: { federationId, clubId: clubA1Id },
      }),
      prisma.clubFinancialAccount.findFirst({
        where: { federationId, clubId: clubA2Id },
      }),
      prisma.clubFinancialAccount.findFirst({
        where: { federationId, clubId: clubB1Id },
      }),
    ]);
    expect(accA1?.accountingBalance).toBe(5_350_000n);
    expect(accA2?.accountingBalance).toBe(4_850_000n);
    expect(accB1?.accountingBalance).toBe(5_000_000n);
  });

  it('consistencia-e-concorrencia: Promise.all com mesmo expectedVersion permite apenas 1 escrita e retorna 409 MATCH_VERSION_CONFLICT na concorrente + replay idempotente seguro', async () => {
    const key1 = `e2e-race-1-${suffix}`;
    const key2 = `e2e-race-2-${suffix}`;

    const results = await Promise.allSettled([
      submitMatchReportUseCase.execute({
        federationId,
        matchId: matchB1Id,
        actorUserId: userB1,
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: clubB1Id,
        idempotencyKey: key1,
        expectedVersion: 1,
        method: 'manual',
        homeScore: 1,
        awayScore: 0,
        events: [
          {
            clubId: clubB1Id,
            playerId: playerB1Id,
            relatedPlayerId: null,
            type: 'goal',
            goalStyle: 'normal',
            minute: 18,
          },
        ],
      }),
      submitMatchReportUseCase.execute({
        federationId,
        matchId: matchB1Id,
        actorUserId: userB2,
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: clubB2Id,
        idempotencyKey: key2,
        expectedVersion: 1,
        method: 'manual',
        homeScore: 1,
        awayScore: 0,
        events: [
          {
            clubId: clubB1Id,
            playerId: playerB1Id,
            relatedPlayerId: null,
            type: 'goal',
            goalStyle: 'normal',
            minute: 18,
          },
        ],
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(MatchVersionConflictError);

    const winnerKey = results[0].status === 'fulfilled' ? key1 : key2;
    const winnerUserId = results[0].status === 'fulfilled' ? userB1 : userB2;
    const winnerClubId =
      results[0].status === 'fulfilled' ? clubB1Id : clubB2Id;

    // Replay da chave vencedora retorna idempotentHit: true sem duplicar MatchReport
    const replay = await submitMatchReportUseCase.execute({
      federationId,
      matchId: matchB1Id,
      actorUserId: winnerUserId,
      actorRole: FederationMemberRole.MEMBER,
      actorClubId: winnerClubId,
      idempotencyKey: winnerKey,
      expectedVersion: 1,
      method: 'manual',
      homeScore: 1,
      awayScore: 0,
    });
    expect(replay.idempotentHit).toBe(true);

    const reportsCount = await prisma.matchReport.count({
      where: { federationId, matchId: matchB1Id },
    });
    expect(reportsCount).toBe(1);
  });

  it('MAT-RET-01 / FIN-LED-01 / FIN-LED-02 (Decisões #1 e #2): converte wo_double em wo_home gerando estornos append-only sem mutar ledger anterior e recalculando classificação', async () => {
    // 1. Aplica W.O. duplo (0x0, multa 250k nos dois clubes)
    const woDouble = await applyWalkoverUseCase.execute({
      federationId,
      matchId: matchB2Id,
      actorUserId: ownerId,
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      expectedVersion: 1,
      outcomeKind: 'wo_double',
      justification: 'Nenhum dos dois clubes compareceu dentro da janela.',
    });
    expect(woDouble.outcomeKind).toBe('wo_double');
    expect(woDouble.homeScore).toBe(0);
    expect(woDouble.awayScore).toBe(0);

    const beforeEntries = await prisma.financialLedgerEntry.findMany({
      where: { federationId, causeRef: `match:${matchB2Id}` },
      orderBy: { createdAt: 'asc' },
    });
    expect(beforeEntries).toHaveLength(2);
    expect(beforeEntries.every((e) => e.category === 'fine')).toBe(true);

    // 2. Retificação administrativa converte wo_double -> wo_home (clubB2Id vence 3x0; clubB1Id é o único multado)
    const rectified = await rectifyMatchUseCase.execute({
      federationId,
      matchId: matchB2Id,
      actorUserId: ownerId,
      actorRole: FederationMemberRole.OWNER,
      actorClubId: null,
      expectedVersion: woDouble.version,
      outcomeKind: 'wo_home',
      homeScore: null,
      awayScore: null,
      justification:
        'Mandante comprovou espera em sala; convertendo W.O. duplo em vitória por W.O. do mandante.',
    });
    expect(rectified.outcomeKind).toBe('wo_home');
    expect(rectified.homeScore).toBe(3);
    expect(rectified.awayScore).toBe(0);
    expect(rectified.reversedLedgerEntriesCount).toBe(2);

    // Ledger append-only: 2 multas originais preservadas + 2 estornos (`reversal` apontando via `reversedEntryId`) + 1 `match_bonus` (300k para B2) + 1 `fine` (250k para B1) = 6 lançamentos
    const beforeIds = beforeEntries.map((e) => e.id);
    const afterEntries = await prisma.financialLedgerEntry.findMany({
      where: {
        federationId,
        OR: [
          { causeRef: `match:${matchB2Id}` },
          { reversedEntryId: { in: beforeIds } },
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { sequence: 'asc' }],
    });
    expect(afterEntries).toHaveLength(6);
    expect(afterEntries.filter((e) => e.category === 'reversal')).toHaveLength(
      2,
    );

    const [accB2, accB1, standingsB, auditLogs] = await Promise.all([
      prisma.clubFinancialAccount.findFirst({
        where: { federationId, clubId: clubB2Id },
      }),
      prisma.clubFinancialAccount.findFirst({
        where: { federationId, clubId: clubB1Id },
      }),
      prisma.stageStanding.findMany({
        where: { federationId, stageId: stageBId },
        orderBy: { position: 'asc' },
      }),
      prisma.auditLog.findMany({
        where: {
          federationId,
          action: 'MATCH_RECTIFIED',
          entityId: matchB2Id,
        },
      }),
    ]);

    // B2 (vencedor do wo_home): 5M - 250k + 250k + 300k = 5_300_000n
    expect(accB2?.accountingBalance).toBe(5_300_000n);
    // B1 (infrator do wo_home): 5M - 250k + 250k - 250k = 4_750_000n
    expect(accB1?.accountingBalance).toBe(4_750_000n);

    // Classificação da Série B atualizada (B2 = 3 pts, +3 SG; B1 = 0 pts, -3 SG)
    expect(standingsB[0]?.clubId).toBe(clubB2Id);
    expect(standingsB[0]?.points).toBe(3);
    expect(standingsB[0]?.goalsFor).toBe(3);
    expect(standingsB[1]?.clubId).toBe(clubB1Id);
    expect(standingsB[1]?.goalsAgainst).toBe(3);

    expect(auditLogs).toHaveLength(1);
  });

  it('FIN-SAL-01 / MAT-PRZ-01: auto-aprovação por timeout (actorUserId: null) fecha Série B R1 e cobra folha sem erro de FK (billedByUserId: null)', async () => {
    // matchB1Id está em pending_approval; matchB2Id já está confirmed -> auto-aprovação fecha Série B R1!
    await prisma.match.update({
      where: { id: matchB1Id },
      data: { autoApprovalAt: new Date(Date.now() - 5_000) },
    });

    const processed = await orchestrator.processMatchAutoApproval(
      federationId,
      matchB1Id,
    );
    expect(processed).toBe(true);

    const [roundB1, billingB1] = await Promise.all([
      prisma.competitionRound.findUnique({ where: { id: roundB1Id } }),
      prisma.seasonDivisionPayrollBilling.findFirst({
        where: {
          federationId,
          seasonId,
          divisionCompetitionId: compBId,
          roundNumber: 1,
        },
      }),
    ]);

    expect(roundB1?.status).toBe('closed');
    expect(roundB1?.payrollBilledAt).not.toBeNull();
    expect(billingB1).not.toBeNull();
    expect(billingB1?.source).toBe('auto_round_close');
    expect(billingB1?.billedByUserId).toBeNull();
  });

  it('consistencia-e-concorrencia / CMP-FMT-01: Promise.all em SyncKnockoutTieOutcomeUseCase para SF-1 e SF-2 preenche ambos os finalistas em FIN-1 sem lost update', async () => {
    const cupSeriesId = randomUUID();
    const cupId = randomUUID();
    const cupStageId = randomUUID();
    const koRoundSfId = randomUUID();
    const koRoundFinId = randomUUID();
    const compRoundSfId = randomUUID();
    const compRoundFinId = randomUUID();
    const tieFinId = randomUUID();
    const tieSf1Id = randomUUID();
    const tieSf2Id = randomUUID();
    const matchSf1Id = randomUUID();
    const matchSf2Id = randomUUID();

    await prisma.competitionSeries.create({
      data: {
        id: cupSeriesId,
        federationId,
        kind: 'cup',
        category: 'main',
        name: 'Copa Legacy',
        acronym: 'CLG',
        color: '#F59E0B',
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.competition.create({
      data: {
        id: cupId,
        federationId,
        seasonId,
        seriesId: cupSeriesId,
        kind: 'cup',
        category: 'main',
        name: 'Copa Legacy',
        acronym: 'CLG',
        color: '#F59E0B',
        clubsCount: 4,
        format: 'knockout',
        status: 'active',
        scheduleConfig: {},
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.competitionStage.create({
      data: {
        id: cupStageId,
        federationId,
        competitionId: cupId,
        name: 'Mata-Mata',
        order: 1,
        type: 'KNOCKOUT',
        status: 'active',
        config: {
          legs: 'single_leg',
          finalLegs: 'single_leg',
          tiebreak: 'extra_time_penalties',
          awayGoalsRule: false,
          thirdPlaceMatch: false,
        },
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.knockoutRound.createMany({
      data: [
        {
          id: koRoundSfId,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundOrder: 1,
          roundType: 'regular',
          name: 'Semifinal',
          shortName: 'SF',
          legsFormat: 'single_leg',
          isThirdPlace: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: koRoundFinId,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundOrder: 2,
          roundType: 'final',
          name: 'Final',
          shortName: 'FIN',
          legsFormat: 'single_leg',
          isThirdPlace: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
    await prisma.competitionRound.createMany({
      data: [
        {
          id: compRoundSfId,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundNumber: 1,
          label: 'Semifinal',
          status: 'open',
          opensAt,
          closesAt,
          graceEndsAt,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: compRoundFinId,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundNumber: 2,
          label: 'Final',
          status: 'pending',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
    await prisma.knockoutTie.create({
      data: {
        id: tieFinId,
        federationId,
        seasonId,
        competitionId: cupId,
        stageId: cupStageId,
        roundId: koRoundFinId,
        tieCode: 'FIN-1',
        slotOrder: 1,
        status: 'tbd',
        isBye: false,
        homeSeedLabel: 'Vencedor SF-1',
        awaySeedLabel: 'Vencedor SF-2',
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.knockoutTie.createMany({
      data: [
        {
          id: tieSf1Id,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundId: koRoundSfId,
          tieCode: 'SF-1',
          slotOrder: 1,
          status: 'scheduled',
          isBye: false,
          homeClubId: clubA1Id,
          awayClubId: clubA2Id,
          homeSeedLabel: 'Seed 1',
          awaySeedLabel: 'Seed 4',
          nextTieId: tieFinId,
          nextTieSlot: 'home',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: tieSf2Id,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          roundId: koRoundSfId,
          tieCode: 'SF-2',
          slotOrder: 2,
          status: 'scheduled',
          isBye: false,
          homeClubId: clubB1Id,
          awayClubId: clubB2Id,
          homeSeedLabel: 'Seed 2',
          awaySeedLabel: 'Seed 3',
          nextTieId: tieFinId,
          nextTieSlot: 'away',
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
    await prisma.match.createMany({
      data: [
        {
          id: matchSf1Id,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          competitionRoundId: compRoundSfId,
          knockoutTieId: tieSf1Id,
          legNumber: 1,
          roundNumber: 1,
          homeClubId: clubA1Id,
          awayClubId: clubA2Id,
          homeScore: 2,
          awayScore: 1,
          outcomeKind: 'normal',
          status: 'confirmed',
          confirmedAt: now,
          version: 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: matchSf2Id,
          federationId,
          seasonId,
          competitionId: cupId,
          stageId: cupStageId,
          competitionRoundId: compRoundSfId,
          knockoutTieId: tieSf2Id,
          legNumber: 1,
          roundNumber: 1,
          homeClubId: clubB1Id,
          awayClubId: clubB2Id,
          homeScore: 3,
          awayScore: 0,
          outcomeKind: 'normal',
          status: 'confirmed',
          confirmedAt: now,
          version: 2,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    // Dispara SF-1 e SF-2 em paralelo -> SELECT ... FOR UPDATE determinístico serializa FIN-1 sem lost update!
    await Promise.all([
      syncKnockoutTieOutcomeUseCase.execute({
        federationId,
        competitionId: cupId,
        stageId: cupStageId,
        knockoutTieId: tieSf1Id,
      }),
      syncKnockoutTieOutcomeUseCase.execute({
        federationId,
        competitionId: cupId,
        stageId: cupStageId,
        knockoutTieId: tieSf2Id,
      }),
    ]);

    const [finalTie, finalMatches] = await Promise.all([
      prisma.knockoutTie.findUnique({ where: { id: tieFinId } }),
      prisma.match.findMany({
        where: { federationId, knockoutTieId: tieFinId },
      }),
    ]);

    expect(finalTie?.homeClubId).toBe(clubA1Id);
    expect(finalTie?.awayClubId).toBe(clubB1Id);
    expect(finalTie?.status).toBe('scheduled');
    expect(finalMatches).toHaveLength(1);
    expect(finalMatches[0]?.homeClubId).toBe(clubA1Id);
    expect(finalMatches[0]?.awayClubId).toBe(clubB1Id);
  });
});
