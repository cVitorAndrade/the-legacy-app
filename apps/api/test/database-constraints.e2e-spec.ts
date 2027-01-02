import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';
import { DraftRuleValidationError } from './../src/modules/draft/application/errors/draft.errors';
import { DraftRoomOrchestratorService } from './../src/modules/draft/application/services/draft-room-orchestrator.service';
import { RedeemFederationInviteUseCase } from './../src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case';
import { ClaimClubUseCase } from './../src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case';
import {
  AccountVersionConflictError,
  InvalidFinanceOperationError,
  LedgerEntryAlreadyReversedError,
  PayrollAlreadyBilledError,
} from './../src/modules/finance/application/errors/finance.errors';
import { BillPayrollRoundUseCase } from './../src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case';
import { PostAdminAdjustmentUseCase } from './../src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case';
import { ReverseLedgerEntryUseCase } from './../src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case';
import { ClubFinancialAccount } from './../src/modules/finance/domain/entities/club-financial-account.entity';
import { ClubFinancialAccountRepository } from './../src/modules/finance/domain/repositories/club-financial-account.repository';
import { FinancialLedgerRepository } from './../src/modules/finance/domain/repositories/financial-ledger.repository';
import { AuditLogRepository } from './../src/modules/audit/domain/repositories/audit-log.repository';
import { FederationMemberRole } from './../src/shared/domain/enums/federation-member-role.enum';
import { OutboxEventRepository } from './../src/modules/outbox/domain/repositories/outbox-event.repository';
import { SquadGamePlanRepository } from './../src/modules/squad/domain/repositories/squad-game-plan.repository';
import { TransactionManagerService } from './../src/shared/application/database/protocols/transaction-manager.protocol';
import { PrismaService } from './../src/shared/infrastructure/database/prisma/prisma.service';

async function cleanupSyntheticFederation(
  prisma: PrismaService,
  params: { federationId: string; userIds: readonly string[] },
): Promise<void> {
  // Guarda de segurança: nunca executa em produção e só aceita IDs estritamente sintéticos
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run test cleanup with NODE_ENV=production');
  }
  if (
    !params.federationId.startsWith('test-fed-') &&
    !params.federationId.startsWith('fed-5b-')
  ) {
    throw new Error(
      `Refusing to cleanup non-synthetic federationId: ${params.federationId}`,
    );
  }
  for (const userId of params.userIds) {
    if (!userId.startsWith('test-') && !userId.startsWith('owner-5b-')) {
      throw new Error(`Refusing to cleanup non-synthetic userId: ${userId}`);
    }
  }

  await prisma.$transaction(async (tx) => {
    // Em ambiente de teste (requer role superuser ou GRANT SET ON PARAMETER session_replication_role no PG 15+),
    // session_replication_role='replica' fica ativo ESTRITAMENTE para remover registros sintéticos das
    // 3 tabelas append-only (ledger, audit_logs e match_ai_extraction_telemetry), restaurando 'origin'
    // logo em seguida para preservar integridade integral das FKs nas demais tabelas.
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
    await tx.deployIdempotencyRecord.deleteMany({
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
    await tx.draftAuctionBid.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.draftAuctionLot.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.draftPick.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.draftShortlist.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.draftRoomEvent.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.draftSession.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubDrawCheckin.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubDrawSession.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubChangeRequest.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubPreferenceRequest.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.federationJoinRequest.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubManagerTenure.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.federationInviteRedemption.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.federationInvite.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.squadGamePlan.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.clubPlayer.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.seasonClub.deleteMany({
      where: { federationId: params.federationId },
    });
    await tx.competitionQualificationRule.deleteMany({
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
    if (params.userIds.length > 0) {
      await tx.user.deleteMany({
        where: { id: { in: [...params.userIds] } },
      });
    }
  });
}

describe('PostgreSQL Foundation Constraints & Partial Unique Indexes (Integration)', () => {
  let moduleFixture: TestingModule;
  let prisma: PrismaService;

  const suffix = randomUUID().slice(0, 8);
  const ownerId = `test-owner-${suffix}`;
  const memberUserId = `test-member-${suffix}`;
  const federationId = `test-fed-${suffix}`;
  const season1Id = `test-season-1-${suffix}`;
  const season2Id = `test-season-2-${suffix}`;
  const club1Id = `test-club-1-${suffix}`;
  const club2Id = `test-club-2-${suffix}`;
  const memberId = `test-fed-mem-${suffix}`;
  const player1Id = `test-player-1-${suffix}`;
  const series1Id = `test-series-1-${suffix}`;
  const comp1Id = `test-comp-1-${suffix}`;
  const now = new Date('2026-12-13T18:00:00.000Z');

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    prisma = moduleFixture.get(PrismaService);

    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          name: 'Constraint Test Owner',
          email: `owner-${suffix}@constraints.test`,
          username: `owner_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: memberUserId,
          name: 'Constraint Test Member',
          email: `member-${suffix}@constraints.test`,
          username: `member_${suffix}`,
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
        name: `Fed Constraints ${suffix}`,
        slug: `fed-constraints-${suffix}`,
        visibility: 'private',
        isPublic: false,
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: true,
          hidePreDrawnRoster: true,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: true,
          allowSpectatorOrAdminWithoutClub: true,
        },
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.season.createMany({
      data: [
        {
          id: season1Id,
          federationId,
          number: 1,
          name: 'Temporada 01',
          status: 'active',
          launchMode: 'active_season',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
        {
          id: season2Id,
          federationId,
          number: 2,
          name: 'Temporada 02',
          status: 'draft',
          launchMode: 'open_registrations',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.competitionSeries.create({
      data: {
        id: series1Id,
        federationId,
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.competition.create({
      data: {
        id: comp1Id,
        federationId,
        seasonId: season1Id,
        seriesId: series1Id,
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 2,
        format: 'points',
        status: 'pending',
        scheduleConfig: {},
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.club.createMany({
      data: [
        {
          id: club1Id,
          federationId,
          optClubIndex: 10,
          name: 'Club One',
          abbreviation: 'CL1',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: club2Id,
          federationId,
          optClubIndex: 11,
          name: 'Club Two',
          abbreviation: 'CL2',
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    await prisma.federationMember.create({
      data: {
        id: memberId,
        federationId,
        userId: memberUserId,
        clubId: club1Id,
        role: 'member',
        status: 'bound',
        bindingOrigin: 'self_pick',
        joinedAt: now,
        updatedAt: now,
      },
    });

    await prisma.player.create({
      data: {
        id: player1Id,
        federationId,
        optPlayerId: 100,
        name: 'Adriano',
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
        overall: 92,
        baseOverall: 92,
        createdAt: now,
        updatedAt: now,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await cleanupSyntheticFederation(prisma, {
        federationId,
        userIds: [ownerId, memberUserId],
      });
    }
    if (moduleFixture) {
      await moduleFixture.close();
    }
  });

  it('CMP-TEM-01: índice único parcial impede duas temporadas active simultâneas na mesma federação', async () => {
    await expect(
      prisma.season.create({
        data: {
          id: `test-season-dup-active-${suffix}`,
          federationId,
          number: 3,
          name: 'Temporada Duplicada Ativa',
          status: 'active',
          launchMode: 'active_season',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow();
  });

  it('FED-MEM-11: índices únicos parciais e CHECK de ciclo de vida protegem club_manager_tenures', async () => {
    const tenure1Id = `test-tenure-1-${suffix}`;
    await prisma.clubManagerTenure.create({
      data: {
        id: tenure1Id,
        federationId,
        clubId: club1Id,
        memberId,
        startedSeasonId: season1Id,
        bindingOrigin: 'self_pick',
        startedAt: now,
      },
    });

    // Segundo mandato aberto para o mesmo clube/membro deve falhar
    await expect(
      prisma.clubManagerTenure.create({
        data: {
          id: `test-tenure-dup-member-${suffix}`,
          federationId,
          clubId: club2Id,
          memberId,
          startedSeasonId: season1Id,
          bindingOrigin: 'admin_assign',
          startedAt: now,
        },
      }),
    ).rejects.toThrow();

    // CHECK: endReason sem endedAt deve falhar especificamente no CHECK de ciclo de vida
    await expect(
      prisma.clubManagerTenure.create({
        data: {
          id: `test-tenure-bad-check-${suffix}`,
          federationId,
          clubId: club2Id,
          memberId,
          startedSeasonId: season1Id,
          bindingOrigin: 'admin_assign',
          startedAt: now,
          endedAt: null,
          endReason: 'admin_unassigned',
        },
      }),
    ).rejects.toThrow(/club_manager_tenures_lifecycle_check/);

    // CHECK: endedAt anterior a startedAt deve falhar especificamente no CHECK de ciclo de vida
    await expect(
      prisma.clubManagerTenure.create({
        data: {
          id: `test-tenure-bad-date-${suffix}`,
          federationId,
          clubId: club2Id,
          memberId,
          startedSeasonId: season1Id,
          bindingOrigin: 'admin_assign',
          startedAt: now,
          endedAt: new Date(now.getTime() - 60_000),
          endReason: 'admin_unassigned',
        },
      }),
    ).rejects.toThrow(/club_manager_tenures_lifecycle_check/);

    await prisma.clubManagerTenure.delete({ where: { id: tenure1Id } });
  });

  it('FED-INV-01, FED-INV-05 & FED-INV-06: protege unicidade de club_locked ativo, usedCount <= maxUses e revokedByUserId', async () => {
    const lockedInviteId = `test-inv-lock-1-${suffix}`;
    await prisma.federationInvite.create({
      data: {
        id: lockedInviteId,
        federationId,
        createdByUserId: ownerId,
        kind: 'club_locked',
        code: `LGCY-LK1-${suffix.toUpperCase()}`,
        label: 'Convite Clube 1',
        targetRole: 'member',
        targetClubId: club1Id,
        maxUses: 1,
        usedCount: 0,
        createdAt: now,
        updatedAt: now,
      },
    });

    // Segundo club_locked ativo para o mesmo clube deve falhar
    await expect(
      prisma.federationInvite.create({
        data: {
          id: `test-inv-lock-2-${suffix}`,
          federationId,
          createdByUserId: ownerId,
          kind: 'club_locked',
          code: `LGCY-LK2-${suffix.toUpperCase()}`,
          label: 'Convite Duplicado Clube 1',
          targetRole: 'member',
          targetClubId: club1Id,
          maxUses: 1,
          usedCount: 0,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow();

    // FED-INV-05: usedCount > maxUses deve falhar
    await expect(
      prisma.federationInvite.create({
        data: {
          id: `test-inv-overuse-${suffix}`,
          federationId,
          createdByUserId: ownerId,
          kind: 'general',
          code: `LGCY-OVR-${suffix.toUpperCase()}`,
          label: 'Convite Estourado',
          targetRole: 'member',
          maxUses: 2,
          usedCount: 3,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/federation_invites_uses_valid_check/);

    // FED-INV-06: revokedByUserId sem revokedAt deve falhar
    await expect(
      prisma.federationInvite.create({
        data: {
          id: `test-inv-badrev-${suffix}`,
          federationId,
          createdByUserId: ownerId,
          revokedByUserId: ownerId,
          kind: 'general',
          code: `LGCY-REV-${suffix.toUpperCase()}`,
          label: 'Convite Revogação Inválida',
          targetRole: 'member',
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/federation_invites_revoked_actor_check/);

    await prisma.federationInvite.delete({ where: { id: lockedInviteId } });
  });

  it('SQD-ELE-02 & SQD-ELE-03: permite mesma camisa em temporadas diferentes e bloqueia camisa inválida ou empréstimo inconsistente', async () => {
    const cpT1 = `test-cp-t1-${suffix}`;
    const cpT2 = `test-cp-t2-${suffix}`;
    await prisma.clubPlayer.createMany({
      data: [
        {
          id: cpT1,
          federationId,
          seasonId: season1Id,
          clubId: club1Id,
          playerId: player1Id,
          shirtNumber: 10,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: cpT2,
          federationId,
          seasonId: season2Id,
          clubId: club1Id,
          playerId: player1Id,
          shirtNumber: 10,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    // Remove cpT1 antes dos CHECKs para eliminar qualquer colisão de unique [seasonId, playerId]
    await prisma.clubPlayer.deleteMany({
      where: { id: { in: [cpT1, cpT2] } },
    });

    // Camisa fora de 1..99 deve falhar no CHECK de camisa
    await expect(
      prisma.clubPlayer.create({
        data: {
          id: `test-cp-bad-shirt-${suffix}`,
          federationId,
          seasonId: season1Id,
          clubId: club2Id,
          playerId: player1Id,
          shirtNumber: 100,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/club_players_shirt_number_range_check/);

    // Empréstimo sem loanFromClubId deve falhar no CHECK de empréstimo
    await expect(
      prisma.clubPlayer.create({
        data: {
          id: `test-cp-bad-loan-${suffix}`,
          federationId,
          seasonId: season1Id,
          clubId: club2Id,
          playerId: player1Id,
          shirtNumber: 9,
          isOnLoan: true,
          loanFromClubId: null,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/club_players_loan_origin_required_check/);

    // Auto-empréstimo (loanFromClubId = clubId) deve falhar no CHECK de auto-empréstimo
    await expect(
      prisma.clubPlayer.create({
        data: {
          id: `test-cp-self-loan-${suffix}`,
          federationId,
          seasonId: season1Id,
          clubId: club2Id,
          playerId: player1Id,
          shirtNumber: 9,
          isOnLoan: true,
          loanFromClubId: club2Id,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/club_players_loan_not_self_check/);
  });

  it('IDN-DEL-01, SQD-PLY-01, TRN-EVO-03 & CMP-SER-01: bloqueia DELETE físico de User com vínculo, atributos PES 6 fora de faixa e auto-destino de competição', async () => {
    // IDN-DEL-01: ON DELETE RESTRICT impede apagar User que possui FederationMember
    await expect(
      prisma.user.delete({ where: { id: memberUserId } }),
    ).rejects.toThrow();

    // SQD-PLY-01 / TRN-EVO-03: age fora de 15..46 e growthType > 255
    await expect(
      prisma.player.create({
        data: {
          id: `test-player-bad-age-${suffix}`,
          federationId,
          optPlayerId: 101,
          name: 'Bad Age',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 14,
          heightCm: 180,
          weightKg: 75,
          preferredFoot: 'R',
          favouredSide: 'S',
          injuryTolerance: 'B',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          attributes99: {},
          baseAttributes99: {},
          attributes8: {},
          baseAttributes8: {},
          specialSkills: [],
          baseSpecialSkills: [],
          overall: 80,
          baseOverall: 80,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/players_age_range_check/);

    await expect(
      prisma.player.create({
        data: {
          id: `test-player-bad-growth-${suffix}`,
          federationId,
          optPlayerId: 102,
          name: 'Bad Growth',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 22,
          heightCm: 180,
          weightKg: 75,
          preferredFoot: 'R',
          favouredSide: 'S',
          injuryTolerance: 'B',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          attributes99: {},
          baseAttributes99: {},
          attributes8: {},
          baseAttributes8: {},
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 256,
          overall: 80,
          baseOverall: 80,
          createdAt: now,
          updatedAt: now,
        },
      }),
    ).rejects.toThrow(/players_growth_type_range_check/);

    // CMP-SER-01: competição não pode apontar rebaixamento para si mesma
    await expect(
      prisma.competition.update({
        where: { id: comp1Id },
        data: { relegationDestinationId: comp1Id },
      }),
    ).rejects.toThrow(/competitions_no_self_destination_check/);
  });

  it('FED-MEM-04, FED-MEM-05, FED-MEM-10, FED-MEM-12 & FED-INV-06: aplica CHECK constraints e índices únicos parciais das tabelas da Onda 1', async () => {
    const jr1 = `test-jr-1-${suffix}`;
    const pref1 = `test-pref-1-${suffix}`;
    const chg1 = `test-chg-1-${suffix}`;
    const draw1 = `test-draw-1-${suffix}`;

    try {
      // 1. federation_join_requests: no máximo 1 pending por (federationId, userId) + lifecycle check
      await prisma.federationJoinRequest.create({
        data: {
          id: jr1,
          federationId,
          userId: ownerId,
          message: 'Pedido 1',
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        },
      });
      await expect(
        prisma.federationJoinRequest.create({
          data: {
            id: `test-jr-2-${suffix}`,
            federationId,
            userId: ownerId,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      await expect(
        prisma.federationJoinRequest.create({
          data: {
            id: `test-jr-bad-lifecycle-${suffix}`,
            federationId,
            userId: memberUserId,
            status: 'approved',
            reviewedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_join_requests_review_lifecycle_check/);

      // 2. club_preference_requests: <= 3, presença, e 1 pending por (seasonId, memberId)
      await expect(
        prisma.clubPreferenceRequest.create({
          data: {
            id: `test-pref-empty-${suffix}`,
            federationId,
            seasonId: season1Id,
            memberId,
            preferredClubIds: [],
            anyAvailableClub: false,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_preference_requests_prefs_presence_check/);

      await expect(
        prisma.clubPreferenceRequest.create({
          data: {
            id: `test-pref-too-many-${suffix}`,
            federationId,
            seasonId: season1Id,
            memberId,
            preferredClubIds: ['c1', 'c2', 'c3', 'c4'],
            anyAvailableClub: false,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_preference_requests_prefs_limit_check/);

      await prisma.clubPreferenceRequest.create({
        data: {
          id: pref1,
          federationId,
          seasonId: season1Id,
          memberId,
          preferredClubIds: [club2Id],
          anyAvailableClub: false,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        },
      });
      await expect(
        prisma.clubPreferenceRequest.create({
          data: {
            id: `test-pref-dup-${suffix}`,
            federationId,
            seasonId: season1Id,
            memberId,
            preferredClubIds: [],
            anyAvailableClub: true,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 3. club_change_requests: requestedClubId <> currentClubId e 1 pending por (seasonId, memberId)
      await expect(
        prisma.clubChangeRequest.create({
          data: {
            id: `test-chg-same-${suffix}`,
            federationId,
            seasonId: season1Id,
            memberId,
            currentClubId: club1Id,
            requestedClubId: club1Id,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_change_requests_different_club_check/);

      await prisma.clubChangeRequest.create({
        data: {
          id: chg1,
          federationId,
          seasonId: season1Id,
          memberId,
          currentClubId: club1Id,
          requestedClubId: club2Id,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        },
      });
      await expect(
        prisma.clubChangeRequest.create({
          data: {
            id: `test-chg-dup-${suffix}`,
            federationId,
            seasonId: season1Id,
            memberId,
            currentClubId: club1Id,
            requestedClubId: null,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 4. club_draw_sessions: 1 lobby por (federationId, seasonId) + seed length + lifecycle + checkin único
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `test-draw-bad-seed-${suffix}`,
            federationId,
            seasonId: season1Id,
            seed: '   ',
            status: 'lobby',
            pairsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_seed_length_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `test-draw-bad-lifecycle-${suffix}`,
            federationId,
            seasonId: season1Id,
            seed: 'SEED-LC',
            status: 'locked',
            fingerprint: null,
            executedAt: null,
            pairsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      await prisma.clubDrawSession.create({
        data: {
          id: draw1,
          federationId,
          seasonId: season1Id,
          seed: 'SEED-REAL-01',
          status: 'lobby',
          pairsJson: [],
          createdAt: now,
          updatedAt: now,
        },
      });
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `test-draw-dup-${suffix}`,
            federationId,
            seasonId: season1Id,
            roundNumber: 2,
            seed: 'SEED-REAL-02',
            status: 'lobby',
            pairsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      await prisma.clubDrawCheckin.create({
        data: {
          id: `test-chk-1-${suffix}`,
          federationId,
          sessionId: draw1,
          memberId,
          checkedInAt: now,
        },
      });
      await expect(
        prisma.clubDrawCheckin.create({
          data: {
            id: `test-chk-dup-${suffix}`,
            federationId,
            sessionId: draw1,
            memberId,
            checkedInAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 5. federation_invite_redemptions: @@unique([inviteId, userId]) bloqueia resgate duplicado pelo mesmo usuário
      const uniqInviteId = `test-inv-uniq-${suffix}`;
      await prisma.federationInvite.create({
        data: {
          id: uniqInviteId,
          federationId,
          createdByUserId: ownerId,
          kind: 'general',
          code: `LGCY-UQ${suffix.slice(0, 2).toUpperCase()}-0001`,
          label: 'Convite Uniq',
          targetRole: 'member',
          maxUses: 10,
          usedCount: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.federationInviteRedemption.create({
        data: {
          id: `test-red-1-${suffix}`,
          federationId,
          inviteId: uniqInviteId,
          userId: memberUserId,
          memberId,
          assignedRole: 'member',
          redeemedAt: now,
        },
      });
      await expect(
        prisma.federationInviteRedemption.create({
          data: {
            id: `test-red-2-${suffix}`,
            federationId,
            inviteId: uniqInviteId,
            userId: memberUserId,
            memberId,
            assignedRole: 'member',
            redeemedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
      await prisma.federationInviteRedemption.deleteMany({
        where: { inviteId: uniqInviteId },
      });
      await prisma.federationInvite.deleteMany({ where: { id: uniqInviteId } });
    } finally {
      await prisma.clubDrawCheckin.deleteMany({ where: { sessionId: draw1 } });
      await prisma.clubDrawSession.deleteMany({ where: { id: draw1 } });
      await prisma.clubChangeRequest.deleteMany({ where: { id: chg1 } });
      await prisma.clubPreferenceRequest.deleteMany({ where: { id: pref1 } });
      await prisma.federationJoinRequest.deleteMany({ where: { id: jr1 } });
    }
  });

  it('FED-INV-02, FED-MEM-03 & FED-MEM-11: corrida real concorrente em ClaimClubUseCase e RedeemFederationInviteUseCase garante exatamente 1 vencedor e 1 mandato ativo', async () => {
    const racer1Id = `test-racer-1-${suffix}`;
    const racer2Id = `test-racer-2-${suffix}`;
    const racer3Id = `test-racer-3-${suffix}`;
    const racer4Id = `test-racer-4-${suffix}`;
    const raceClubClaimId = `test-race-claim-club-${suffix}`;
    const raceClubInviteId = `test-race-invite-club-${suffix}`;
    const raceInviteId = `test-race-invite-${suffix}`;
    const raceInviteCode = `LGCY-RC${suffix.slice(0, 2).toUpperCase()}-9999`;

    try {
      await prisma.user.createMany({
        data: [racer1Id, racer2Id, racer3Id, racer4Id].map((uid, idx) => ({
          id: uid,
          name: `Racer ${idx + 1}`,
          email: `${uid}@race.test`,
          username: `racer_${idx}_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        })),
      });

      await prisma.club.createMany({
        data: [
          {
            id: raceClubClaimId,
            federationId,
            optClubIndex: 55,
            name: 'Race Claim FC',
            abbreviation: 'RCF',
            isEconomyFrozen: true,
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: raceClubInviteId,
            federationId,
            optClubIndex: 56,
            name: 'Race Invite FC',
            abbreviation: 'RIF',
            isEconomyFrozen: true,
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      await prisma.seasonClub.createMany({
        data: [
          {
            id: `sc-race-1-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: raceClubClaimId,
            divisionCompetitionId: comp1Id,
            initialBudget: 10_000_000n,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `sc-race-2-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: raceClubInviteId,
            divisionCompetitionId: comp1Id,
            initialBudget: 10_000_000n,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      await prisma.federationMember.createMany({
        data: [
          {
            id: `mem-race-1-${suffix}`,
            federationId,
            userId: racer1Id,
            role: 'member',
            status: 'unassigned',
            joinedAt: now,
            updatedAt: now,
          },
          {
            id: `mem-race-2-${suffix}`,
            federationId,
            userId: racer2Id,
            role: 'member',
            status: 'unassigned',
            joinedAt: now,
            updatedAt: now,
          },
        ],
      });

      // 1. Corrida concorrente de self_pick claim no mesmo clube
      const claimUseCase = moduleFixture.get(ClaimClubUseCase);
      const claimResults = await Promise.allSettled([
        claimUseCase.execute({
          federationId,
          clubId: raceClubClaimId,
          expectedVersion: 1,
          userId: racer1Id,
          userName: 'Racer 1',
          username: `racer_0_${suffix}`,
        }),
        claimUseCase.execute({
          federationId,
          clubId: raceClubClaimId,
          expectedVersion: 1,
          userId: racer2Id,
          userName: 'Racer 2',
          username: `racer_1_${suffix}`,
        }),
      ]);

      const claimFulfilled = claimResults.filter(
        (r) => r.status === 'fulfilled',
      );
      const claimRejected = claimResults.filter((r) => r.status === 'rejected');
      expect(claimFulfilled).toHaveLength(1);
      expect(claimRejected).toHaveLength(1);

      const claimTenures = await prisma.clubManagerTenure.findMany({
        where: { federationId, clubId: raceClubClaimId, endedAt: null },
      });
      expect(claimTenures).toHaveLength(1);

      // 2. Corrida concorrente de resgate de convite club_locked
      await prisma.federationInvite.create({
        data: {
          id: raceInviteId,
          federationId,
          createdByUserId: ownerId,
          kind: 'club_locked',
          code: raceInviteCode,
          label: 'Convite Corrida',
          targetRole: 'member',
          targetClubId: raceClubInviteId,
          maxUses: 1,
          usedCount: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      });

      const redeemUseCase = moduleFixture.get(RedeemFederationInviteUseCase);
      const redeemResults = await Promise.allSettled([
        redeemUseCase.execute({
          rawCode: raceInviteCode,
          userId: racer3Id,
          userName: 'Racer 3',
          username: `racer_2_${suffix}`,
        }),
        redeemUseCase.execute({
          rawCode: raceInviteCode,
          userId: racer4Id,
          userName: 'Racer 4',
          username: `racer_3_${suffix}`,
        }),
      ]);

      const redeemFulfilled = redeemResults.filter(
        (r) => r.status === 'fulfilled',
      );
      const redeemRejected = redeemResults.filter(
        (r) => r.status === 'rejected',
      );
      expect(redeemFulfilled).toHaveLength(1);
      expect(redeemRejected).toHaveLength(1);

      const inviteTenures = await prisma.clubManagerTenure.findMany({
        where: { federationId, clubId: raceClubInviteId, endedAt: null },
      });
      expect(inviteTenures).toHaveLength(1);

      const redemptions = await prisma.federationInviteRedemption.findMany({
        where: { inviteId: raceInviteId },
      });
      expect(redemptions).toHaveLength(1);

      // 3. Corrida concorrente em convite general multi-uso (maxUses = 2): 3 novos usuários simultâneos → exatamente 2 vencem e 1 recebe INVITE_EXHAUSTED
      const multiInviteId = `test-race-multi-inv-${suffix}`;
      const multiInviteCode = `LGCY-ML${suffix.slice(0, 2).toUpperCase()}-2222`;
      const multiUsers = [
        `test-multi-1-${suffix}`,
        `test-multi-2-${suffix}`,
        `test-multi-3-${suffix}`,
      ];
      try {
        await prisma.user.createMany({
          data: multiUsers.map((uid, idx) => ({
            id: uid,
            name: `Multi ${idx + 1}`,
            email: `${uid}@race.test`,
            username: `multi_${idx}_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          })),
        });
        await prisma.federationInvite.create({
          data: {
            id: multiInviteId,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: multiInviteCode,
            label: 'Convite Geral 2 Vagas',
            targetRole: 'member',
            maxUses: 2,
            usedCount: 0,
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        });

        const multiResults = await Promise.allSettled(
          multiUsers.map((uid, idx) =>
            redeemUseCase.execute({
              rawCode: multiInviteCode,
              userId: uid,
              userName: `Multi ${idx + 1}`,
              username: `multi_${idx}_${suffix}`,
            }),
          ),
        );
        expect(
          multiResults.filter((r) => r.status === 'fulfilled'),
        ).toHaveLength(2);
        expect(
          multiResults.filter((r) => r.status === 'rejected'),
        ).toHaveLength(1);
        const multiRedemptions =
          await prisma.federationInviteRedemption.findMany({
            where: { inviteId: multiInviteId },
          });
        expect(multiRedemptions).toHaveLength(2);
      } finally {
        await prisma.federationInviteRedemption.deleteMany({
          where: { inviteId: multiInviteId },
        });
        await prisma.federationInvite.deleteMany({
          where: { id: multiInviteId },
        });
        await prisma.federationMember.deleteMany({
          where: { federationId, userId: { in: multiUsers } },
        });
        await prisma.user.deleteMany({ where: { id: { in: multiUsers } } });
      }
    } finally {
      // PLT-AUD-01: audit_logs é append-only (sem FK para federations/users); não executa DELETE
      await prisma.outboxEvent.deleteMany({ where: { federationId } });
      await prisma.clubManagerTenure.deleteMany({
        where: {
          federationId,
          clubId: { in: [raceClubClaimId, raceClubInviteId] },
        },
      });
      await prisma.federationInviteRedemption.deleteMany({
        where: { inviteId: raceInviteId },
      });
      await prisma.federationInvite.deleteMany({
        where: { id: raceInviteId },
      });
      await prisma.federationMember.deleteMany({
        where: {
          federationId,
          userId: { in: [racer1Id, racer2Id, racer3Id, racer4Id] },
        },
      });
      await prisma.seasonClub.deleteMany({
        where: {
          clubId: { in: [raceClubClaimId, raceClubInviteId] },
        },
      });
      await prisma.club.deleteMany({
        where: { id: { in: [raceClubClaimId, raceClubInviteId] } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [racer1Id, racer2Id, racer3Id, racer4Id] } },
      });
    }
  });

  it('FIN-LED-01..07 & FIN-ESC-01: triggers SQL append-only bloqueiam UPDATE/DELETE/TRUNCATE e CHECKs + índice único parcial protegem ledger e contas no PostgreSQL real', async () => {
    class ExpectedRollbackSentinel extends Error {
      constructor() {
        super('EXPECTED_ROLLBACK');
      }
    }

    const entry1Id = `test-fin-e1-${suffix}`;
    const entry2Id = `test-fin-e2-${suffix}`;
    const rev1Id = `test-fin-rev1-${suffix}`;

    const runInSavepoint = async (
      tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
      spName: string,
      work: () => Promise<unknown>,
    ): Promise<Error | null> => {
      await tx.$executeRawUnsafe(`SAVEPOINT ${spName}`);
      try {
        await work();
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${spName}`);
        return null;
      } catch (err) {
        await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${spName}`);
        return err instanceof Error ? err : new Error(String(err));
      }
    };

    let rolledBack = false;
    try {
      await prisma.$transaction(async (tx) => {
        // 1. CHECKs em club_financial_accounts
        const badAccBalance = await runInSavepoint(tx, 'sp_acc_bal', () =>
          tx.clubFinancialAccount.create({
            data: {
              id: `test-acc-bad-bal-${suffix}`,
              federationId,
              clubId: club1Id,
              accountingBalance: 500n,
              availableBalance: 100n,
              escrowReserved: 100n,
              lastSequence: 0,
              currentRoundNumber: 0,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          }),
        );
        expect(badAccBalance?.message).toMatch(
          /club_financial_accounts_balance_identity_check/,
        );

        const badAccEscrow = await runInSavepoint(tx, 'sp_acc_esc', () =>
          tx.clubFinancialAccount.create({
            data: {
              id: `test-acc-bad-esc-${suffix}`,
              federationId,
              clubId: club1Id,
              accountingBalance: -1n,
              availableBalance: 0n,
              escrowReserved: -1n,
              lastSequence: 0,
              currentRoundNumber: 0,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          }),
        );
        expect(badAccEscrow?.message).toMatch(
          /club_financial_accounts_escrow_non_negative_check/,
        );

        // 2. Insere dois lançamentos válidos no ledger dentro da transação que será revertida
        await tx.financialLedgerEntry.createMany({
          data: [
            {
              id: entry1Id,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 1,
              direction: 'credit',
              amount: 10_000_000n,
              signedAmount: 10_000_000n,
              escrowDelta: 0n,
              category: 'opening_balance',
              description: 'Abertura T1',
              causeRef: 'opening:1',
              counterpartyLabel: 'Tesouraria',
              actorUserId: ownerId,
              actorRole: 'system',
              idempotencyKey: `e2e-open-${suffix}`,
              requestPayloadHash: 'hash-1',
              roundNumber: 0,
              metadata: {},
              createdAt: now,
            },
            {
              id: entry2Id,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 2,
              direction: 'debit',
              amount: 1_000_000n,
              signedAmount: -1_000_000n,
              escrowDelta: 0n,
              category: 'fine',
              description: 'Multa teste',
              causeRef: 'fine:1',
              counterpartyLabel: 'Tesouraria',
              actorUserId: ownerId,
              actorRole: 'owner',
              idempotencyKey: `e2e-fine-${suffix}`,
              requestPayloadHash: 'hash-2',
              roundNumber: 1,
              metadata: {},
              createdAt: now,
            },
          ],
        });

        // 3. Trigger FIN-LED-01: bloqueia UPDATE, DELETE e TRUNCATE
        const updateErr = await runInSavepoint(
          tx,
          'sp_no_upd',
          () =>
            tx.$executeRaw`UPDATE financial_ledger_entries SET amount = 999 WHERE id = ${entry1Id}`,
        );
        expect(updateErr?.message).toMatch(/FIN-LED-01.*UPDATE is prohibited/);

        const deleteErr = await runInSavepoint(
          tx,
          'sp_no_del',
          () =>
            tx.$executeRaw`DELETE FROM financial_ledger_entries WHERE id = ${entry1Id}`,
        );
        expect(deleteErr?.message).toMatch(/FIN-LED-01.*DELETE is prohibited/);

        const truncErr = await runInSavepoint(tx, 'sp_no_trunc', () =>
          tx.$executeRawUnsafe('TRUNCATE TABLE financial_ledger_entries'),
        );
        expect(truncErr?.message).toMatch(/FIN-LED-01.*TRUNCATE is prohibited/);

        // Trigger em nível de statement bloqueia até UPDATE com 0 linhas afetadas
        const zeroRowUpdErr = await runInSavepoint(
          tx,
          'sp_stmt_no_upd',
          () =>
            tx.$executeRaw`UPDATE financial_ledger_entries SET amount = 999 WHERE id = 'nonexistent-entry-id'`,
        );
        expect(zeroRowUpdErr?.message).toMatch(
          /FIN-LED-01.*UPDATE is prohibited/,
        );

        // ON DELETE RESTRICT impede remover clube ou temporada que possua lançamentos financeiros
        const restrictClubErr = await runInSavepoint(
          tx,
          'sp_restrict_club',
          () => tx.club.delete({ where: { id: club1Id } }),
        );
        expect(restrictClubErr).not.toBeNull();

        const restrictSeasonErr = await runInSavepoint(
          tx,
          'sp_restrict_season',
          () => tx.season.delete({ where: { id: season1Id } }),
        );
        expect(restrictSeasonErr).not.toBeNull();

        // 4. CHECKs FIN-LED-03, FIN-ESC-01, FIN-LED-02, FIN-LED-04, FIN-LED-07
        const dupSeqErr = await runInSavepoint(tx, 'sp_dup_seq', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-dupseq-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 1, // colide com entry1Id
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Seq duplicada',
              causeRef: 'bad:seq',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-dupseq-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect((dupSeqErr as { code?: string })?.code).toBe('P2002');

        const dupKeyErr = await runInSavepoint(tx, 'sp_dup_key', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-dupkey-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 99,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Key duplicada',
              causeRef: 'bad:key',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-open-${suffix}`, // colide com entry1Id
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect((dupKeyErr as { code?: string })?.code).toBe('P2002');

        const zeroSeqErr = await runInSavepoint(tx, 'sp_zero_seq', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-seq0-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 0,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Seq zero',
              causeRef: 'bad:seq0',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-seq0-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(zeroSeqErr?.message).toMatch(
          /financial_ledger_entries_sequence_positive_check/,
        );

        const badCatErr = await runInSavepoint(tx, 'sp_bad_cat', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-cat-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'unknown_cat',
              description: 'Categoria inválida',
              causeRef: 'bad:cat',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-cat-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badCatErr?.message).toMatch(
          /financial_ledger_entries_category_check/,
        );

        const badRoleErr = await runInSavepoint(tx, 'sp_bad_role', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-role-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Papel inválido',
              causeRef: 'bad:role',
              counterpartyLabel: 'Admin',
              actorRole: 'hacker',
              idempotencyKey: `e2e-role-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badRoleErr?.message).toMatch(
          /financial_ledger_entries_actor_role_check/,
        );

        const badDescErr = await runInSavepoint(tx, 'sp_bad_desc', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-desc-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: '   ',
              causeRef: 'bad:desc',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-desc-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badDescErr?.message).toMatch(
          /financial_ledger_entries_description_length_check/,
        );

        const badIdemLenErr = await runInSavepoint(tx, 'sp_bad_idemlen', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-idemlen-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Chave curta',
              causeRef: 'bad:idem',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: 'abc',
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badIdemLenErr?.message).toMatch(
          /financial_ledger_entries_idempotency_length_check/,
        );

        const badRevLinkErr = await runInSavepoint(tx, 'sp_bad_revlink', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-revlink-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: 500n,
              escrowDelta: 0n,
              category: 'reversal',
              description: 'Estorno sem origem',
              causeRef: 'bad:revlink',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-revlink-${suffix}`,
              requestPayloadHash: 'h',
              reversedEntryId: null,
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badRevLinkErr?.message).toMatch(
          /financial_ledger_entries_reversal_link_check/,
        );

        // 4b. finance_idempotency_records PK + CHECK constraints (FIN-LED-04)
        const cmdKey = `e2e-cmd-idem-${suffix}`;
        await tx.financeIdempotencyRecord.create({
          data: {
            idempotencyKey: cmdKey,
            federationId,
            operation: 'bill_payroll_round',
            requestPayloadHash: 'a'.repeat(64),
            responseJson: { billedClubsCount: 1 },
            createdAt: now,
          },
        });
        const dupCmdErr = await runInSavepoint(tx, 'sp_dup_cmd', () =>
          tx.financeIdempotencyRecord.create({
            data: {
              idempotencyKey: cmdKey,
              federationId,
              operation: 'bill_payroll_round',
              requestPayloadHash: 'b'.repeat(64),
              responseJson: {},
              createdAt: now,
            },
          }),
        );
        expect((dupCmdErr as { code?: string })?.code).toBe('P2002');

        const badCmdHashErr = await runInSavepoint(tx, 'sp_bad_cmdhash', () =>
          tx.financeIdempotencyRecord.create({
            data: {
              idempotencyKey: `e2e-cmd-badhash-${suffix}`,
              federationId,
              operation: 'bill_payroll_round',
              requestPayloadHash: 'short',
              responseJson: {},
              createdAt: now,
            },
          }),
        );
        expect(badCmdHashErr?.message).toMatch(
          /finance_idempotency_records_hash_length_check/,
        );

        const zeroAmtErr = await runInSavepoint(tx, 'sp_zero_amt', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-zero-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 0n,
              signedAmount: 0n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Zero invalido',
              causeRef: 'bad:1',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-zero-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(zeroAmtErr?.message).toMatch(
          /financial_ledger_entries_amount_positive_check/,
        );

        const badSignedErr = await runInSavepoint(tx, 'sp_bad_sign', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-sign-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'credit',
              amount: 500n,
              signedAmount: -500n,
              escrowDelta: 0n,
              category: 'admin_adjustment',
              description: 'Sinal invertido',
              causeRef: 'bad:2',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-sign-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badSignedErr?.message).toMatch(
          /financial_ledger_entries_signed_amount_check/,
        );

        const badEscrowDeltaErr = await runInSavepoint(tx, 'sp_bad_esc', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-esc-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 3,
              direction: 'debit',
              amount: 500n,
              signedAmount: -500n,
              escrowDelta: 500n,
              category: 'admin_adjustment',
              description: 'Escrow indevido',
              causeRef: 'bad:3',
              counterpartyLabel: 'Admin',
              actorRole: 'owner',
              idempotencyKey: `e2e-esc-${suffix}`,
              requestPayloadHash: 'h',
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(badEscrowDeltaErr?.message).toMatch(
          /financial_ledger_entries_escrow_delta_check/,
        );

        // 5. FIN-LED-02: primeiro estorno passa; segundo estorno para o mesmo reversedEntryId falha no índice único parcial
        await tx.financialLedgerEntry.create({
          data: {
            id: rev1Id,
            federationId,
            clubId: club1Id,
            seasonId: season1Id,
            sequence: 3,
            direction: 'credit',
            amount: 1_000_000n,
            signedAmount: 1_000_000n,
            escrowDelta: 0n,
            category: 'reversal',
            description: 'Estorno 1',
            causeRef: `reversal:${entry2Id}`,
            counterpartyLabel: 'Tesouraria',
            actorRole: 'owner',
            idempotencyKey: `e2e-rev1-${suffix}`,
            requestPayloadHash: 'h-rev-1',
            reversedEntryId: entry2Id,
            metadata: {},
            createdAt: now,
          },
        });

        const dupRevErr = await runInSavepoint(tx, 'sp_dup_rev', () =>
          tx.financialLedgerEntry.create({
            data: {
              id: `test-fin-rev2-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 4,
              direction: 'credit',
              amount: 1_000_000n,
              signedAmount: 1_000_000n,
              escrowDelta: 0n,
              category: 'reversal',
              description: 'Estorno duplicado',
              causeRef: `reversal:${entry2Id}`,
              counterpartyLabel: 'Tesouraria',
              actorRole: 'owner',
              idempotencyKey: `e2e-rev2-${suffix}`,
              requestPayloadHash: 'h-rev-2',
              reversedEntryId: entry2Id,
              metadata: {},
              createdAt: now,
            },
          }),
        );
        expect(dupRevErr).not.toBeNull();
        expect(
          (dupRevErr as { code?: string }).code === 'P2002' ||
            /financial_ledger_entries_unique_reversal_idx/.test(
              dupRevErr?.message ?? '',
            ),
        ).toBe(true);

        throw new ExpectedRollbackSentinel();
      });
    } catch (err) {
      if (err instanceof ExpectedRollbackSentinel) {
        rolledBack = true;
      } else {
        throw err;
      }
    }

    expect(rolledBack).toBe(true);
    const leakedEntries = await prisma.financialLedgerEntry.count({
      where: { federationId },
    });
    expect(leakedEntries).toBe(0);
  });

  it('consistencia-e-concorrencia: lock pessimista ordenado FOR UPDATE em club_financial_accounts serializa transferências cruzadas paralelas sem deadlock', async () => {
    const acc1Id = `test-lock-acc1-${suffix}`;
    const acc2Id = `test-lock-acc2-${suffix}`;
    const sortedIds = [club1Id, club2Id].sort((a, b) => a.localeCompare(b));

    await prisma.clubFinancialAccount.createMany({
      data: [
        {
          id: acc1Id,
          federationId,
          clubId: club1Id,
          accountingBalance: 50_000_000n,
          availableBalance: 50_000_000n,
          escrowReserved: 0n,
          lastSequence: 1,
          currentRoundNumber: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: acc2Id,
          federationId,
          clubId: club2Id,
          accountingBalance: 50_000_000n,
          availableBalance: 50_000_000n,
          escrowReserved: 0n,
          lastSequence: 1,
          currentRoundNumber: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    try {
      // Duas transferências cruzadas simultâneas usando o repositório real e TransactionManagerService (CLS)
      const accountRepo = moduleFixture.get(ClubFinancialAccountRepository);
      const txManager = moduleFixture.get(TransactionManagerService);

      const executeLockedTransferViaRepo = async (
        fromClubId: string,
        toClubId: string,
        amount: bigint,
      ) =>
        txManager.execute(async () => {
          const locked = await accountRepo.lockAccountsForUpdate(federationId, [
            fromClubId,
            toClubId,
          ]);
          expect(locked.map((a) => a.clubId)).toEqual(sortedIds);

          const from = locked.find((a) => a.clubId === fromClubId)!;
          const to = locked.find((a) => a.clubId === toClubId)!;

          await accountRepo.save(
            from.applyDelta({
              signedAmount: -amount,
              escrowDelta: 0n,
              nextSequence: from.lastSequence + 1,
              updatedAt: now,
            }),
          );
          await accountRepo.save(
            to.applyDelta({
              signedAmount: amount,
              escrowDelta: 0n,
              nextSequence: to.lastSequence + 1,
              updatedAt: now,
            }),
          );
        });

      await Promise.all([
        executeLockedTransferViaRepo(club1Id, club2Id, 10_000_000n),
        executeLockedTransferViaRepo(club2Id, club1Id, 4_000_000n),
      ]);

      const after = await prisma.clubFinancialAccount.findMany({
        where: { federationId, clubId: { in: [club1Id, club2Id] } },
      });
      const c1 = after.find((r) => r.clubId === club1Id)!;
      const c2 = after.find((r) => r.clubId === club2Id)!;

      expect(c1.availableBalance).toBe(44_000_000n);
      expect(c2.availableBalance).toBe(56_000_000n);
      expect(c1.availableBalance + c2.availableBalance).toBe(100_000_000n);
      expect(c1.lastSequence).toBe(3);
      expect(c2.lastSequence).toBe(3);
      expect(c1.version).toBe(3);
      expect(c2.version).toBe(3);
    } finally {
      await prisma.clubFinancialAccount.deleteMany({
        where: { id: { in: [acc1Id, acc2Id] } },
      });
    }
  });

  it('SQD-TAC-01 & SQD-ELE-02: PostgreSQL reforça CHECKs de squad_game_plans, transferListing e realiza troca atômica de camisa sem violar UNIQUE/CHECK', async () => {
    const player2Id = `test-player-2-${suffix}`;
    const cp1Id = `test-cp-swap-1-${suffix}`;
    const cp2Id = `test-cp-swap-2-${suffix}`;
    const sgpId = `test-sgp-1-${suffix}`;

    const baseAttrs99 = {
      attack: 75,
      defense: 75,
      balance: 75,
      stamina: 75,
      topSpeed: 75,
      acceleration: 75,
      response: 75,
      agility: 75,
      dribbleAccuracy: 75,
      dribbleSpeed: 75,
      shortPassAccuracy: 75,
      shortPassSpeed: 75,
      longPassAccuracy: 75,
      longPassSpeed: 75,
      shotAccuracy: 75,
      shotPower: 75,
      shotTechnique: 75,
      freeKickAccuracy: 75,
      curling: 75,
      header: 75,
      jump: 75,
      technique: 75,
      aggressiveness: 75,
      mentality: 75,
      goalkeepingSkills: 50,
      teamwork: 75,
    };
    const baseAttrs8 = {
      condition: 6,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 5,
    };

    await prisma.player.create({
      data: {
        id: player2Id,
        federationId,
        optPlayerId: 902,
        name: 'Swap Partner Player',
        nationality: 'Brazil',
        age: 23,
        preferredFoot: 'R',
        favouredSide: 'S',
        injuryTolerance: 'B',
        registeredPosition: 'CF',
        playablePositions: ['CF'],
        overall: 80,
        baseOverall: 80,
        attributes99: baseAttrs99,
        baseAttributes99: baseAttrs99,
        attributes8: baseAttrs8,
        baseAttributes8: baseAttrs8,
        specialSkills: [],
        baseSpecialSkills: [],
        createdAt: now,
        updatedAt: now,
      },
    });

    await prisma.clubPlayer.createMany({
      data: [
        {
          id: cp1Id,
          federationId,
          seasonId: season1Id,
          clubId: club1Id,
          playerId: player1Id,
          shirtNumber: 10,
          transferListing: 'none',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: cp2Id,
          federationId,
          seasonId: season1Id,
          clubId: club1Id,
          playerId: player2Id,
          shirtNumber: 7,
          transferListing: 'for_sale',
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    try {
      // CHECK de transferListing inválido deve falhar no PostgreSQL
      await expect(
        prisma.clubPlayer.update({
          where: { id: cp1Id },
          data: { transferListing: 'invalid_status' },
        }),
      ).rejects.toThrow(/club_players_transfer_listing_check/);

      // Troca atômica de camisa via repositório real (player1 #10 <-> player2 #7)
      const squadRepo = moduleFixture.get(SquadGamePlanRepository);
      const txManager = moduleFixture.get(TransactionManagerService);
      const swapResult = await txManager.execute(() =>
        squadRepo.updatePlayerShirtNumberAtomicSwap({
          federationId,
          seasonId: season1Id,
          clubId: club1Id,
          playerId: player1Id,
          newShirtNumber: 7,
          tempFreeShirtNumber: 99,
          updatedAt: now,
        }),
      );

      expect(swapResult).toEqual({
        playerId: player1Id,
        playerName: 'Adriano',
        previousShirtNumber: 10,
        newShirtNumber: 7,
        swappedWithPlayerId: player2Id,
        swappedWithPlayerName: 'Swap Partner Player',
      });

      const [after1, after2] = await Promise.all([
        prisma.clubPlayer.findUnique({ where: { id: cp1Id } }),
        prisma.clubPlayer.findUnique({ where: { id: cp2Id } }),
      ]);
      expect(after1?.shirtNumber).toBe(7);
      expect(after2?.shirtNumber).toBe(10);

      // Concorrência real (FOR UPDATE): duas trocas paralelas entre os mesmos jogadores não causam P2002 nem deadlock
      const [concurrentA, concurrentB] = await Promise.all([
        txManager.execute(() =>
          squadRepo.updatePlayerShirtNumberAtomicSwap({
            federationId,
            seasonId: season1Id,
            clubId: club1Id,
            playerId: player1Id,
            newShirtNumber: 10,
            tempFreeShirtNumber: null,
            updatedAt: now,
          }),
        ),
        txManager.execute(() =>
          squadRepo.updatePlayerShirtNumberAtomicSwap({
            federationId,
            seasonId: season1Id,
            clubId: club1Id,
            playerId: player2Id,
            newShirtNumber: 9,
            tempFreeShirtNumber: null,
            updatedAt: now,
          }),
        ),
      ]);
      expect(concurrentA).not.toBeNull();
      expect(concurrentB).not.toBeNull();
      const [afterConc1, afterConc2] = await Promise.all([
        prisma.clubPlayer.findUnique({ where: { id: cp1Id } }),
        prisma.clubPlayer.findUnique({ where: { id: cp2Id } }),
      ]);
      expect(afterConc1?.shirtNumber).toBeDefined();
      expect(afterConc2?.shirtNumber).toBeDefined();
      expect(afterConc1?.shirtNumber).not.toBe(afterConc2?.shirtNumber);

      // squad_game_plans: gravação válida + bloqueio de duplicidade [seasonId, clubId] e CHECKs SQL
      const validStarters = Array.from(
        { length: 11 },
        (_, i) => `starter-${i + 1}`,
      );
      await prisma.squadGamePlan.create({
        data: {
          id: sgpId,
          federationId,
          seasonId: season1Id,
          clubId: club1Id,
          activePlanId: 'plan_a',
          starterPlayerIdsJson: validStarters,
          setPiecesJson: { captain: 'starter-1' },
          quickStrategiesJson: [0, 1, 2, 3],
          cbOverlapStarterIndex: 1,
          strategyAuto: false,
          plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      });

      // Duplicidade [seasonId, clubId]
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-dup-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club1Id,
            activePlanId: 'plan_b',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // CHECK activePlanId inválido
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-plan-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_z',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_active_plan_check/);

      // CHECK starterPlayerIdsJson > 11
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-starters-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: Array.from(
              { length: 12 },
              (_, i) => `starter-${i + 1}`,
            ),
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_starters_array_check/);

      // CHECK quickStrategiesJson != 4
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-quick-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 1],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_quick_strategies_check/);

      // CHECK cbOverlapStarterIndex > 10 e < 0
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-cb-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 11,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_cb_overlap_range_check/);

      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-cb-neg-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: -1,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_cb_overlap_range_check/);

      // CHECK version < 1
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-sgp-bad-ver-${suffix}`,
            federationId,
            seasonId: season1Id,
            clubId: club2Id,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: validStarters,
            setPiecesJson: { captain: 'starter-1' },
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 0,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_version_positive_check/);
    } finally {
      await prisma.squadGamePlan.deleteMany({ where: { id: sgpId } });
      await prisma.clubPlayer.deleteMany({
        where: { id: { in: [cp1Id, cp2Id] } },
      });
      await prisma.player.deleteMany({ where: { id: player2Id } });
    }
  });

  it('DRF-CFG-01, DRF-VAL-01, AUC-CON-01 & AUC-RT-01: PostgreSQL reforça CHECKs e índices únicos parciais das tabelas de draft e serializa picks concorrentes', async () => {
    const sessionId = `test-draft-sess-${suffix}`;
    const lot1Id = `test-draft-lot-1-${suffix}`;
    const pick1Id = `test-draft-pick-1-${suffix}`;

    await prisma.draftSession.create({
      data: {
        id: sessionId,
        federationId,
        seasonId: season2Id,
        kind: 'initial',
        mode: 'opening_auction',
        status: 'live',
        allowVacantClubs: true,
        configVersion: 1,
        configSnapshotJson: { draftMode: 'opening_auction' },
        snapshotFingerprint: 'fp-e2e',
        clubOrderJson: [club1Id, club2Id],
        scheduleJson: [],
        currentSlotIndex: 0,
        sequence: 1,
        version: 1,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });

    try {
      // CHECK de ciclo de vida: live sem startedAt falha
      await expect(
        prisma.draftSession.create({
          data: {
            id: `test-draft-bad-lc-${suffix}`,
            federationId,
            seasonId: season1Id,
            kind: 'initial',
            mode: 'snake',
            status: 'live',
            configSnapshotJson: {},
            snapshotFingerprint: 'fp',
            clubOrderJson: [],
            scheduleJson: [],
            startedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/draft_sessions_lifecycle_check/);

      // CHECK: pick skipped com playerId preenchido falha
      await expect(
        prisma.draftPick.create({
          data: {
            id: `test-pick-bad-skip-${suffix}`,
            federationId,
            sessionId,
            seasonId: season2Id,
            slotIndex: 0,
            overallPickNumber: 1,
            roundNumber: 1,
            clubId: club1Id,
            playerId: player1Id,
            origin: 'skipped',
            ruleVersion: 1,
            idempotencyKey: `idem-bad-skip-${suffix}`,
            actorName: 'Sistema',
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/draft_picks_player_consistency_check/);

      // Concorrência paralela real: dois picks simultâneos disputando o mesmo playerId -> apenas 1 vence, outro recebe P2002
      const [resA, resB] = await Promise.allSettled([
        prisma.draftPick.create({
          data: {
            id: pick1Id,
            federationId,
            sessionId,
            seasonId: season2Id,
            slotIndex: 0,
            overallPickNumber: 1,
            roundNumber: 1,
            clubId: club1Id,
            playerId: player1Id,
            origin: 'manual_pick',
            ruleVersion: 1,
            idempotencyKey: `idem-race-a-${suffix}`,
            actorName: 'Tec 1',
            createdAt: now,
          },
        }),
        prisma.draftPick.create({
          data: {
            id: `test-draft-pick-2-${suffix}`,
            federationId,
            sessionId,
            seasonId: season2Id,
            slotIndex: 1,
            overallPickNumber: 2,
            roundNumber: 1,
            clubId: club2Id,
            playerId: player1Id,
            origin: 'manual_pick',
            ruleVersion: 1,
            idempotencyKey: `idem-race-b-${suffix}`,
            actorName: 'Tec 2',
            createdAt: now,
          },
        }),
      ]);
      const fulfilled = [resA, resB].filter((r) => r.status === 'fulfilled');
      const rejected = [resA, resB].filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      // Índice único parcial: no máximo 1 lote open por sessão
      await prisma.draftAuctionLot.create({
        data: {
          id: lot1Id,
          federationId,
          sessionId,
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          nominatedByClubId: club1Id,
          playerId: player1Id,
          status: 'open',
          openingBid: 1_000_000n,
          currentBid: 1_000_000n,
          minIncrement: 500_000n,
          leaderClubId: club1Id,
          endsAt: new Date(now.getTime() + 45_000),
          createdAt: now,
          updatedAt: now,
        },
      });

      await expect(
        prisma.draftAuctionLot.create({
          data: {
            id: `test-draft-lot-2-${suffix}`,
            federationId,
            sessionId,
            slotIndex: 1,
            overallPickNumber: 2,
            roundNumber: 1,
            nominatedByClubId: club2Id,
            playerId: player1Id,
            status: 'open',
            openingBid: 1_000_000n,
            currentBid: 1_000_000n,
            minIncrement: 500_000n,
            leaderClubId: club2Id,
            endsAt: new Date(now.getTime() + 45_000),
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // CHECK de lance positivo
      await expect(
        prisma.draftAuctionBid.create({
          data: {
            id: `test-draft-bid-zero-${suffix}`,
            federationId,
            sessionId,
            lotId: lot1Id,
            clubId: club1Id,
            bidderName: 'Tec 1',
            amount: 0n,
            idempotencyKey: `idem-bid-zero-${suffix}`,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/draft_auction_bids_amount_positive_check/);
    } finally {
      await prisma.draftSession.deleteMany({ where: { id: sessionId } });
    }
  });

  it('IDN-AUT-02: M1 garante unicidade case-insensitive em users(email, username) e consistência de identities.passwordHash', async () => {
    const localIdentityId = `test-id-local-${suffix}`;
    const localNullHashIdentityId = `test-id-local-null-${suffix}`;
    const googleIdentityId = `test-id-google-${suffix}`;

    try {
      // Unicidade case-insensitive de email (users_email_lower_key)
      await expect(
        prisma.user.create({
          data: {
            id: `test-user-dup-email-ci-${suffix}`,
            name: 'Duplicate Email Case',
            email: `OWNER-${suffix.toUpperCase()}@CONSTRAINTS.TEST`,
            username: `unique_user_email_ci_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Unicidade case-insensitive de username (users_username_lower_key)
      await expect(
        prisma.user.create({
          data: {
            id: `test-user-dup-username-ci-${suffix}`,
            name: 'Duplicate Username Case',
            email: `unique-user-ci-${suffix}@constraints.test`,
            username: `OWNER_${suffix.toUpperCase()}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // identities: LOCAL com passwordHash preenchido é aceito
      await prisma.identity.create({
        data: {
          id: localIdentityId,
          userId: ownerId,
          provider: 'LOCAL',
          providerId: `owner-${suffix}@constraints.test`,
          passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$test-hash',
          createdAt: now,
          updatedAt: now,
        },
      });

      // identities: LOCAL com passwordHash null (compatibilidade expand pré-1B) é aceito
      await prisma.identity.create({
        data: {
          id: localNullHashIdentityId,
          userId: memberUserId,
          provider: 'LOCAL',
          providerId: `member-${suffix}@constraints.test`,
          passwordHash: null,
          createdAt: now,
          updatedAt: now,
        },
      });

      // identities: OAuth (GOOGLE) com passwordHash null é aceito
      await prisma.identity.create({
        data: {
          id: googleIdentityId,
          userId: ownerId,
          provider: 'GOOGLE',
          providerId: `google-sub-${suffix}`,
          passwordHash: null,
          createdAt: now,
          updatedAt: now,
        },
      });

      // CHECK: OAuth (DISCORD) com passwordHash preenchido deve falhar
      await expect(
        prisma.identity.create({
          data: {
            id: `test-id-oauth-hash-${suffix}`,
            userId: ownerId,
            provider: 'DISCORD',
            providerId: `discord-sub-${suffix}`,
            passwordHash: '$argon2id$forbidden-on-oauth',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/identities_password_hash_consistency_check/);

      // CHECK: LOCAL com passwordHash em branco deve falhar
      await expect(
        prisma.identity.update({
          where: { id: localNullHashIdentityId },
          data: { passwordHash: '   ' },
        }),
      ).rejects.toThrow(/identities_password_hash_consistency_check/);

      // CHECK: provider fora do enum permitido deve falhar
      await expect(
        prisma.identity.create({
          data: {
            id: `test-id-bad-provider-${suffix}`,
            userId: ownerId,
            provider: 'GITHUB',
            providerId: `gh-${suffix}`,
            passwordHash: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/identities_provider_check/);

      // CHECK: providerId em branco deve falhar
      await expect(
        prisma.identity.create({
          data: {
            id: `test-id-empty-pid-${suffix}`,
            userId: memberUserId,
            provider: 'GOOGLE',
            providerId: '   ',
            passwordHash: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/identities_provider_id_non_empty_check/);
    } finally {
      await prisma.identity.deleteMany({
        where: {
          id: {
            in: [localIdentityId, localNullHashIdentityId, googleIdentityId],
          },
        },
      });
    }
  });

  it('PLT-AUD-01: triggers SQL append-only bloqueiam UPDATE/DELETE/TRUNCATE e CHECKs protegem audit_logs no PostgreSQL real', async () => {
    class ExpectedRollbackSentinel extends Error {
      constructor() {
        super('EXPECTED_ROLLBACK');
      }
    }

    const audit1Id = `test-audit-1-${suffix}`;

    const runInSavepoint = async (
      tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
      spName: string,
      work: () => Promise<unknown>,
    ): Promise<Error | null> => {
      await tx.$executeRawUnsafe(`SAVEPOINT ${spName}`);
      try {
        await work();
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${spName}`);
        return null;
      } catch (err) {
        await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${spName}`);
        return err instanceof Error ? err : new Error(String(err));
      }
    };

    let rolledBack = false;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.auditLog.create({
          data: {
            id: audit1Id,
            federationId,
            actorUserId: ownerId,
            actorRole: 'owner',
            action: 'federation.settings_updated',
            entityType: 'federation',
            entityId: federationId,
            before: { name: 'Old' },
            after: { name: 'New' },
            createdAt: now,
          },
        });

        // Trigger PLT-AUD-01: UPDATE em linha existente
        const updateErr = await runInSavepoint(
          tx,
          'sp_audit_upd',
          () =>
            tx.$executeRaw`UPDATE audit_logs SET action = 'tampered' WHERE id = ${audit1Id}`,
        );
        expect(updateErr?.message).toMatch(/PLT-AUD-01.*UPDATE is prohibited/);

        // Trigger PLT-AUD-01 (statement): UPDATE com 0 linhas afetadas também falha
        const zeroRowUpdateErr = await runInSavepoint(
          tx,
          'sp_audit_upd_zero',
          () =>
            tx.$executeRaw`UPDATE audit_logs SET action = 'tampered' WHERE id = 'nonexistent-audit-id'`,
        );
        expect(zeroRowUpdateErr?.message).toMatch(
          /PLT-AUD-01.*UPDATE is prohibited/,
        );

        // Trigger PLT-AUD-01: DELETE em linha existente
        const deleteErr = await runInSavepoint(
          tx,
          'sp_audit_del',
          () => tx.$executeRaw`DELETE FROM audit_logs WHERE id = ${audit1Id}`,
        );
        expect(deleteErr?.message).toMatch(/PLT-AUD-01.*DELETE is prohibited/);

        // Trigger PLT-AUD-01 (statement): DELETE com 0 linhas afetadas também falha
        const zeroRowDeleteErr = await runInSavepoint(
          tx,
          'sp_audit_del_zero',
          () =>
            tx.$executeRaw`DELETE FROM audit_logs WHERE id = 'nonexistent-audit-id'`,
        );
        expect(zeroRowDeleteErr?.message).toMatch(
          /PLT-AUD-01.*DELETE is prohibited/,
        );

        // Trigger PLT-AUD-01: TRUNCATE falha
        const truncateErr = await runInSavepoint(tx, 'sp_audit_trunc', () =>
          tx.$executeRawUnsafe('TRUNCATE TABLE audit_logs'),
        );
        expect(truncateErr?.message).toMatch(
          /PLT-AUD-01.*TRUNCATE is prohibited/,
        );

        // CHECKs de campos obrigatórios não vazios em audit_logs
        const emptyActionErr = await runInSavepoint(tx, 'sp_audit_action', () =>
          tx.auditLog.create({
            data: {
              id: `test-audit-bad-action-${suffix}`,
              federationId,
              action: '   ',
              entityType: 'federation',
              entityId: federationId,
              createdAt: now,
            },
          }),
        );
        expect(emptyActionErr?.message).toMatch(
          /audit_logs_action_non_empty_check/,
        );

        const emptyEntityTypeErr = await runInSavepoint(
          tx,
          'sp_audit_etype',
          () =>
            tx.auditLog.create({
              data: {
                id: `test-audit-bad-etype-${suffix}`,
                federationId,
                action: 'federation.updated',
                entityType: '',
                entityId: federationId,
                createdAt: now,
              },
            }),
        );
        expect(emptyEntityTypeErr?.message).toMatch(
          /audit_logs_entity_type_non_empty_check/,
        );

        const emptyEntityIdErr = await runInSavepoint(tx, 'sp_audit_eid', () =>
          tx.auditLog.create({
            data: {
              id: `test-audit-bad-eid-${suffix}`,
              federationId,
              action: 'federation.updated',
              entityType: 'federation',
              entityId: '  ',
              createdAt: now,
            },
          }),
        );
        expect(emptyEntityIdErr?.message).toMatch(
          /audit_logs_entity_id_non_empty_check/,
        );

        throw new ExpectedRollbackSentinel();
      });
    } catch (err) {
      if (err instanceof ExpectedRollbackSentinel) {
        rolledBack = true;
      } else {
        throw err;
      }
    }

    expect(rolledBack).toBe(true);
    const leaked = await prisma.auditLog.findUnique({
      where: { id: audit1Id },
    });
    expect(leaked).toBeNull();

    // Confirma no catálogo pg_trigger que os 3 triggers append-only (ROW, STATEMENT, TRUNCATE) estão ativos
    const triggers = await prisma.$queryRaw<
      Array<{ tgname: string; tgenabled: string }>
    >`
      SELECT t.tgname, t.tgenabled::text
      FROM pg_trigger t
      INNER JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relname = 'audit_logs'
        AND NOT t.tgisinternal
    `;
    const enabledTriggers = new Map(
      triggers.map((row) => [row.tgname, row.tgenabled]),
    );
    expect(enabledTriggers.get('audit_logs_no_update_delete_trg')).toBe('O');
    expect(enabledTriggers.get('audit_logs_no_update_delete_stmt_trg')).toBe(
      'O',
    );
    expect(enabledTriggers.get('audit_logs_no_truncate_trg')).toBe('O');
  });

  it('IDN-DEL-01, IDN-SES-01 & OPT-VAL-01: M3 aplica CHECK constraints em users, refresh_tokens_sessions, outbox_events e option_file_snapshots', async () => {
    const deletedUserId = `test-user-deleted-${suffix}`;
    const suspendedUserId = `test-user-suspended-${suffix}`;
    const validSessionId = `test-sess-valid-${suffix}`;
    const validProcessedOutboxId = `test-outbox-proc-${suffix}`;
    const validFailedOutboxId = `test-outbox-fail-${suffix}`;
    const validOptId = `test-opt-valid-${suffix}`;
    const validSha256 = 'a'.repeat(56) + suffix.padEnd(8, '0').slice(0, 8);

    try {
      // 1. users CHECKs
      await expect(
        prisma.user.create({
          data: {
            id: `test-user-bad-name-${suffix}`,
            name: '   ',
            email: `bad-name-${suffix}@constraints.test`,
            username: `bad_name_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_name_non_empty_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-bad-email-${suffix}`,
            name: 'Bad Email',
            email: '  ',
            username: `bad_email_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_email_non_empty_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-bad-uname-${suffix}`,
            name: 'Bad Username',
            email: `bad-uname-${suffix}@constraints.test`,
            username: '',
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_username_non_empty_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-bad-role-${suffix}`,
            name: 'Bad Role',
            email: `bad-role-${suffix}@constraints.test`,
            username: `bad_role_${suffix}`,
            role: 'SUPERADMIN',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_role_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-bad-status-${suffix}`,
            name: 'Bad Status',
            email: `bad-status-${suffix}@constraints.test`,
            username: `bad_status_${suffix}`,
            role: 'USER',
            status: 'BANNED',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_status_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-del-no-ts-${suffix}`,
            name: 'Deleted Without Timestamp',
            email: `del-nots-${suffix}@constraints.test`,
            username: `del_nots_${suffix}`,
            role: 'USER',
            status: 'DELETED',
            deletedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_deleted_lifecycle_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-act-with-ts-${suffix}`,
            name: 'Active With DeletedAt',
            email: `act-ts-${suffix}@constraints.test`,
            username: `act_ts_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            deletedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_deleted_lifecycle_check/);

      await expect(
        prisma.user.create({
          data: {
            id: `test-user-susp-with-ts-${suffix}`,
            name: 'Suspended With DeletedAt',
            email: `susp-ts-${suffix}@constraints.test`,
            username: `susp_ts_${suffix}`,
            role: 'USER',
            status: 'SUSPENDED',
            deletedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/users_deleted_lifecycle_check/);

      // Soft-delete consistente (status='DELETED' + deletedAt preenchido) e SUSPENDED (deletedAt=null) são aceitos
      await prisma.user.createMany({
        data: [
          {
            id: deletedUserId,
            name: 'Deleted User Valid',
            email: `deleted-valid-${suffix}@constraints.test`,
            username: `deleted_valid_${suffix}`,
            role: 'ADMIN',
            status: 'DELETED',
            deletedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: suspendedUserId,
            name: 'Suspended User Valid',
            email: `suspended-valid-${suffix}@constraints.test`,
            username: `suspended_valid_${suffix}`,
            role: 'USER',
            status: 'SUSPENDED',
            deletedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      // 2. refresh_tokens_sessions CHECKs
      const future = new Date(now.getTime() + 60_000);
      const past = new Date(now.getTime() - 60_000);

      await expect(
        prisma.refreshTokenSession.create({
          data: {
            id: `test-sess-empty-hash-${suffix}`,
            userId: ownerId,
            tokenHash: '   ',
            familyId: `fam-${suffix}`,
            device: 'jest',
            ipAddress: '127.0.0.1',
            createdAt: now,
            expiresAt: future,
          },
        }),
      ).rejects.toThrow(/refresh_tokens_sessions_token_hash_non_empty_check/);

      await expect(
        prisma.refreshTokenSession.create({
          data: {
            id: `test-sess-empty-fam-${suffix}`,
            userId: ownerId,
            tokenHash: `hash-empty-fam-${suffix}`,
            familyId: '',
            device: 'jest',
            ipAddress: '127.0.0.1',
            createdAt: now,
            expiresAt: future,
          },
        }),
      ).rejects.toThrow(/refresh_tokens_sessions_family_id_non_empty_check/);

      await expect(
        prisma.refreshTokenSession.create({
          data: {
            id: `test-sess-exp-eq-${suffix}`,
            userId: ownerId,
            tokenHash: `hash-exp-eq-${suffix}`,
            familyId: `fam-${suffix}`,
            device: 'jest',
            ipAddress: '127.0.0.1',
            createdAt: now,
            expiresAt: now,
          },
        }),
      ).rejects.toThrow(/refresh_tokens_sessions_expires_after_created_check/);

      await expect(
        prisma.refreshTokenSession.create({
          data: {
            id: `test-sess-rev-past-${suffix}`,
            userId: ownerId,
            tokenHash: `hash-rev-past-${suffix}`,
            familyId: `fam-${suffix}`,
            device: 'jest',
            ipAddress: '127.0.0.1',
            createdAt: now,
            expiresAt: future,
            revokedAt: past,
          },
        }),
      ).rejects.toThrow(/refresh_tokens_sessions_revoked_after_created_check/);

      // Borda exata: revokedAt === createdAt e expiresAt > createdAt é aceito
      await prisma.refreshTokenSession.create({
        data: {
          id: validSessionId,
          userId: ownerId,
          tokenHash: `hash-valid-${suffix}`,
          familyId: `fam-valid-${suffix}`,
          device: 'jest',
          ipAddress: '127.0.0.1',
          createdAt: now,
          expiresAt: future,
          revokedAt: now,
        },
      });

      // 3. outbox_events CHECKs
      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-bad-aggtype-${suffix}`,
            federationId,
            aggregateType: ' ',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_aggregate_type_non_empty_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-bad-aggid-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: '',
            eventType: 'DraftRoomUpdated',
            payload: {},
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_aggregate_id_non_empty_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-bad-evtype-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: '   ',
            payload: {},
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_event_type_non_empty_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-bad-status-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            status: 'UNKNOWN',
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_status_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-neg-attempts-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            attempts: -1,
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_attempts_non_negative_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-proc-nots-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            status: 'PROCESSED',
            processedAt: null,
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_processed_lifecycle_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-pend-ts-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            status: 'PENDING',
            processedAt: now,
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_processed_lifecycle_check/);

      await expect(
        prisma.outboxEvent.create({
          data: {
            id: `test-ob-fail-ts-${suffix}`,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: {},
            status: 'FAILED',
            processedAt: now,
            availableAt: now,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/outbox_events_processed_lifecycle_check/);

      // Estados válidos PROCESSED (com processedAt) e FAILED (sem processedAt) são aceitos
      await prisma.outboxEvent.createMany({
        data: [
          {
            id: validProcessedOutboxId,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-1',
            eventType: 'DraftRoomUpdated',
            payload: { seq: 1 },
            status: 'PROCESSED',
            attempts: 0,
            availableAt: now,
            processedAt: now,
            createdAt: now,
          },
          {
            id: validFailedOutboxId,
            federationId,
            aggregateType: 'DraftSession',
            aggregateId: 'agg-2',
            eventType: 'DraftRoomUpdated',
            payload: { seq: 2 },
            status: 'FAILED',
            attempts: 5,
            availableAt: now,
            processedAt: null,
            lastError: 'permanent failure',
            createdAt: now,
          },
        ],
      });

      // 4. option_file_snapshots CHECKs
      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-bad-sha-${suffix}`,
            sha256: 'INVALID-SHA256',
            name: 'Bad SHA',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_sha256_format_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-upper-sha-${suffix}`,
            sha256: 'A'.repeat(64),
            name: 'Uppercase SHA',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_sha256_format_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-bad-name-${suffix}`,
            sha256: validSha256,
            name: '   ',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_name_non_empty_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-bad-fname-${suffix}`,
            sha256: validSha256,
            name: 'Valid Name',
            fileName: '',
            platform: 'pc_raw',
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_file_name_non_empty_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-bad-plat-${suffix}`,
            sha256: validSha256,
            name: 'Bad Platform',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'xbox360',
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_platform_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-neg-clubs-${suffix}`,
            sha256: validSha256,
            name: 'Negative Clubs',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            clubsCount: -1,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_counts_non_negative_check/);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: `test-opt-neg-players-${suffix}`,
            sha256: validSha256,
            name: 'Negative Players',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'ps2_max',
            clubsCount: 0,
            playersCount: -1,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/option_file_snapshots_counts_non_negative_check/);

      // Snapshot válido com contagens 0 (borda exata >= 0) é aceito
      await prisma.optionFileSnapshot.create({
        data: {
          id: validOptId,
          sha256: validSha256,
          name: 'Snapshot Valid Zero Counts',
          fileName: 'KONAMI-WIN32PES6OPT',
          platform: 'pc_raw',
          clubsCount: 0,
          playersCount: 0,
          clubsJson: [],
          playersJson: [],
          squadsJson: [],
          warningsJson: [],
          createdAt: now,
          updatedAt: now,
        },
      });
    } finally {
      await prisma.optionFileSnapshot.deleteMany({ where: { id: validOptId } });
      await prisma.outboxEvent.deleteMany({
        where: { id: { in: [validProcessedOutboxId, validFailedOutboxId] } },
      });
      await prisma.refreshTokenSession.deleteMany({
        where: { id: validSessionId },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [deletedUserId, suspendedUserId] } },
      });
    }
  });

  it('consistencia-e-concorrencia: catálogo de índices M1/M3 reflete novos índices sem redundâncias e claimPendingForRelay serializa concorrência com FOR UPDATE SKIP LOCKED', async () => {
    // 1. Verifica catálogo pg_indexes para novos índices e drop dos redundantes
    const indexRows = await prisma.$queryRaw<
      Array<{ indexname: string; indexdef: string }>
    >`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename IN (
          'users',
          'refresh_tokens_sessions',
          'audit_logs',
          'outbox_events',
          'federation_members',
          'club_financial_accounts'
        )
    `;
    const indexNames = new Set(indexRows.map((row) => row.indexname));

    // Novos índices esperados
    expect(indexNames.has('users_email_lower_key')).toBe(true);
    expect(indexNames.has('users_username_lower_key')).toBe(true);
    expect(indexNames.has('outbox_events_pending_relay_idx')).toBe(true);
    expect(indexNames.has('refresh_tokens_sessions_expiresAt_idx')).toBe(true);
    expect(
      indexNames.has('audit_logs_federationId_createdAt_id_desc_idx'),
    ).toBe(true);

    const pendingRelayIndex = indexRows.find(
      (row) => row.indexname === 'outbox_events_pending_relay_idx',
    );
    expect(pendingRelayIndex?.indexdef).toMatch(
      /\("eventType", "availableAt", "createdAt", id\).*WHERE.*status.*PENDING/i,
    );

    const auditDescIndex = indexRows.find(
      (row) =>
        row.indexname === 'audit_logs_federationId_createdAt_id_desc_idx',
    );
    expect(auditDescIndex?.indexdef).toMatch(
      /\("federationId", "createdAt" DESC, id DESC\)/i,
    );

    // Índices redundantes / substituídos devem ter sido removidos
    expect(indexNames.has('refresh_tokens_sessions_tokenHash_idx')).toBe(false);
    expect(indexNames.has('federation_members_federationId_clubId_idx')).toBe(
      false,
    );
    expect(indexNames.has('club_financial_accounts_federationId_idx')).toBe(
      false,
    );
    expect(indexNames.has('audit_logs_federationId_createdAt_idx')).toBe(false);

    // 2. Testa PrismaOutboxEventRepository.claimPendingForRelay no PostgreSQL real
    const outboxRepo = moduleFixture.get(OutboxEventRepository);
    const txManager = moduleFixture.get(TransactionManagerService);
    const uniqueEventType = `DraftRoomUpdated_SkipLock_${suffix}`;
    const otherEventType = `OtherEvent_SkipLock_${suffix}`;

    const t1 = new Date('2026-12-13T18:00:01.000Z');
    const t2 = new Date('2026-12-13T18:00:02.000Z');
    const tFuture = new Date('2026-12-13T18:10:00.000Z');
    const queryNow = new Date('2026-12-13T18:00:05.000Z');

    const ev1Id = `test-ob-claim-1-${suffix}`;
    const ev2Id = `test-ob-claim-2-${suffix}`;
    const evFutureId = `test-ob-claim-future-${suffix}`;
    const evProcessedId = `test-ob-claim-proc-${suffix}`;
    const evOtherTypeId = `test-ob-claim-other-${suffix}`;

    await prisma.outboxEvent.createMany({
      data: [
        {
          id: ev1Id,
          federationId,
          aggregateType: 'DraftSession',
          aggregateId: 'sess-1',
          eventType: uniqueEventType,
          payload: { order: 1 },
          status: 'PENDING',
          attempts: 0,
          availableAt: t1,
          createdAt: t1,
        },
        {
          id: ev2Id,
          federationId,
          aggregateType: 'DraftSession',
          aggregateId: 'sess-1',
          eventType: uniqueEventType,
          payload: { order: 2 },
          status: 'PENDING',
          attempts: 0,
          availableAt: t2,
          createdAt: t2,
        },
        {
          id: evFutureId,
          federationId,
          aggregateType: 'DraftSession',
          aggregateId: 'sess-1',
          eventType: uniqueEventType,
          payload: { order: 3 },
          status: 'PENDING',
          attempts: 0,
          availableAt: tFuture,
          createdAt: t1,
        },
        {
          id: evProcessedId,
          federationId,
          aggregateType: 'DraftSession',
          aggregateId: 'sess-1',
          eventType: uniqueEventType,
          payload: { order: 4 },
          status: 'PROCESSED',
          attempts: 0,
          availableAt: t1,
          processedAt: t2,
          createdAt: t1,
        },
        {
          id: evOtherTypeId,
          federationId,
          aggregateType: 'DraftSession',
          aggregateId: 'sess-1',
          eventType: otherEventType,
          payload: { order: 5 },
          status: 'PENDING',
          attempts: 0,
          availableAt: t1,
          createdAt: t1,
        },
      ],
    });

    let releaseTxA: (() => void) | undefined;
    let releaseTxB: (() => void) | undefined;
    let txAPromise: Promise<string[]> | undefined;
    let txBPromise: Promise<string[]> | undefined;

    try {
      // Filtro por eventTypes, status PENDING, availableAt <= now e ordem FIFO
      const sequentialClaim = await txManager.execute(() =>
        outboxRepo.claimPendingForRelay({
          now: queryNow,
          limit: 10,
          eventTypes: [uniqueEventType],
        }),
      );
      expect(sequentialClaim.map((e) => e.id)).toEqual([ev1Id, ev2Id]);

      // Concorrência real FOR UPDATE SKIP LOCKED entre duas transações simultâneas:
      // Tx A trava ev1Id e mantém a transação aberta; Tx B pula ev1Id e reivindica ev2Id imediatamente;
      // Tx C não encontra nenhum pendente livre e retorna [].
      const txAGate = new Promise<void>((resolve) => {
        releaseTxA = resolve;
      });
      let notifyTxALocked!: () => void;
      const txALocked = new Promise<void>((resolve) => {
        notifyTxALocked = resolve;
      });

      txAPromise = txManager.execute(async () => {
        const claimed = await outboxRepo.claimPendingForRelay({
          now: queryNow,
          limit: 1,
          eventTypes: [uniqueEventType],
        });
        notifyTxALocked();
        await txAGate;
        return claimed.map((e) => e.id);
      });

      await txALocked;

      const txBGate = new Promise<void>((resolve) => {
        releaseTxB = resolve;
      });
      let notifyTxBLocked!: () => void;
      const txBLocked = new Promise<void>((resolve) => {
        notifyTxBLocked = resolve;
      });

      txBPromise = txManager.execute(async () => {
        const claimed = await outboxRepo.claimPendingForRelay({
          now: queryNow,
          limit: 1,
          eventTypes: [uniqueEventType],
        });
        notifyTxBLocked();
        await txBGate;
        return claimed.map((e) => e.id);
      });

      await txBLocked;

      const claimedByC = await txManager.execute(() =>
        outboxRepo.claimPendingForRelay({
          now: queryNow,
          limit: 1,
          eventTypes: [uniqueEventType],
        }),
      );

      releaseTxB?.();
      releaseTxA?.();

      const [claimedByA, claimedByB] = await Promise.all([
        txAPromise,
        txBPromise,
      ]);

      expect(claimedByA).toEqual([ev1Id]);
      expect(claimedByB).toEqual([ev2Id]);
      expect(claimedByC).toEqual([]);
    } finally {
      releaseTxB?.();
      releaseTxA?.();
      await Promise.allSettled(
        [txAPromise, txBPromise].filter(
          (p): p is Promise<string[]> => p !== undefined,
        ),
      );
      await prisma.outboxEvent.deleteMany({
        where: {
          id: {
            in: [ev1Id, ev2Id, evFutureId, evProcessedId, evOtherTypeId],
          },
        },
      });
    }
  });

  it('IDN-AUT-02: M2 remove coluna legada users.password após cutover para identities.passwordHash', async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'users'
        AND column_name = 'password'
    `;

    expect(columns).toHaveLength(0);
  });

  it('OPT-VAL-01 / SQD-PLY-01 / TRN-POS-01: M4 impõe projectionVersion >= 1, único defaultTemplate em option_file_snapshots e todos os CHECKs em players', async () => {
    const optBadVerId = `test-m4-opt-badver-${suffix}`;
    const optDef1Id = `test-m4-opt-def1-${suffix}`;
    const optDef2Id = `test-m4-opt-def2-${suffix}`;
    const optDefNextId = `test-m4-opt-next-${suffix}`;
    const validPlayerId = `test-m4-player-ok-${suffix}`;

    const sha = (char: string) =>
      `${char.repeat(56)}${suffix
        .replace(/[^a-f0-9]/gi, '0')
        .padEnd(8, '0')
        .slice(0, 8)}`.toLowerCase();

    const basePlayerData = {
      federationId,
      optPlayerId: 1234,
      name: 'M4 Check Player',
      nationality: 'Brazil',
      nationalityCode: 45,
      age: 24,
      heightCm: 182,
      weightKg: 76,
      preferredFoot: 'R',
      favouredSide: 'S',
      injuryTolerance: 'B',
      registeredPosition: 'CF',
      playablePositions: ['CF', 'SS'],
      basePlayablePositions: ['CF', 'SS'],
      overall: 82,
      baseOverall: 82,
      attributes99: {},
      baseAttributes99: {},
      attributes8: {},
      baseAttributes8: {},
      specialSkills: [],
      baseSpecialSkills: [],
      growthType: 55,
      retiringAtSeasonEnd: false,
      isRetired: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      // 1. projectionVersion < 1 rejeitado
      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: optBadVerId,
            sha256: sha('1'),
            name: 'Bad Proj Version',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            projectionVersion: 0,
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(
        /option_file_snapshots_projection_version_positive_check/,
      );

      // 2. Índice único parcial garante no máximo 1 template padrão simultâneo
      const existingDefault = await prisma.optionFileSnapshot.findFirst({
        where: { isDefaultTemplate: true },
        select: { id: true },
      });

      if (!existingDefault) {
        await prisma.optionFileSnapshot.create({
          data: {
            id: optDef1Id,
            sha256: sha('2'),
            name: 'Default 1',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            projectionVersion: 2,
            isOfficialTemplate: true,
            isDefaultTemplate: true,
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        });
      }

      const singleDefaultIndex = await prisma.$queryRaw<
        Array<{ indexname: string; indexdef: string }>
      >`
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'option_file_snapshots'
          AND indexname = 'option_file_snapshots_single_default_key'
      `;
      expect(singleDefaultIndex).toHaveLength(1);

      await expect(
        prisma.optionFileSnapshot.create({
          data: {
            id: optDef2Id,
            sha256: sha('3'),
            name: 'Default 2 Conflict',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            projectionVersion: 2,
            isOfficialTemplate: true,
            isDefaultTemplate: true,
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 2b. Troca real de template padrão A -> novo B (inserido com isDefaultTemplate=false e promovido atomicamente — Crítico #1)
      await prisma.$transaction(async (tx) => {
        await tx.optionFileSnapshot.create({
          data: {
            id: optDefNextId,
            sha256: sha('4'),
            name: 'Default Next',
            fileName: 'KONAMI-WIN32PES6OPT',
            platform: 'pc_raw',
            projectionVersion: 2,
            isOfficialTemplate: true,
            isDefaultTemplate: false,
            clubsCount: 0,
            playersCount: 0,
            clubsJson: [],
            playersJson: [],
            squadsJson: [],
            warningsJson: [],
            createdAt: now,
            updatedAt: now,
          },
        });
        await tx.optionFileSnapshot.updateMany({
          where: { isDefaultTemplate: true, NOT: { id: optDefNextId } },
          data: { isDefaultTemplate: false, updatedAt: now },
        });
        await tx.optionFileSnapshot.update({
          where: { id: optDefNextId },
          data: { isDefaultTemplate: true, updatedAt: now },
        });
      });

      const currentDefaults = await prisma.optionFileSnapshot.findMany({
        where: { isDefaultTemplate: true },
        select: { id: true },
      });
      expect(currentDefaults.map((d) => d.id)).toEqual([optDefNextId]);

      // Restaura default anterior caso já existisse antes do teste
      if (existingDefault) {
        await prisma.$transaction(async (tx) => {
          await tx.optionFileSnapshot.updateMany({
            where: { isDefaultTemplate: true, NOT: { id: existingDefault.id } },
            data: { isDefaultTemplate: false, updatedAt: now },
          });
          await tx.optionFileSnapshot.update({
            where: { id: existingDefault.id },
            data: { isDefaultTemplate: true, updatedAt: now },
          });
        });
      }

      // 2c. Tabela option_file_snapshot_accesses: unique (snapshotId, userId) e ON DELETE CASCADE (Crítico #2)
      await prisma.optionFileSnapshotAccess.create({
        data: {
          id: `test-m4-acc-1-${suffix}`,
          snapshotId: optDefNextId,
          userId: ownerId,
          grantedAt: now,
        },
      });
      await expect(
        prisma.optionFileSnapshotAccess.create({
          data: {
            id: `test-m4-acc-dup-${suffix}`,
            snapshotId: optDefNextId,
            userId: ownerId,
            grantedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      await prisma.optionFileSnapshot.delete({ where: { id: optDefNextId } });
      const remainingAccesses = await prisma.optionFileSnapshotAccess.count({
        where: { snapshotId: optDefNextId },
      });
      expect(remainingAccesses).toBe(0);

      // 3. CHECKs de players em ambos os extremos de cada faixa (A03-06)
      for (const invalidOptId of [0, 5000, 32767, 32952]) {
        await expect(
          prisma.player.create({
            data: {
              ...basePlayerData,
              id: `bad-optid-${invalidOptId}-${suffix}`,
              optPlayerId: invalidOptId,
            },
          }),
        ).rejects.toThrow(/players_opt_player_id_range_check/);
      }

      for (const invalidHeight of [147, 212]) {
        await expect(
          prisma.player.create({
            data: {
              ...basePlayerData,
              id: `bad-height-${invalidHeight}-${suffix}`,
              optPlayerId: 1235,
              heightCm: invalidHeight,
            },
          }),
        ).rejects.toThrow(/players_height_cm_range_check/);
      }

      for (const invalidWeight of [0, 128]) {
        await expect(
          prisma.player.create({
            data: {
              ...basePlayerData,
              id: `bad-weight-${invalidWeight}-${suffix}`,
              optPlayerId: 1236,
              weightKg: invalidWeight,
            },
          }),
        ).rejects.toThrow(/players_weight_kg_range_check/);
      }

      for (const invalidNat of [-1, 106]) {
        await expect(
          prisma.player.create({
            data: {
              ...basePlayerData,
              id: `bad-nat-${invalidNat}-${suffix}`,
              optPlayerId: 1237,
              nationalityCode: invalidNat,
            },
          }),
        ).rejects.toThrow(/players_nationality_code_range_check/);
      }

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-foot-${suffix}`,
            optPlayerId: 1238,
            preferredFoot: 'X',
          },
        }),
      ).rejects.toThrow(/players_preferred_foot_check/);

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-side-${suffix}`,
            optPlayerId: 1239,
            favouredSide: 'Z',
          },
        }),
      ).rejects.toThrow(/players_favoured_side_check/);

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-inj-${suffix}`,
            optPlayerId: 1240,
            injuryTolerance: 'D',
          },
        }),
      ).rejects.toThrow(/players_injury_tolerance_check/);

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-pos-${suffix}`,
            optPlayerId: 1241,
            registeredPosition: 'SWB',
          },
        }),
      ).rejects.toThrow(/players_registered_position_check/);

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-gk-mix-${suffix}`,
            optPlayerId: 1242,
            registeredPosition: 'GK',
            playablePositions: ['GK', 'CF'],
            basePlayablePositions: ['GK'],
          },
        }),
      ).rejects.toThrow(/players_playable_positions_gk_outfield_check/);

      await expect(
        prisma.player.create({
          data: {
            ...basePlayerData,
            id: `bad-base-gk-mix-${suffix}`,
            optPlayerId: 1243,
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            basePlayablePositions: ['CF', 'GK'],
          },
        }),
      ).rejects.toThrow(/players_base_playable_positions_gk_outfield_check/);

      // Jogador válido nas bordas exatas com retiringAtSeasonEnd e basePlayablePositions passa
      const created = await prisma.player.create({
        data: {
          ...basePlayerData,
          id: validPlayerId,
          optPlayerId: 32951,
          heightCm: 211,
          weightKg: 127,
          nationalityCode: 105,
          retiringAtSeasonEnd: true,
        },
      });
      expect(created.basePlayablePositions).toEqual(['CF', 'SS']);
      expect(created.retiringAtSeasonEnd).toBe(true);
    } finally {
      await prisma.player.deleteMany({ where: { id: validPlayerId } });
      await prisma.optionFileSnapshot.deleteMany({
        where: {
          id: { in: [optBadVerId, optDef1Id, optDef2Id, optDefNextId] },
        },
      });
    }
  });

  it('M5 (PLT-TIM-01, FED-CAD-01, CMP-DIV-01, CMP-FMT-01, CMP-ZON-01, CMP-QLF-01..03, FIN-MOE-01, FIN-ROL-01): reforça CHECKs de federations, seasons, competitions, stages, qualification_rules, balance_cap_adjustment e deploy_idempotency_records', async () => {
    const cupSeriesId = `m5-series-cup-${suffix}`;
    const league2SeriesId = `m5-series-l2-${suffix}`;
    const cupCompId = `m5-comp-cup-${suffix}`;
    const league2CompId = `m5-comp-l2-${suffix}`;
    const stageId = `m5-stage-${suffix}`;
    const ruleId = `m5-rule-${suffix}`;
    const idempKey = `m5-deploy-key-${suffix}`;
    const hash64 = 'a'.repeat(64);
    const ledgerCapClubId = `m5-club-cap-${suffix}`;
    const ledgerCapEntryId = `m5-ldg-cap-${suffix}`;

    try {
      // 1. federations CHECKs (status sem 'pending', currencyPreset, currencySymbol, timezone)
      await expect(
        prisma.federation.create({
          data: {
            id: `m5-fed-bad-status-${suffix}`,
            ownerId,
            name: 'Fed Status Inválido',
            slug: `m5-fed-bad-status-${suffix}`,
            visibility: 'public',
            isPublic: true,
            status: 'pending',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federations_status_check/);

      await expect(
        prisma.federation.create({
          data: {
            id: `m5-fed-bad-currency-${suffix}`,
            ownerId,
            name: 'Fed Moeda Inválida',
            slug: `m5-fed-bad-currency-${suffix}`,
            visibility: 'public',
            isPublic: true,
            status: 'open',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            currencyPreset: 'BTC',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federations_currency_preset_check/);

      await expect(
        prisma.federation.create({
          data: {
            id: `m5-fed-bad-symbol-${suffix}`,
            ownerId,
            name: 'Fed Símbolo Vazio',
            slug: `m5-fed-bad-symbol-${suffix}`,
            visibility: 'public',
            isPublic: true,
            status: 'open',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            currencySymbol: '   ',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federations_currency_symbol_length_check/);

      await expect(
        prisma.federation.create({
          data: {
            id: `m5-fed-bad-tz-${suffix}`,
            ownerId,
            name: 'Fed Timezone Inválido',
            slug: `m5-fed-bad-tz-${suffix}`,
            visibility: 'public',
            isPublic: true,
            status: 'open',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            timezone: 'Invalid Timezone!',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federations_timezone_format_check/);

      // 2. seasons CHECKs (launchMode sem 'draft_only', number >= 1, configs = object)
      await expect(
        prisma.season.create({
          data: {
            id: `m5-season-bad-launch-${suffix}`,
            federationId,
            number: 90,
            name: 'Temporada Draft Only',
            status: 'draft',
            launchMode: 'draft_only',
            rulesVersion: 1,
            setupConfig: {},
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/seasons_launch_mode_check/);

      await expect(
        prisma.season.create({
          data: {
            id: `m5-season-bad-json-${suffix}`,
            federationId,
            number: 91,
            name: 'Temporada JSON Array',
            status: 'draft',
            launchMode: 'open_registrations',
            rulesVersion: 1,
            setupConfig: [],
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/seasons_configs_object_check/);

      // 3. competition_series & competitions CHECKs + índice único parcial (seasonId, divisionLevel)
      await expect(
        prisma.competitionSeries.create({
          data: {
            id: `m5-series-bad-color-${suffix}`,
            federationId,
            kind: 'league',
            name: 'Série Cor Inválida',
            acronym: 'SCI',
            color: '#fff',
            divisionLevel: 2,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competition_series_color_hex_check/);

      await prisma.competitionSeries.createMany({
        data: [
          {
            id: league2SeriesId,
            federationId,
            kind: 'league',
            name: 'Série B',
            acronym: 'SRB',
            color: '#00e3fd',
            divisionLevel: 2,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: cupSeriesId,
            federationId,
            kind: 'cup',
            category: 'main',
            name: 'Copa Nacional',
            acronym: 'CPN',
            color: '#f59e0b',
            divisionLevel: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      // Liga com divisionLevel duplicado (1) na mesma temporada falha no índice único parcial
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-comp-dup-div-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: league2SeriesId,
            kind: 'league',
            name: 'Série A Duplicada',
            acronym: 'SAD',
            color: '#00e3fd',
            divisionLevel: 1,
            clubsCount: 16,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Liga com clubsCount > 32 falha (A05-13)
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-comp-over-32-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: league2SeriesId,
            kind: 'league',
            name: 'Liga Gigante',
            acronym: 'LGG',
            color: '#00e3fd',
            divisionLevel: 2,
            clubsCount: 33,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competitions_clubs_count_check/);

      // Liga com promotionSlots + relegationSlots >= clubsCount falha (CMP-ZON-01)
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-comp-bad-zones-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: league2SeriesId,
            kind: 'league',
            name: 'Liga Zonas Sobrepostas',
            acronym: 'LZS',
            color: '#00e3fd',
            divisionLevel: 2,
            clubsCount: 4,
            format: 'points',
            promotionSlots: 2,
            relegationSlots: 2,
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competitions_zones_check/);

      // 1ª divisão não pode ter promotionSlots > 0 (CMP-ZON-01)
      await expect(
        prisma.competition.update({
          where: { id: comp1Id },
          data: { promotionSlots: 1 },
        }),
      ).rejects.toThrow(/competitions_zones_check/);

      // Cor não-hex em competitions falha (CMP-DIV-01)
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-comp-bad-color-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: league2SeriesId,
            kind: 'league',
            name: 'Liga Cor Inválida',
            acronym: 'LCI',
            color: '#fff',
            divisionLevel: 2,
            clubsCount: 8,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competitions_color_hex_check/);

      // divisionLevel = 6 em liga falha (CMP-DIV-01)
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-comp-bad-div-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: league2SeriesId,
            kind: 'league',
            name: 'Liga Divisão 6',
            acronym: 'LD6',
            color: '#00e3fd',
            divisionLevel: 6,
            clubsCount: 8,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competitions_kind_format_category_level_check/);

      // Copa com promotionSlots > 0 falha (CMP-ZON-01)
      await expect(
        prisma.competition.create({
          data: {
            id: `m5-cup-bad-zones-${suffix}`,
            federationId,
            seasonId: season1Id,
            seriesId: cupSeriesId,
            kind: 'cup',
            category: 'main',
            name: 'Copa Com Acesso',
            acronym: 'CCA',
            color: '#f59e0b',
            divisionLevel: null,
            clubsCount: 8,
            format: 'knockout',
            promotionSlots: 1,
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competitions_zones_check/);

      // Cria Liga 2 válida e Copa válida com status 'skipped' e 140 clubes
      await prisma.competition.create({
        data: {
          id: league2CompId,
          federationId,
          seasonId: season1Id,
          seriesId: league2SeriesId,
          kind: 'league',
          name: 'Série B',
          acronym: 'SRB',
          color: '#00e3fd',
          divisionLevel: 2,
          clubsCount: 16,
          format: 'points',
          promotionSlots: 2,
          relegationSlots: 0,
          scheduleConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.competition.create({
        data: {
          id: cupCompId,
          federationId,
          seasonId: season1Id,
          seriesId: cupSeriesId,
          kind: 'cup',
          category: 'main',
          name: 'Copa Nacional',
          acronym: 'CPN',
          color: '#f59e0b',
          divisionLevel: null,
          clubsCount: 140,
          format: 'knockout',
          status: 'skipped',
          scheduleConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      });

      // 4. competition_stages CHECKs
      await expect(
        prisma.competitionStage.create({
          data: {
            id: `m5-stage-bad-type-${suffix}`,
            federationId,
            competitionId: cupCompId,
            order: 1,
            name: 'Fase Inválida',
            type: 'PLAYOFF',
            config: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/competition_stages_type_check/);

      await prisma.competitionStage.create({
        data: {
          id: stageId,
          federationId,
          competitionId: cupCompId,
          order: 1,
          name: 'Mata-Mata',
          type: 'KNOCKOUT',
          status: 'skipped',
          config: {},
          createdAt: now,
          updatedAt: now,
        },
      });

      // 5. competition_qualification_rules CHECKs + ON DELETE RESTRICT (A06-02, A06-06, A06-11)
      await expect(
        prisma.competitionQualificationRule.create({
          data: {
            id: `m5-rule-self-${suffix}`,
            federationId,
            targetCompetitionId: cupCompId,
            sourceCompetitionId: cupCompId,
            sourceType: 'cup_champion',
            positionFrom: 1,
            slotsCount: 1,
            entryStage: 'initial',
            targetStageOrder: 1,
            priority: 0,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/competition_qualification_rules_no_self_source_check/);

      await expect(
        prisma.competitionQualificationRule.create({
          data: {
            id: `m5-rule-null-src-${suffix}`,
            federationId,
            targetCompetitionId: cupCompId,
            sourceCompetitionId: null,
            sourceType: 'league_positions',
            positionFrom: 1,
            slotsCount: 4,
            entryStage: 'initial',
            targetStageOrder: 1,
            priority: 0,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(
        /competition_qualification_rules_source_consistency_check/,
      );

      await expect(
        prisma.competitionQualificationRule.create({
          data: {
            id: `m5-rule-cup-3-${suffix}`,
            federationId,
            targetCompetitionId: cupCompId,
            sourceCompetitionId: league2CompId,
            sourceType: 'cup_champion',
            positionFrom: 1,
            slotsCount: 3,
            entryStage: 'initial',
            targetStageOrder: 1,
            priority: 0,
            createdAt: now,
          },
        }),
      ).rejects.toThrow(
        /competition_qualification_rules_position_and_slots_check/,
      );

      await prisma.competitionQualificationRule.create({
        data: {
          id: ruleId,
          federationId,
          targetCompetitionId: cupCompId,
          sourceCompetitionId: league2CompId,
          sourceSeriesId: league2SeriesId,
          sourceType: 'league_positions',
          positionFrom: 1,
          slotsCount: 4,
          entryStage: 'initial',
          targetStageOrder: 1,
          priority: 1,
          createdAt: now,
        },
      });

      // ON DELETE RESTRICT: não pode deletar league2CompId enquanto existir regra apontando para ela
      await expect(
        prisma.competition.delete({ where: { id: league2CompId } }),
      ).rejects.toThrow();

      // 6. deploy_idempotency_records PK composta (ownerUserId, idempotencyKey) + CHECKs (A11-06)
      await expect(
        prisma.deployIdempotencyRecord.create({
          data: {
            idempotencyKey: 'abc',
            ownerUserId: ownerId,
            federationId,
            requestPayloadHash: hash64,
            responseJson: {},
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/deploy_idempotency_records_key_length_check/);

      await expect(
        prisma.deployIdempotencyRecord.create({
          data: {
            idempotencyKey: `bad-hash-${suffix}`,
            ownerUserId: ownerId,
            federationId,
            requestPayloadHash: 'Z'.repeat(64),
            responseJson: {},
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/deploy_idempotency_records_hash_length_check/);

      await expect(
        prisma.deployIdempotencyRecord.create({
          data: {
            idempotencyKey: `bad-resp-${suffix}`,
            ownerUserId: ownerId,
            federationId,
            requestPayloadHash: hash64,
            responseJson: [],
            createdAt: now,
          },
        }),
      ).rejects.toThrow(/deploy_idempotency_records_response_object_check/);

      await prisma.deployIdempotencyRecord.create({
        data: {
          idempotencyKey: idempKey,
          ownerUserId: ownerId,
          federationId,
          requestPayloadHash: hash64,
          responseJson: { federationId },
          createdAt: now,
        },
      });

      // Outro usuário pode reutilizar a mesma idempotencyKey sem colisão cross-user
      await prisma.deployIdempotencyRecord.create({
        data: {
          idempotencyKey: idempKey,
          ownerUserId: memberUserId,
          federationId,
          requestPayloadHash: hash64,
          responseJson: { federationId },
          createdAt: now,
        },
      });

      // Mesmo usuário repetindo a mesma chave falha por PK composta
      await expect(
        prisma.deployIdempotencyRecord.create({
          data: {
            idempotencyKey: idempKey,
            ownerUserId: ownerId,
            federationId,
            requestPayloadHash: hash64,
            responseJson: { federationId },
            createdAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 7. financial_ledger_entries aceita categoria 'balance_cap_adjustment' (FIN-ROL-01, A08-10)
      // Executado dentro de transação com rollback intencional para respeitar triggers append-only (FIN-LED-01)
      class ExpectedRollbackError extends Error {
        constructor() {
          super('EXPECTED_ROLLBACK');
        }
      }

      let acceptedCategory: string | null = null;
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.club.create({
            data: {
              id: ledgerCapClubId,
              federationId,
              optClubIndex: 138,
              name: 'Club Balance Cap',
              abbreviation: 'CBC',
              createdAt: now,
              updatedAt: now,
            },
          });

          const capEntry = await tx.financialLedgerEntry.create({
            data: {
              id: ledgerCapEntryId,
              federationId,
              clubId: ledgerCapClubId,
              seasonId: season1Id,
              sequence: 1,
              direction: 'debit',
              amount: 5_000_000n,
              signedAmount: -5_000_000n,
              escrowDelta: 0n,
              category: 'balance_cap_adjustment',
              description: 'Corte de teto de saldo na virada de temporada',
              causeRef: `season-rollover:${season1Id}`,
              counterpartyLabel: 'Teto de Caixa da Federação',
              actorUserId: ownerId,
              actorRole: 'system',
              idempotencyKey: `m5-cap-idemp-${suffix}`,
              requestPayloadHash: hash64,
              metadata: {},
              createdAt: now,
            },
          });
          acceptedCategory = capEntry.category;

          await tx.$executeRawUnsafe('SAVEPOINT sp_bad_cat');
          await expect(
            tx.financialLedgerEntry.create({
              data: {
                id: `${ledgerCapEntryId}-bad`,
                federationId,
                clubId: ledgerCapClubId,
                seasonId: season1Id,
                sequence: 2,
                direction: 'debit',
                amount: 1_000n,
                signedAmount: -1_000n,
                escrowDelta: 0n,
                category: 'unknown_category',
                description: 'Categoria inválida',
                causeRef: 'invalid',
                counterpartyLabel: 'Invalid',
                actorUserId: ownerId,
                actorRole: 'system',
                idempotencyKey: `m5-cap-bad-${suffix}`,
                requestPayloadHash: hash64,
                metadata: {},
                createdAt: now,
              },
            }),
          ).rejects.toThrow(/financial_ledger_entries_category_check/);
          await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT sp_bad_cat');

          throw new ExpectedRollbackError();
        }),
      ).rejects.toThrow('EXPECTED_ROLLBACK');

      expect(acceptedCategory).toBe('balance_cap_adjustment');
    } finally {
      await prisma.deployIdempotencyRecord.deleteMany({
        where: { idempotencyKey: idempKey },
      });
      await prisma.competitionQualificationRule.deleteMany({
        where: { id: ruleId },
      });
      await prisma.competitionStage.deleteMany({ where: { id: stageId } });
      await prisma.competition.deleteMany({
        where: { id: { in: [cupCompId, league2CompId] } },
      });
      await prisma.competitionSeries.deleteMany({
        where: { id: { in: [cupSeriesId, league2SeriesId] } },
      });
    }
  });

  it('M6 (PLT-TEN-01, IDN-DEL-01, FED-MEM-05/06/09/11, FED-INV-01/03/05/06): reforça CHECKs e índices de federation_members/invites/redemptions, club_draw multi-rodada e FKs multi-tenant de potDivisionId', async () => {
    const otherFedId = `m6-other-fed-${suffix}`;
    const otherSeasonId = `m6-other-season-${suffix}`;
    const otherSeriesId = `m6-other-series-${suffix}`;
    const otherCompId = `m6-other-comp-${suffix}`;
    const tempSeriesId = `m6-temp-series-${suffix}`;
    const tempCompId = `m6-temp-comp-${suffix}`;
    const extraUser1Id = `m6-user-1-${suffix}`;
    const extraUser2Id = `m6-user-2-${suffix}`;
    const extraUser3Id = `m6-user-3-${suffix}`;
    const executorUserId = `m6-exec-user-${suffix}`;
    const otherMemberId = `m6-other-mem-${suffix}`;
    const wlMember1Id = `m6-wl-1-${suffix}`;
    const wlMember2Id = `m6-wl-2-${suffix}`;
    const specMemberId = `m6-spec-1-${suffix}`;
    const drawRound1Id = `m6-draw-r1-${suffix}`;
    const drawRound2Id = `m6-draw-r2-${suffix}`;
    const otherDrawId = `m6-other-draw-${suffix}`;
    const checkinValidId = `m6-chk-valid-${suffix}`;
    const inviteOkId = `m6-inv-ok-${suffix}`;

    const samplePair = {
      order: 1,
      memberId,
      memberName: 'Member',
      memberUsername: `member_${suffix}`,
      clubId: club1Id,
      clubName: 'Club One',
      clubAbbreviation: 'CL1',
      divisionId: comp1Id,
      divisionName: 'Série A',
      divisionLevel: 1,
      potLabel: 'Pote 1 • Série A',
    };

    try {
      await prisma.user.createMany({
        data: [extraUser1Id, extraUser2Id, extraUser3Id, executorUserId].map(
          (id, idx) => ({
            id,
            name: `M6 User ${idx + 1}`,
            email: `${id}@constraints.test`,
            username: `m6_u_${idx}_${suffix}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          }),
        ),
      });

      await prisma.federation.create({
        data: {
          id: otherFedId,
          ownerId,
          name: `Other Fed M6 ${suffix}`,
          slug: `other-fed-m6-${suffix}`,
          visibility: 'private',
          isPublic: false,
          status: 'closed',
          clubAssignmentMode: 'club_draw',
          clubAssignmentPolicy: {
            mode: 'club_draw',
            drawMode: 'division_pots',
            allowPreferenceList: false,
            hidePreDrawnRoster: false,
            respectDivisionsOnDraw: true,
            allowWaitlistWhenFull: true,
            allowSpectatorOrAdminWithoutClub: true,
          },
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.season.create({
        data: {
          id: otherSeasonId,
          federationId: otherFedId,
          number: 1,
          name: 'Temporada Outra Fed',
          status: 'draft',
          launchMode: 'open_registrations',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.competitionSeries.createMany({
        data: [
          {
            id: otherSeriesId,
            federationId: otherFedId,
            kind: 'league',
            name: 'Liga Outra',
            acronym: 'LGO',
            color: '#9cff93',
            divisionLevel: 1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: tempSeriesId,
            federationId,
            kind: 'league',
            name: 'Série Temporária',
            acronym: 'TMP',
            color: '#00e3fd',
            divisionLevel: 3,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      await prisma.competition.createMany({
        data: [
          {
            id: otherCompId,
            federationId: otherFedId,
            seasonId: otherSeasonId,
            seriesId: otherSeriesId,
            kind: 'league',
            name: 'Liga Outra',
            acronym: 'LGO',
            color: '#9cff93',
            divisionLevel: 1,
            clubsCount: 4,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
          {
            id: tempCompId,
            federationId,
            seasonId: season2Id,
            seriesId: tempSeriesId,
            kind: 'league',
            name: 'Série Temporária',
            acronym: 'TMP',
            color: '#00e3fd',
            divisionLevel: 3,
            clubsCount: 4,
            format: 'points',
            scheduleConfig: {},
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      // 1. federation_members CHECKs, version, spectator e índice parcial de waitlist (A12-04, A12-07, A12-12)
      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-role-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'MEMBER',
            status: 'unassigned',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_role_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-status-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'pending_request',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_status_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-bound-${suffix}`,
            federationId,
            userId: extraUser1Id,
            clubId: null,
            role: 'member',
            status: 'bound',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_bound_club_consistency_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-origin-${suffix}`,
            federationId,
            userId: extraUser1Id,
            clubId: null,
            role: 'member',
            status: 'unassigned',
            bindingOrigin: 'self_pick',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_bound_club_consistency_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-origin-enum-${suffix}`,
            federationId,
            userId: extraUser1Id,
            clubId: club2Id,
            role: 'member',
            status: 'bound',
            bindingOrigin: 'invalido',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_binding_origin_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-staff-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'staff',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_staff_role_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-spec-role-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'admin',
            status: 'spectator',
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_spectator_role_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-wl-null-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'waitlist',
            waitlistPosition: null,
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_waitlist_consistency_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-wl-zero-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'waitlist',
            waitlistPosition: 0,
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_waitlist_consistency_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-wl-extra-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'unassigned',
            waitlistPosition: 1,
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_waitlist_consistency_check/);

      await expect(
        prisma.federationMember.create({
          data: {
            id: `m6-bad-ver-${suffix}`,
            federationId,
            userId: extraUser1Id,
            role: 'member',
            status: 'unassigned',
            version: 0,
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_members_version_positive_check/);

      // Status 'spectator' válido para 'member' com version default = 1
      const spectator = await prisma.federationMember.create({
        data: {
          id: specMemberId,
          federationId,
          userId: extraUser3Id,
          role: 'member',
          status: 'spectator',
          joinedAt: now,
          updatedAt: now,
        },
      });
      expect(spectator.status).toBe('spectator');
      expect(spectator.version).toBe(1);

      // Índice único parcial waitlist (federationId, waitlistPosition)
      await prisma.federationMember.create({
        data: {
          id: wlMember1Id,
          federationId,
          userId: extraUser1Id,
          role: 'member',
          status: 'waitlist',
          waitlistPosition: 1,
          joinedAt: now,
          updatedAt: now,
        },
      });
      await expect(
        prisma.federationMember.create({
          data: {
            id: wlMember2Id,
            federationId,
            userId: extraUser2Id,
            role: 'member',
            status: 'waitlist',
            waitlistPosition: 1,
            joinedAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Outra federação pode usar waitlistPosition = 1 sem colisão cross-tenant
      await prisma.federationMember.create({
        data: {
          id: otherMemberId,
          federationId: otherFedId,
          userId: extraUser2Id,
          role: 'member',
          status: 'waitlist',
          waitlistPosition: 1,
          joinedAt: now,
          updatedAt: now,
        },
      });

      // 2. federation_invites & federation_invite_redemptions CHECKs (A12-12)
      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-kind-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'vip',
            code: `LGCY-M601-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite Inválido',
            targetRole: 'member',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_kind_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-owner-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'staff',
            code: `LGCY-M602-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite Owner',
            targetRole: 'owner',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(
        /federation_invites_(target_role|kind_role_consistency)_check/,
      );

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-staff-member-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'staff',
            code: `LGCY-M602B-${suffix.slice(0, 3).toUpperCase()}`,
            label: 'Convite Staff Member',
            targetRole: 'member',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_kind_role_consistency_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-gen-admin-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: `LGCY-M603-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite Geral Admin',
            targetRole: 'admin',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_kind_role_consistency_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-gen-club-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: `LGCY-M604-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite Geral Clube',
            targetRole: 'member',
            targetClubId: club1Id,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_non_club_locked_no_club_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-501-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: `LGCY-M605-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite 501',
            targetRole: 'member',
            maxUses: 501,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_max_uses_cap_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-ver0-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: `LGCY-M606-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'Convite Ver 0',
            targetRole: 'member',
            version: 0,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_version_positive_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-lbl-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: `LGCY-M607-${suffix.slice(0, 4).toUpperCase()}`,
            label: 'ab',
            targetRole: 'member',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_label_length_check/);

      await expect(
        prisma.federationInvite.create({
          data: {
            id: `m6-inv-code-${suffix}`,
            federationId,
            createdByUserId: ownerId,
            kind: 'general',
            code: 'ABCDE',
            label: 'Código Curto',
            targetRole: 'member',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invites_code_length_check/);

      await prisma.federationInvite.create({
        data: {
          id: inviteOkId,
          federationId,
          createdByUserId: ownerId,
          kind: 'general',
          code: `LGCY-M6OK-${suffix.slice(0, 4).toUpperCase()}`,
          label: 'Convite Válido M6',
          targetRole: 'member',
          maxUses: 500,
          createdAt: now,
          updatedAt: now,
        },
      });

      await expect(
        prisma.federationInviteRedemption.create({
          data: {
            id: `m6-red-badrole-${suffix}`,
            federationId,
            inviteId: inviteOkId,
            userId: extraUser1Id,
            memberId: wlMember1Id,
            assignedRole: 'superadmin',
            redeemedAt: now,
          },
        }),
      ).rejects.toThrow(/federation_invite_redemptions_assigned_role_check/);

      // 3. club_draw_sessions multi-rodada, lifecycle endurecido, serverNonce, drawMode e FK multi-tenant (A13-02/03/04/11)
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-r0-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 0,
            seed: 'SEED-R0',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_round_number_positive_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-mode-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            drawMode: 'weighted_custom',
            seed: 'SEED-MODE',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_draw_mode_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-mode-contradict-1-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            drawMode: 'random_all',
            respectDivisions: true,
            seed: 'SEED-CONTRADICT',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_draw_mode_respect_divisions_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-mode-contradict-2-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            drawMode: 'top_down_divisions',
            respectDivisions: false,
            seed: 'SEED-CONTRADICT-2',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_draw_mode_respect_divisions_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-seed-65-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'a'.repeat(65),
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_seed_length_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-nonce-short-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'a'.repeat(64),
            serverNonce: 'short-nonce',
            fingerprint: 'AAAA-BBBB-CCCC',
            status: 'locked',
            pairsJson: [samplePair],
            executedByUserId: executorUserId,
            executedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_server_nonce_length_check/);

      // A13-11: locked com pairsJson vazio ou executedByUserId = null falha no lifecycle CHECK
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-empty-pairs-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'a'.repeat(64),
            fingerprint: 'AAAA-BBBB-CCCC',
            status: 'locked',
            pairsJson: [],
            executedByUserId: executorUserId,
            executedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-no-exec-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'a'.repeat(64),
            fingerprint: 'AAAA-BBBB-CCCC',
            status: 'locked',
            pairsJson: [samplePair],
            executedByUserId: null,
            executedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      // A13-11: lobby com serverNonce, unassignedClubIdsJson ou pairsJson objeto falha no lifecycle CHECK
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-lobby-nonce-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'SEED-LOBBY',
            serverNonce: '0123456789abcdef0123456789abcdef',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-short-fp-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'a'.repeat(64),
            fingerprint: 'SHORT-FP-11',
            status: 'locked',
            pairsJson: [samplePair],
            executedByUserId: executorUserId,
            executedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-lobby-unassigned-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'SEED-LOBBY-UN',
            status: 'lobby',
            unassignedClubIdsJson: [club2Id],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-lobby-obj-pairs-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'SEED-LOBBY-OBJ',
            status: 'lobby',
            pairsJson: {},
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_lifecycle_check/);

      // FK multi-tenant em club_draw_sessions: seasonId da Federação A com federationId da Federação B falha
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-xtenant-season-${suffix}`,
            federationId: otherFedId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'SEED-XTENANT',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_sessions_federationId_seasonId_fkey/);

      // Rodada 1 travada válida (seed SHA-256 64 chars + serverNonce + pairsJson + unassigned*)
      await prisma.clubDrawSession.create({
        data: {
          id: drawRound1Id,
          federationId,
          seasonId: season2Id,
          roundNumber: 1,
          drawMode: 'division_pots',
          seed: 'a'.repeat(64),
          serverNonce: '0123456789abcdef0123456789abcdef',
          fingerprint: 'AAAA-BBBB-CCCC',
          respectDivisions: true,
          status: 'locked',
          pairsJson: [samplePair],
          unassignedClubIdsJson: [club2Id],
          unassignedMemberIdsJson: [wlMember1Id],
          executedByUserId: executorUserId,
          executedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });

      // IDN-DEL-01: ON DELETE RESTRICT impede deletar usuário executor de sessão travada
      await expect(
        prisma.user.delete({ where: { id: executorUserId } }),
      ).rejects.toThrow();

      // @@unique([seasonId, roundNumber]) bloqueia duplicar roundNumber = 1 na mesma temporada
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-dup-round-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 1,
            seed: 'SEED-DUP-R1',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Rodada 2 em lobby na mesma temporada é permitida (multi-rodada A13-04)
      await prisma.clubDrawSession.create({
        data: {
          id: drawRound2Id,
          federationId,
          seasonId: season2Id,
          roundNumber: 2,
          drawMode: 'division_pots',
          seed: 'RODADA-02',
          status: 'lobby',
          createdAt: now,
          updatedAt: now,
        },
      });

      // Índice único parcial club_draw_sessions_one_lobby_per_season_idx bloqueia 2º lobby com roundNumber distinto
      await expect(
        prisma.clubDrawSession.create({
          data: {
            id: `m6-draw-second-lobby-${suffix}`,
            federationId,
            seasonId: season2Id,
            roundNumber: 3,
            drawMode: 'division_pots',
            seed: 'RODADA-03',
            status: 'lobby',
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      await prisma.clubDrawSession.create({
        data: {
          id: otherDrawId,
          federationId: otherFedId,
          seasonId: otherSeasonId,
          roundNumber: 1,
          drawMode: 'division_pots',
          seed: 'OTHER-R1',
          status: 'lobby',
          createdAt: now,
          updatedAt: now,
        },
      });

      // 4. club_draw_checkins.potDivisionId & FKs multi-tenant compostas (A13-03, A13-11)
      // Cross-tenant sessionId -> falha
      await expect(
        prisma.clubDrawCheckin.create({
          data: {
            id: `m6-chk-xt-sess-${suffix}`,
            federationId: otherFedId,
            sessionId: drawRound2Id,
            memberId: otherMemberId,
            checkedInAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_checkins_federationId_sessionId_fkey/);

      // Cross-tenant memberId -> falha
      await expect(
        prisma.clubDrawCheckin.create({
          data: {
            id: `m6-chk-xt-mem-${suffix}`,
            federationId,
            sessionId: drawRound2Id,
            memberId: otherMemberId,
            checkedInAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_checkins_federationId_memberId_fkey/);

      // Cross-tenant potDivisionId -> falha
      await expect(
        prisma.clubDrawCheckin.create({
          data: {
            id: `m6-chk-xt-pot-${suffix}`,
            federationId,
            sessionId: drawRound2Id,
            memberId: wlMember1Id,
            potDivisionId: otherCompId,
            checkedInAt: now,
          },
        }),
      ).rejects.toThrow(/club_draw_checkins_federationId_potDivisionId_fkey/);

      // Check-in válido com potDivisionId da mesma federação e ON DELETE SET NULL ("potDivisionId")
      const validCheckin = await prisma.clubDrawCheckin.create({
        data: {
          id: checkinValidId,
          federationId,
          sessionId: drawRound2Id,
          memberId: wlMember1Id,
          potDivisionId: tempCompId,
          checkedInAt: now,
        },
      });
      expect(validCheckin.potDivisionId).toBe(tempCompId);

      // Deletar a competição temporária limpa apenas potDivisionId mantendo federationId intacto
      await prisma.competition.delete({ where: { id: tempCompId } });
      const checkinAfterDelete = await prisma.clubDrawCheckin.findUnique({
        where: { id: checkinValidId },
      });
      expect(checkinAfterDelete).not.toBeNull();
      expect(checkinAfterDelete?.potDivisionId).toBeNull();
      expect(checkinAfterDelete?.federationId).toBe(federationId);
    } finally {
      await prisma.clubDrawCheckin.deleteMany({
        where: { id: checkinValidId },
      });
      await prisma.clubDrawSession.deleteMany({
        where: { id: { in: [drawRound1Id, drawRound2Id, otherDrawId] } },
      });
      await prisma.federationInvite.deleteMany({ where: { id: inviteOkId } });
      await prisma.federationMember.deleteMany({
        where: {
          id: { in: [wlMember1Id, wlMember2Id, specMemberId, otherMemberId] },
        },
      });
      await prisma.competition.deleteMany({
        where: { id: { in: [otherCompId, tempCompId] } },
      });
      await prisma.competitionSeries.deleteMany({
        where: { id: { in: [otherSeriesId, tempSeriesId] } },
      });
      await prisma.season.deleteMany({ where: { id: otherSeasonId } });
      await prisma.federation.deleteMany({ where: { id: otherFedId } });
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [extraUser1Id, extraUser2Id, extraUser3Id, executorUserId],
          },
        },
      });
    }
  });

  it('FIN-LED-02 / FIN-LED-04 / FIN-SAL-01 / PLT-TEN-01 (M7 — A15-03, A15-04, A15-12): idempotência financeira isolada por tenant, FK composta de estorno e rastreamento por (seasonId, divisionCompetitionId)', async () => {
    class ExpectedRollbackSentinel extends Error {
      constructor() {
        super('EXPECTED_ROLLBACK');
      }
    }

    const otherFedId = `m7-other-fed-${suffix}`;
    const otherSeasonId = `m7-other-season-${suffix}`;
    const otherClubId = `m7-other-club-${suffix}`;
    const otherSeriesId = `m7-other-series-${suffix}`;
    const otherCompId = `m7-other-comp-${suffix}`;
    const billing1Id = `m7-bill-1-${suffix}`;
    const billing2Id = `m7-bill-2-${suffix}`;
    const sharedIdemKey = `m7-shared-idem-${suffix}`;
    const sharedCmdKey = `m7-shared-cmd-${suffix}`;
    const fed1EntryId = `m7-fed1-e1-${suffix}`;
    const fed2EntryId = `m7-fed2-e1-${suffix}`;

    const runInSavepoint = async (
      tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
      spName: string,
      work: () => Promise<unknown>,
    ): Promise<Error | null> => {
      await tx.$executeRawUnsafe(`SAVEPOINT ${spName}`);
      try {
        await work();
        await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${spName}`);
        return null;
      } catch (err) {
        await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${spName}`);
        return err instanceof Error ? err : new Error(String(err));
      }
    };

    // Provisiona segunda federação isolada fora da tx de rollback para testar cross-tenant e repositório real
    await prisma.federation.create({
      data: {
        id: otherFedId,
        ownerId,
        name: `M7 Other Fed ${suffix}`,
        slug: `m7-other-fed-${suffix}`,
        visibility: 'private',
        isPublic: false,
        status: 'closed',
        clubAssignmentMode: 'self_pick',
        clubAssignmentPolicy: {
          mode: 'self_pick',
          allowPreferenceList: false,
          hidePreDrawnRoster: false,
          respectDivisionsOnDraw: true,
          allowWaitlistWhenFull: false,
          allowSpectatorOrAdminWithoutClub: true,
        },
        patchUsed: 'PES 6 Vanilla',
        currencySymbol: '€',
        currencyPreset: 'EUR',
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.season.create({
      data: {
        id: otherSeasonId,
        federationId: otherFedId,
        number: 1,
        name: 'T1 Outro Tenant',
        status: 'active',
        launchMode: 'active_season',
        rulesVersion: 1,
        setupConfig: {},
        financesConfig: {},
        operationsConfig: {},
        draftConfig: {},
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.club.create({
      data: {
        id: otherClubId,
        federationId: otherFedId,
        optClubIndex: 1,
        name: 'Outro Tenant FC',
        abbreviation: 'OTF',
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.competitionSeries.create({
      data: {
        id: otherSeriesId,
        federationId: otherFedId,
        kind: 'league',
        name: 'Série A Outro',
        acronym: 'SAO',
        color: '#9cff93',
        divisionLevel: 1,
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.competition.create({
      data: {
        id: otherCompId,
        federationId: otherFedId,
        seasonId: otherSeasonId,
        seriesId: otherSeriesId,
        kind: 'league',
        name: 'Série A Outro',
        acronym: 'SAO',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 8,
        format: 'points',
        scheduleConfig: {},
        createdAt: now,
        updatedAt: now,
      },
    });

    try {
      // 1. Testes em transação com rollback garantido para financial_ledger_entries (append-only) e finance_idempotency_records
      let rolledBack = false;
      try {
        await prisma.$transaction(async (tx) => {
          // 1a. Mesma idempotencyKey em duas federações distintas -> ACEITA (FIN-LED-04, PLT-TEN-01, A15-03)
          await tx.financialLedgerEntry.create({
            data: {
              id: fed1EntryId,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 1,
              direction: 'debit',
              amount: 1_000_000n,
              signedAmount: -1_000_000n,
              escrowDelta: 0n,
              category: 'fine',
              description: 'Multa Fed 1',
              causeRef: 'fine:fed1',
              counterpartyLabel: 'Federação 1',
              actorUserId: ownerId,
              actorRole: 'owner',
              idempotencyKey: sharedIdemKey,
              requestPayloadHash: 'a'.repeat(64),
              roundNumber: 1,
              metadata: {},
              createdAt: now,
            },
          });

          await tx.financialLedgerEntry.create({
            data: {
              id: fed2EntryId,
              federationId: otherFedId,
              clubId: otherClubId,
              seasonId: otherSeasonId,
              sequence: 1,
              direction: 'debit',
              amount: 2_000_000n,
              signedAmount: -2_000_000n,
              escrowDelta: 0n,
              category: 'fine',
              description: 'Multa Fed 2 com mesma chave',
              causeRef: 'fine:fed2',
              counterpartyLabel: 'Federação 2',
              actorUserId: ownerId,
              actorRole: 'owner',
              idempotencyKey: sharedIdemKey,
              requestPayloadHash: 'b'.repeat(64),
              roundNumber: 1,
              metadata: {},
              createdAt: now,
            },
          });

          // Mesma idempotencyKey dentro da MESMA federação -> P2002
          const sameTenantDupEntry = await runInSavepoint(
            tx,
            'sp_m7_dup_entry',
            () =>
              tx.financialLedgerEntry.create({
                data: {
                  id: `m7-fed1-dup-${suffix}`,
                  federationId,
                  clubId: club2Id,
                  seasonId: season1Id,
                  sequence: 1,
                  direction: 'credit',
                  amount: 500_000n,
                  signedAmount: 500_000n,
                  escrowDelta: 0n,
                  category: 'admin_adjustment',
                  description: 'Chave duplicada no mesmo tenant',
                  causeRef: 'adj:dup',
                  counterpartyLabel: 'Admin',
                  actorRole: 'owner',
                  idempotencyKey: sharedIdemKey,
                  requestPayloadHash: 'c'.repeat(64),
                  metadata: {},
                  createdAt: now,
                },
              }),
          );
          expect((sameTenantDupEntry as { code?: string })?.code).toBe('P2002');

          // 1b. finance_idempotency_records PK composta (federationId, idempotencyKey) -> aceita cross-tenant, rejeita duplicata no mesmo tenant
          await tx.financeIdempotencyRecord.create({
            data: {
              federationId,
              idempotencyKey: sharedCmdKey,
              operation: 'bill_payroll_round',
              requestPayloadHash: 'a'.repeat(64),
              responseJson: { billedClubsCount: 1 },
              createdAt: now,
            },
          });
          await tx.financeIdempotencyRecord.create({
            data: {
              federationId: otherFedId,
              idempotencyKey: sharedCmdKey,
              operation: 'bill_payroll_round',
              requestPayloadHash: 'b'.repeat(64),
              responseJson: { billedClubsCount: 2 },
              createdAt: now,
            },
          });
          const sameTenantDupCmd = await runInSavepoint(
            tx,
            'sp_m7_dup_cmd',
            () =>
              tx.financeIdempotencyRecord.create({
                data: {
                  federationId,
                  idempotencyKey: sharedCmdKey,
                  operation: 'bill_payroll_round',
                  requestPayloadHash: 'c'.repeat(64),
                  responseJson: {},
                  createdAt: now,
                },
              }),
          );
          expect((sameTenantDupCmd as { code?: string })?.code).toBe('P2002');

          // 1c. FK composta (federationId, clubId, reversedEntryId) (FIN-LED-02, PLT-TEN-01, A15-12)
          // Estorno no club2Id apontando para lançamento do club1Id -> REJEITADO pela FK composta
          const crossClubReversalErr = await runInSavepoint(
            tx,
            'sp_m7_xclub_rev',
            () =>
              tx.financialLedgerEntry.create({
                data: {
                  id: `m7-xclub-rev-${suffix}`,
                  federationId,
                  clubId: club2Id,
                  seasonId: season1Id,
                  sequence: 1,
                  direction: 'credit',
                  amount: 1_000_000n,
                  signedAmount: 1_000_000n,
                  escrowDelta: 0n,
                  category: 'reversal',
                  description: 'Estorno cross-club proibido',
                  causeRef: `reversal:${fed1EntryId}`,
                  counterpartyLabel: 'Tesouraria',
                  actorRole: 'owner',
                  idempotencyKey: `m7-xclub-rev-key-${suffix}`,
                  requestPayloadHash: 'd'.repeat(64),
                  reversedEntryId: fed1EntryId,
                  metadata: {},
                  createdAt: now,
                },
              }),
          );
          expect(crossClubReversalErr?.message).toMatch(
            /financial_ledger_entries_federationId_clubId_reversedEntry_fkey/,
          );

          // Estorno em otherFedId apontando para lançamento de federationId -> REJEITADO pela FK composta
          const crossTenantReversalErr = await runInSavepoint(
            tx,
            'sp_m7_xtenant_rev',
            () =>
              tx.financialLedgerEntry.create({
                data: {
                  id: `m7-xtenant-rev-${suffix}`,
                  federationId: otherFedId,
                  clubId: otherClubId,
                  seasonId: otherSeasonId,
                  sequence: 2,
                  direction: 'credit',
                  amount: 1_000_000n,
                  signedAmount: 1_000_000n,
                  escrowDelta: 0n,
                  category: 'reversal',
                  description: 'Estorno cross-tenant proibido',
                  causeRef: `reversal:${fed1EntryId}`,
                  counterpartyLabel: 'Tesouraria',
                  actorRole: 'owner',
                  idempotencyKey: `m7-xtenant-rev-key-${suffix}`,
                  requestPayloadHash: 'e'.repeat(64),
                  reversedEntryId: fed1EntryId,
                  metadata: {},
                  createdAt: now,
                },
              }),
          );
          expect(crossTenantReversalErr?.message).toMatch(
            /financial_ledger_entries_federationId_clubId_reversedEntry_fkey/,
          );

          // Estorno legítimo no mesmo (federationId, clubId) -> ACEITO
          await tx.financialLedgerEntry.create({
            data: {
              id: `m7-ok-rev-${suffix}`,
              federationId,
              clubId: club1Id,
              seasonId: season1Id,
              sequence: 2,
              direction: 'credit',
              amount: 1_000_000n,
              signedAmount: 1_000_000n,
              escrowDelta: 0n,
              category: 'reversal',
              description: 'Estorno legítimo mesmo clube e tenant',
              causeRef: `reversal:${fed1EntryId}`,
              counterpartyLabel: 'Tesouraria',
              actorRole: 'owner',
              idempotencyKey: `m7-ok-rev-key-${suffix}`,
              requestPayloadHash: 'f'.repeat(64),
              reversedEntryId: fed1EntryId,
              metadata: {},
              createdAt: now,
            },
          });

          throw new ExpectedRollbackSentinel();
        });
      } catch (err) {
        if (err instanceof ExpectedRollbackSentinel) {
          rolledBack = true;
        } else {
          throw err;
        }
      }
      expect(rolledBack).toBe(true);

      // 2. season_division_payroll_billings: CHECKs, FKs compostas, unicidade e repositório real (FIN-SAL-01, A15-04)
      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-bad-r0-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 0,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(/season_division_payroll_billings_round_bounds_check/);

      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-bad-r63-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 63,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(/season_division_payroll_billings_round_bounds_check/);

      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-bad-src-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 1,
            source: 'invalid_source',
            billedAt: now,
          },
        }),
      ).rejects.toThrow(/season_division_payroll_billings_source_check/);

      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-bad-neg-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 1,
            billedClubsCount: -1,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(
        /season_division_payroll_billings_counts_non_negative_check/,
      );

      // FKs compostas multi-tenant e cross-season rejeitam seasonId/divisionCompetitionId inconsistentes
      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-xt-season-${suffix}`,
            federationId,
            seasonId: otherSeasonId,
            divisionCompetitionId: comp1Id,
            roundNumber: 1,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(
        /season_division_payroll_billings_federationId_seasonId_fkey|sdpr_tenant_season_div_fkey/,
      );

      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-xt-div-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: otherCompId,
            roundNumber: 1,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(/sdpr_tenant_season_div_fkey/);

      // Mesma federação, mas comp1Id pertence a season1Id e não a season2Id -> FK composta rejeita cross-season!
      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-xseason-div-${suffix}`,
            federationId,
            seasonId: season2Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 1,
            billedAt: now,
          },
        }),
      ).rejects.toThrow(/sdpr_tenant_season_div_fkey/);

      // Repositório traduz P2003 cross-season em InvalidFinanceOperationError('INVALID_DIVISION_SCOPE')
      const ledgerRepo = moduleFixture.get(FinancialLedgerRepository);
      const txManager = moduleFixture.get(TransactionManagerService);
      await expect(
        ledgerRepo.recordDivisionPayrollBilling({
          id: `m7-repo-xseason-${suffix}`,
          federationId,
          seasonId: season2Id,
          divisionCompetitionId: comp1Id,
          roundNumber: 1,
          billedClubsCount: 1,
          skippedFrozenCount: 0,
          totalEntriesPosted: 1,
          source: 'manual_admin',
          billedByUserId: ownerId,
          billedAt: now,
        }),
      ).rejects.toThrow(InvalidFinanceOperationError);

      // Gravação válida nos limites exatos (1 e 62) + consulta via FinancialLedgerRepository real
      await ledgerRepo.recordDivisionPayrollBilling({
        id: billing1Id,
        federationId,
        seasonId: season1Id,
        divisionCompetitionId: comp1Id,
        roundNumber: 1,
        billedClubsCount: 2,
        skippedFrozenCount: 0,
        totalEntriesPosted: 4,
        source: 'auto_round_close',
        billedByUserId: ownerId,
        billedAt: now,
      });

      // Duplicata direta via Prisma dispara P2002 na chave composta por tenant/temporada/divisão/rodada
      await expect(
        prisma.seasonDivisionPayrollBilling.create({
          data: {
            id: `m7-dup-div-round-${suffix}`,
            federationId,
            seasonId: season1Id,
            divisionCompetitionId: comp1Id,
            roundNumber: 1,
            billedAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Retry em recordDivisionPayrollBilling é estritamente idempotente (skipDuplicates: true; não infla contadores)
      await ledgerRepo.recordDivisionPayrollBilling({
        id: `m7-ignored-id-${suffix}`,
        federationId,
        seasonId: season1Id,
        divisionCompetitionId: comp1Id,
        roundNumber: 1,
        billedClubsCount: 1,
        skippedFrozenCount: 3,
        totalEntriesPosted: 2,
        source: 'manual_admin',
        billedByUserId: ownerId,
        billedAt: now,
      });
      const preservedBilling =
        await prisma.seasonDivisionPayrollBilling.findUnique({
          where: { id: billing1Id },
        });
      expect(preservedBilling?.billedClubsCount).toBe(2);
      expect(preservedBilling?.skippedFrozenCount).toBe(0);
      expect(preservedBilling?.totalEntriesPosted).toBe(4);
      expect(preservedBilling?.source).toBe('auto_round_close');

      // Limite superior exato roundNumber = 62 + isolamento de temporada (season2Id permanece sem cobrança!)
      await ledgerRepo.recordDivisionPayrollBilling({
        id: billing2Id,
        federationId,
        seasonId: season1Id,
        divisionCompetitionId: comp1Id,
        roundNumber: 62,
        billedClubsCount: 2,
        skippedFrozenCount: 0,
        totalEntriesPosted: 4,
        source: 'manual_admin',
        billedByUserId: ownerId,
        billedAt: now,
      });

      const lastByDivS1 = await ledgerRepo.findLastBilledRoundByDivision(
        federationId,
        season1Id,
      );
      const lastByDivS2 = await ledgerRepo.findLastBilledRoundByDivision(
        federationId,
        season2Id,
      );
      expect(lastByDivS1.get(comp1Id)).toBe(62);
      expect(lastByDivS2.size).toBe(0);

      // 3. findClubLastBilledRoundBySeason no PostgreSQL real (alinhado ao índice parcial de folha)
      // Ignora opening_balance (round 0), fine (round 9) e match_bonus (round 8); considera apenas salary_payroll e metadata.source = payroll_round_billing
      let payrollQueryRolledBack = false;
      try {
        await txManager.execute(async () => {
          await prisma.financialLedgerEntry.createMany({
            data: [
              {
                id: `m7-pr-open-${suffix}`,
                federationId,
                clubId: club1Id,
                seasonId: season1Id,
                sequence: 101,
                direction: 'credit',
                amount: 10_000_000n,
                signedAmount: 10_000_000n,
                escrowDelta: 0n,
                category: 'opening_balance',
                description: 'Abertura',
                causeRef: 'opening:m7',
                counterpartyLabel: 'Tesouraria',
                actorRole: 'system',
                idempotencyKey: `m7-pr-open-${suffix}`,
                requestPayloadHash: 'a'.repeat(64),
                roundNumber: 0,
                metadata: {},
                createdAt: now,
              },
              {
                id: `m7-pr-sal3-${suffix}`,
                federationId,
                clubId: club1Id,
                seasonId: season1Id,
                sequence: 102,
                direction: 'debit',
                amount: 300_000n,
                signedAmount: -300_000n,
                escrowDelta: 0n,
                category: 'salary_payroll',
                description: 'Folha rodada 3',
                causeRef: 'payroll:3',
                counterpartyLabel: 'Folha',
                actorRole: 'owner',
                idempotencyKey: `m7-pr-sal3-${suffix}`,
                requestPayloadHash: 'b'.repeat(64),
                roundNumber: 3,
                metadata: {},
                createdAt: now,
              },
              {
                id: `m7-pr-rev4-${suffix}`,
                federationId,
                clubId: club1Id,
                seasonId: season1Id,
                sequence: 103,
                direction: 'credit',
                amount: 200_000n,
                signedAmount: 200_000n,
                escrowDelta: 0n,
                category: 'fixed_revenue',
                description: 'Receita fixa rodada 4',
                causeRef: 'payroll:4',
                counterpartyLabel: 'Federação',
                actorRole: 'owner',
                idempotencyKey: `m7-pr-rev4-${suffix}`,
                requestPayloadHash: 'c'.repeat(64),
                roundNumber: 4,
                metadata: { source: 'payroll_round_billing' },
                createdAt: now,
              },
              {
                id: `m7-pr-bonus8-${suffix}`,
                federationId,
                clubId: club1Id,
                seasonId: season1Id,
                sequence: 104,
                direction: 'credit',
                amount: 500_000n,
                signedAmount: 500_000n,
                escrowDelta: 0n,
                category: 'match_bonus',
                description: 'Bônus vitória rodada 8',
                causeRef: 'match:8',
                counterpartyLabel: 'Federação',
                actorRole: 'system',
                idempotencyKey: `m7-pr-bonus8-${suffix}`,
                requestPayloadHash: 'd'.repeat(64),
                roundNumber: 8,
                metadata: {},
                createdAt: now,
              },
              {
                id: `m7-pr-fine9-${suffix}`,
                federationId,
                clubId: club1Id,
                seasonId: season1Id,
                sequence: 105,
                direction: 'debit',
                amount: 400_000n,
                signedAmount: -400_000n,
                escrowDelta: 0n,
                category: 'fine',
                description: 'Multa W.O. rodada 9',
                causeRef: 'wo:9',
                counterpartyLabel: 'Federação',
                actorRole: 'owner',
                idempotencyKey: `m7-pr-fine9-${suffix}`,
                requestPayloadHash: 'e'.repeat(64),
                roundNumber: 9,
                metadata: { source: 'wo_penalty' },
                createdAt: now,
              },
              {
                id: `m7-pr-c2-fine7-${suffix}`,
                federationId,
                clubId: club2Id,
                seasonId: season1Id,
                sequence: 101,
                direction: 'debit',
                amount: 400_000n,
                signedAmount: -400_000n,
                escrowDelta: 0n,
                category: 'fine',
                description: 'Multa isolada club2 rodada 7',
                causeRef: 'wo:7',
                counterpartyLabel: 'Federação',
                actorRole: 'owner',
                idempotencyKey: `m7-pr-c2-fine7-${suffix}`,
                requestPayloadHash: 'f'.repeat(64),
                roundNumber: 7,
                metadata: {},
                createdAt: now,
              },
            ],
          });

          const lastByClubS1 = await ledgerRepo.findClubLastBilledRoundBySeason(
            federationId,
            season1Id,
            [club1Id, club2Id],
          );
          expect(lastByClubS1.get(club1Id)).toBe(4);
          expect(lastByClubS1.has(club2Id)).toBe(false);

          const lastByClubS2 = await ledgerRepo.findClubLastBilledRoundBySeason(
            federationId,
            season2Id,
            [club1Id, club2Id],
          );
          expect(lastByClubS2.size).toBe(0);

          throw new ExpectedRollbackSentinel();
        });
      } catch (err) {
        if (err instanceof ExpectedRollbackSentinel) {
          payrollQueryRolledBack = true;
        } else {
          throw err;
        }
      }
      expect(payrollQueryRolledBack).toBe(true);
    } finally {
      await prisma.seasonDivisionPayrollBilling.deleteMany({
        where: { id: { in: [billing1Id, billing2Id] } },
      });
      await prisma.competition.deleteMany({ where: { id: otherCompId } });
      await prisma.competitionSeries.deleteMany({
        where: { id: otherSeriesId },
      });
      await prisma.club.deleteMany({ where: { id: otherClubId } });
      await prisma.season.deleteMany({ where: { id: otherSeasonId } });
      await prisma.federation.deleteMany({ where: { id: otherFedId } });
    }
  });

  it('FIN-SAL-01, FIN-LED-02, FIN-LED-04 & A15-03/07/08/12 (5B): concorrência real no PostgreSQL em BillPayrollRoundUseCase, ReverseLedgerEntryUseCase, versão otimista em save() e SQL indexado do ledger/audit_logs', async () => {
    // Usa tenant/owner/clube dedicados e isolados pois financial_ledger_entries e audit_logs são estritamente append-only (ON DELETE RESTRICT)
    const cSuffix = `5b-${suffix}`;
    const cOwnerId = `owner-${cSuffix}`;
    const cFedId = `fed-${cSuffix}`;
    const cSeasonId = `season-${cSuffix}`;
    const cSeriesId = `series-${cSuffix}`;
    const cCompId = `comp-${cSuffix}`;
    const cClubId = `club-${cSuffix}`;
    const cPlayerId = `player-${cSuffix}`;

    try {
      await prisma.user.create({
        data: {
          id: cOwnerId,
          name: 'Tesoureiro Concorrência',
          email: `treasury-${cSuffix}@constraints.test`,
          username: `treasury_${suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.federation.create({
        data: {
          id: cFedId,
          ownerId: cOwnerId,
          name: `Fed Finance Concurrency ${suffix}`,
          slug: `fed-fin-conc-${suffix}`,
          visibility: 'private',
          isPublic: false,
          status: 'closed',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: {
            mode: 'self_pick',
            hidePreDrawnRoster: false,
          },
          patchUsed: 'PES 6 Vanilla',
          currencySymbol: '€',
          currencyPreset: 'EUR',
          timezone: 'America/Sao_Paulo',
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.season.create({
        data: {
          id: cSeasonId,
          federationId: cFedId,
          number: 1,
          name: 'Temporada 01',
          status: 'active',
          launchMode: 'active_season',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {
            economyEnabled: true,
            salariesEnabled: true,
            salaryBillingCycle: 'per_closed_round',
            fixedRoundRevenueEnabled: true,
            fixedRoundRevenueAmount: 200_000,
            manualAdminAdjustmentEnabled: true,
            negativeBalanceMode: 'block',
          },
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.competitionSeries.create({
        data: {
          id: cSeriesId,
          federationId: cFedId,
          kind: 'league',
          name: 'Série A',
          acronym: 'SRA',
          color: '#9cff93',
          divisionLevel: 1,
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.competition.create({
        data: {
          id: cCompId,
          federationId: cFedId,
          seasonId: cSeasonId,
          seriesId: cSeriesId,
          kind: 'league',
          name: 'Série A',
          acronym: 'SRA',
          color: '#9cff93',
          divisionLevel: 1,
          clubsCount: 4,
          format: 'points',
          scheduleConfig: {},
          status: 'active',
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.club.create({
        data: {
          id: cClubId,
          federationId: cFedId,
          optClubIndex: 1,
          name: 'Concurrency FC',
          abbreviation: 'CFC',
          isEconomyFrozen: false,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.seasonClub.create({
        data: {
          id: `sc-${cSuffix}`,
          federationId: cFedId,
          seasonId: cSeasonId,
          clubId: cClubId,
          divisionCompetitionId: cCompId,
          initialBudget: 50_000_000n,
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.player.create({
        data: {
          id: cPlayerId,
          federationId: cFedId,
          optPlayerId: 501,
          name: 'Craque Concorrente',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 26,
          heightCm: 180,
          weightKg: 78,
          preferredFoot: 'R',
          favouredSide: 'S',
          injuryTolerance: 'A',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          basePlayablePositions: ['CF'],
          attributes99: { attack: 90 },
          baseAttributes99: { attack: 90 },
          attributes8: { condition: 7 },
          baseAttributes8: { condition: 7 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 90,
          baseOverall: 90,
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.clubPlayer.create({
        data: {
          id: `cp-${cSuffix}`,
          federationId: cFedId,
          seasonId: cSeasonId,
          clubId: cClubId,
          playerId: cPlayerId,
          shirtNumber: 9,
          acquiredPrice: 0n,
          salary: 350_000n,
          isPreAllocated: false,
          isOnLoan: false,
          transferListing: 'none',
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.clubFinancialAccount.create({
        data: {
          id: `acc-${cSuffix}`,
          federationId: cFedId,
          clubId: cClubId,
          accountingBalance: 50_000_000n,
          availableBalance: 50_000_000n,
          escrowReserved: 0n,
          lastSequence: 1,
          currentRoundNumber: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.financialLedgerEntry.create({
        data: {
          id: `open-${cSuffix}`,
          federationId: cFedId,
          clubId: cClubId,
          seasonId: cSeasonId,
          sequence: 1,
          direction: 'credit',
          amount: 50_000_000n,
          signedAmount: 50_000_000n,
          escrowDelta: 0n,
          category: 'opening_balance',
          description: 'Orçamento inicial Concurrency FC',
          causeRef: `opening:${cSeasonId}`,
          counterpartyLabel: 'Tesouraria',
          actorUserId: cOwnerId,
          actorRole: 'system',
          idempotencyKey: `opening:${cFedId}:${cSeasonId}:${cClubId}`,
          requestPayloadHash: 'a'.repeat(64),
          roundNumber: 0,
          metadata: { actorName: 'Sistema' },
          createdAt: now,
        },
      });

      const billUc = moduleFixture.get(BillPayrollRoundUseCase);
      const adjUc = moduleFixture.get(PostAdminAdjustmentUseCase);
      const revUc = moduleFixture.get(ReverseLedgerEntryUseCase);
      const accountRepo = moduleFixture.get(ClubFinancialAccountRepository);
      const ledgerRepo = moduleFixture.get(FinancialLedgerRepository);
      const auditRepo = moduleFixture.get(AuditLogRepository);

      // 1. A15-03: 3 chamadas paralelas com a MESMA clientIdempotencyKey em BillPayrollRoundUseCase
      // Serializam sem TOCTOU nem 25P02: 1 executa + 2 recebem replay idempotente fiel com os mesmos contadores!
      const sameKeyResults = await Promise.all([
        billUc.execute({
          federationId: cFedId,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          roundNumber: 1,
          divisionCompetitionId: cCompId,
          clientIdempotencyKey: `conc-r1-same-key-${suffix}`,
        }),
        billUc.execute({
          federationId: cFedId,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          roundNumber: 1,
          divisionCompetitionId: cCompId,
          clientIdempotencyKey: `conc-r1-same-key-${suffix}`,
        }),
        billUc.execute({
          federationId: cFedId,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          roundNumber: 1,
          divisionCompetitionId: cCompId,
          clientIdempotencyKey: `conc-r1-same-key-${suffix}`,
        }),
      ]);

      expect(sameKeyResults.filter((r) => !r.idempotentHit)).toHaveLength(1);
      expect(sameKeyResults.filter((r) => r.idempotentHit)).toHaveLength(2);
      for (const res of sameKeyResults) {
        expect(res.billedClubsCount).toBe(1);
        expect(res.totalEntriesPosted).toBe(2);
        expect(res.billedDivisionIds).toEqual([cCompId]);
      }

      const r1Entries = await prisma.financialLedgerEntry.findMany({
        where: { federationId: cFedId, clubId: cClubId, roundNumber: 1 },
      });
      expect(r1Entries).toHaveLength(2);

      // 2. Corrida paralela em BillPayrollRoundUseCase na Rodada 2 com chaves distintas -> 1 sucesso + 1 PAYROLL_ALREADY_BILLED
      const diffKeyRace = await Promise.allSettled([
        billUc.execute({
          federationId: cFedId,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          roundNumber: 2,
          divisionCompetitionId: cCompId,
          clientIdempotencyKey: `conc-r2-key-a-${suffix}`,
        }),
        billUc.execute({
          federationId: cFedId,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          roundNumber: 2,
          divisionCompetitionId: cCompId,
          clientIdempotencyKey: `conc-r2-key-b-${suffix}`,
        }),
      ]);
      expect(diffKeyRace.filter((r) => r.status === 'fulfilled')).toHaveLength(
        1,
      );
      const rejectedPayroll = diffKeyRace.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(rejectedPayroll).toHaveLength(1);
      expect(rejectedPayroll[0].reason).toBeInstanceOf(
        PayrollAlreadyBilledError,
      );

      // 3. Corrida paralela em ReverseLedgerEntryUseCase -> 1 estorno + 1 ALREADY_REVERSED
      const adj = await adjUc.execute({
        federationId: cFedId,
        clubId: cClubId,
        actorUserId: cOwnerId,
        actorName: 'Tesoureiro Concorrência',
        actorRole: FederationMemberRole.OWNER,
        direction: 'credit',
        category: 'admin_adjustment',
        amount: 1_000_000,
        description: 'Ajuste para teste de corrida de estorno',
        idempotencyKey: `conc-adj-${suffix}`,
      });

      const reverseRace = await Promise.allSettled([
        revUc.execute({
          federationId: cFedId,
          clubId: cClubId,
          entryId: adj.entry.id,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          reason: 'Estorno concorrente A',
          idempotencyKey: `conc-rev-a-${suffix}`,
        }),
        revUc.execute({
          federationId: cFedId,
          clubId: cClubId,
          entryId: adj.entry.id,
          actorUserId: cOwnerId,
          actorName: 'Tesoureiro Concorrência',
          actorRole: FederationMemberRole.OWNER,
          reason: 'Estorno concorrente B',
          idempotencyKey: `conc-rev-b-${suffix}`,
        }),
      ]);
      expect(reverseRace.filter((r) => r.status === 'fulfilled')).toHaveLength(
        1,
      );
      const rejectedRev = reverseRace.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(rejectedRev).toHaveLength(1);
      expect(rejectedRev[0].reason).toBeInstanceOf(
        LedgerEntryAlreadyReversedError,
      );

      // 4. A15-12: guarda otimista de versão em PrismaClubFinancialAccountRepository.save()
      // Simula snapshot desatualizado (versão anterior à já persistida no banco) -> count === 0 -> 409 ACCOUNT_VERSION_CONFLICT
      const currentAccount = (await accountRepo.findByClubId(cFedId, cClubId))!;
      const staleSnapshot = new ClubFinancialAccount(
        {
          federationId: currentAccount.federationId,
          clubId: currentAccount.clubId,
          accountingBalance: currentAccount.accountingBalance,
          availableBalance: currentAccount.availableBalance,
          escrowReserved: currentAccount.escrowReserved,
          lastSequence: currentAccount.lastSequence,
          currentRoundNumber: currentAccount.currentRoundNumber,
          version: currentAccount.version - 1,
          createdAt: currentAccount.createdAt,
          updatedAt: currentAccount.updatedAt,
        },
        currentAccount.id,
      );
      const staleMutation = staleSnapshot.applyDelta({
        signedAmount: 1n,
        escrowDelta: 0n,
        nextSequence: staleSnapshot.lastSequence + 1,
        updatedAt: now,
      });
      await expect(accountRepo.save(staleMutation)).rejects.toBeInstanceOf(
        AccountVersionConflictError,
      );

      // 5. A15-07 & A15-08: SQL indexado real em findClubLedgerPage, computeClubPeriodAnalytics, exportClubLedgerRows e audit_logs
      const sqlPage = await ledgerRepo.findClubLedgerPage({
        federationId: cFedId,
        clubId: cClubId,
        seasonId: cSeasonId,
        search: 'corrida de estorno',
        limit: 10,
      });
      expect(sqlPage.totalFilteredCount).toBe(1);
      expect(sqlPage.items[0].entry.id).toBe(adj.entry.id);
      expect(sqlPage.items[0].isReversed).toBe(true);
      expect(sqlPage.items[0].actorName).toBe('Tesoureiro Concorrência');

      const analytics = await ledgerRepo.computeClubPeriodAnalytics({
        federationId: cFedId,
        clubId: cClubId,
        seasonId: cSeasonId,
      });
      expect(analytics.period.reversalsCount).toBe(1);
      // 50M inicial + 2 * (200k cota - 350k folha) = 49_700_000 (ajuste +1M e estorno -1M se anulam!)
      expect(analytics.period.periodEndAccountingBalance).toBe(49_700_000n);
      expect(analytics.period.netSeasonFlow).toBe(-300_000n);
      expect(analytics.period.totalOperationalCredits).toBe(400_000n);
      expect(analytics.period.totalOperationalDebits).toBe(700_000n);

      const exported = await ledgerRepo.exportClubLedgerRows({
        federationId: cFedId,
        clubId: cClubId,
        seasonId: cSeasonId,
        maxRows: 100,
      });
      expect(exported.length).toBe(analytics.period.entriesCount);

      // Grava 20 logs não financeiros para provar que audit_logs financeiros NÃO somem com LIMIT 15 (A15-08)
      for (let i = 0; i < 20; i += 1) {
        await prisma.auditLog.create({
          data: {
            id: `noise-audit-${i}-${cSuffix}`,
            federationId: cFedId,
            actorUserId: cOwnerId,
            actorRole: 'owner',
            action: 'SQUAD_TACTIC_UPDATED',
            entityType: 'squad_game_plan',
            entityId: cClubId,
            metadata: { clubId: cClubId },
            createdAt: new Date(now.getTime() + 60_000 + i * 1_000),
          },
        });
      }
      const filteredAudit = await auditRepo.findManyByFederation({
        federationId: cFedId,
        actions: ['FEDERATION_DEPLOYED'],
        actionPrefixes: ['FINANCE_'],
        clubScope: {
          clubId: cClubId,
          includeActions: ['FEDERATION_DEPLOYED'],
          includeActionEntityPairs: [
            { action: 'FINANCE_PAYROLL_ROUND_BILLED', entityType: 'season' },
          ],
        },
        limit: 15,
      });
      expect(filteredAudit.length).toBeGreaterThanOrEqual(4);
      expect(
        filteredAudit.every(
          (log) =>
            log.action.startsWith('FINANCE_') ||
            log.action === 'FEDERATION_DEPLOYED',
        ),
      ).toBe(true);
    } finally {
      await cleanupSyntheticFederation(prisma, {
        federationId: cFedId,
        userIds: [cOwnerId],
      });
      const roleRows = await prisma.$queryRaw<
        Array<{ session_replication_role: string }>
      >`SHOW session_replication_role`;
      expect(roleRows[0]?.session_replication_role).toBe('origin');
    }
  });

  it('AUC-BID-05 / PLT-TEN-01 / DRF-CFG-01 (M8 — T05-01, A14-05): idempotencyKey de draft_picks e draft_auction_bids isolada por tenant e serverNonce validado em draft_sessions', async () => {
    const m8OtherFedId = `test-fed-m8-other-${suffix}`;
    const m8OtherSeasonId = `m8-other-season-${suffix}`;
    const m8OtherClubId = `m8-other-club-${suffix}`;
    const m8OtherPlayerId = `m8-other-player-${suffix}`;
    const sessFed1Id = `m8-sess-fed1-${suffix}`;
    const sessFed2Id = `m8-sess-fed2-${suffix}`;
    const lotFed1Id = `m8-lot-fed1-${suffix}`;
    const lotFed2Id = `m8-lot-fed2-${suffix}`;
    const sharedPickKey = `m8-shared-pick-key-${suffix}`;
    const sharedBidKey = `m8-shared-bid-key-${suffix}`;

    try {
      await prisma.federation.create({
        data: {
          id: m8OtherFedId,
          ownerId,
          name: `M8 Other Fed ${suffix}`,
          slug: `m8-other-fed-${suffix}`,
          visibility: 'private',
          isPublic: false,
          status: 'closed',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: {
            mode: 'self_pick',
            allowPreferenceList: false,
            hidePreDrawnRoster: false,
            respectDivisionsOnDraw: true,
            allowWaitlistWhenFull: false,
            allowSpectatorOrAdminWithoutClub: true,
          },
          patchUsed: 'PES 6 Vanilla',
          currencySymbol: '€',
          currencyPreset: 'EUR',
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.season.create({
        data: {
          id: m8OtherSeasonId,
          federationId: m8OtherFedId,
          number: 1,
          name: 'T1 M8 Outro Tenant',
          status: 'draft',
          launchMode: 'open_registrations',
          rulesVersion: 1,
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.club.create({
        data: {
          id: m8OtherClubId,
          federationId: m8OtherFedId,
          optClubIndex: 1,
          name: 'M8 Outro FC',
          abbreviation: 'M8O',
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.player.create({
        data: {
          id: m8OtherPlayerId,
          federationId: m8OtherFedId,
          optPlayerId: 201,
          name: 'Atleta M8 Outro',
          nationality: 'Brazil',
          nationalityCode: 45,
          age: 24,
          heightCm: 180,
          weightKg: 76,
          preferredFoot: 'R',
          favouredSide: 'S',
          injuryTolerance: 'A',
          registeredPosition: 'CF',
          playablePositions: ['CF'],
          basePlayablePositions: ['CF'],
          attributes99: { attack: 85 },
          baseAttributes99: { attack: 85 },
          attributes8: { condition: 6 },
          baseAttributes8: { condition: 6 },
          specialSkills: [],
          baseSpecialSkills: [],
          growthType: 42,
          overall: 85,
          baseOverall: 85,
          createdAt: now,
          updatedAt: now,
        },
      });

      // 1. draft_sessions.serverNonce: rejeita vazio/espaços via CHECK, aceita null e string não vazia (A14-05)
      await expect(
        prisma.draftSession.create({
          data: {
            id: `m8-sess-bad-nonce-${suffix}`,
            federationId,
            seasonId: season2Id,
            kind: 'initial',
            mode: 'balanced_auto',
            status: 'lobby',
            configSnapshotJson: {},
            snapshotFingerprint: 'fp-m8-bad',
            serverNonce: '   ',
            clubOrderJson: [],
            scheduleJson: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      ).rejects.toThrow(/draft_sessions_server_nonce_non_empty_check/);

      await prisma.draftSession.create({
        data: {
          id: sessFed1Id,
          federationId,
          seasonId: season2Id,
          kind: 'initial',
          mode: 'opening_auction',
          status: 'live',
          configSnapshotJson: {},
          snapshotFingerprint: 'fp-m8-1',
          serverNonce: 'csprng-nonce-hex-fed1',
          clubOrderJson: [club1Id],
          scheduleJson: [],
          startedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.draftSession.create({
        data: {
          id: sessFed2Id,
          federationId: m8OtherFedId,
          seasonId: m8OtherSeasonId,
          kind: 'initial',
          mode: 'opening_auction',
          status: 'live',
          configSnapshotJson: {},
          snapshotFingerprint: 'fp-m8-2',
          serverNonce: null,
          clubOrderJson: [m8OtherClubId],
          scheduleJson: [],
          startedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });

      // 2. draft_picks @@unique([federationId, idempotencyKey]) — mesma chave aceita em 2 federações distintas, rejeitada na mesma
      await prisma.draftPick.create({
        data: {
          id: `m8-pick-fed1-${suffix}`,
          federationId,
          sessionId: sessFed1Id,
          seasonId: season2Id,
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          clubId: club1Id,
          playerId: player1Id,
          origin: 'manual_pick',
          ruleVersion: 1,
          idempotencyKey: sharedPickKey,
          actorName: 'Tec Fed 1',
          createdAt: now,
        },
      });
      await prisma.draftPick.create({
        data: {
          id: `m8-pick-fed2-${suffix}`,
          federationId: m8OtherFedId,
          sessionId: sessFed2Id,
          seasonId: m8OtherSeasonId,
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          clubId: m8OtherClubId,
          playerId: m8OtherPlayerId,
          origin: 'manual_pick',
          ruleVersion: 1,
          idempotencyKey: sharedPickKey,
          actorName: 'Tec Fed 2',
          createdAt: now,
        },
      });
      await expect(
        prisma.draftPick.create({
          data: {
            id: `m8-pick-fed1-dup-${suffix}`,
            federationId,
            sessionId: sessFed1Id,
            seasonId: season2Id,
            slotIndex: 1,
            overallPickNumber: 2,
            roundNumber: 1,
            clubId: club2Id,
            playerId: null,
            origin: 'skipped',
            ruleVersion: 1,
            idempotencyKey: sharedPickKey,
            actorName: 'Dup Mesmo Tenant',
            createdAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 3. draft_auction_bids @@unique([federationId, idempotencyKey]) — mesma chave aceita em 2 federações distintas, rejeitada na mesma
      await prisma.draftAuctionLot.create({
        data: {
          id: lotFed1Id,
          federationId,
          sessionId: sessFed1Id,
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          nominatedByClubId: club1Id,
          playerId: player1Id,
          status: 'open',
          openingBid: 1_000_000n,
          currentBid: 1_000_000n,
          minIncrement: 500_000n,
          leaderClubId: club1Id,
          endsAt: new Date(now.getTime() + 45_000),
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.draftAuctionLot.create({
        data: {
          id: lotFed2Id,
          federationId: m8OtherFedId,
          sessionId: sessFed2Id,
          slotIndex: 0,
          overallPickNumber: 1,
          roundNumber: 1,
          nominatedByClubId: m8OtherClubId,
          playerId: m8OtherPlayerId,
          status: 'open',
          openingBid: 1_000_000n,
          currentBid: 1_000_000n,
          minIncrement: 500_000n,
          leaderClubId: m8OtherClubId,
          endsAt: new Date(now.getTime() + 45_000),
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.draftAuctionBid.create({
        data: {
          id: `m8-bid-fed1-${suffix}`,
          federationId,
          sessionId: sessFed1Id,
          lotId: lotFed1Id,
          clubId: club1Id,
          bidderName: 'Tec Fed 1',
          amount: 1_000_000n,
          idempotencyKey: sharedBidKey,
          createdAt: now,
        },
      });
      await prisma.draftAuctionBid.create({
        data: {
          id: `m8-bid-fed2-${suffix}`,
          federationId: m8OtherFedId,
          sessionId: sessFed2Id,
          lotId: lotFed2Id,
          clubId: m8OtherClubId,
          bidderName: 'Tec Fed 2',
          amount: 1_000_000n,
          idempotencyKey: sharedBidKey,
          createdAt: now,
        },
      });
      await expect(
        prisma.draftAuctionBid.create({
          data: {
            id: `m8-bid-fed1-dup-${suffix}`,
            federationId,
            sessionId: sessFed1Id,
            lotId: lotFed1Id,
            clubId: club2Id,
            bidderName: 'Dup Mesmo Tenant',
            amount: 1_500_000n,
            idempotencyKey: sharedBidKey,
            createdAt: now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    } finally {
      await prisma.draftSession.deleteMany({
        where: { id: { in: [sessFed1Id, sessFed2Id] } },
      });
      await cleanupSyntheticFederation(prisma, {
        federationId: m8OtherFedId,
        userIds: [],
      });
    }
  });

  it('AUC-CON-01 / AUC-BID-05 / FIN-ESC-01 / FIN-LED-05 (A14-18): serializa lances simultâneos reais no PostgreSQL sob FOR UPDATE sem dois líderes vencedores, garante replay idempotente paralelo e preserva escrow/ledger 100% íntegros', async () => {
    const cSuffix = randomUUID().slice(0, 8);
    const cFedId = `test-fed-6b-conc-${cSuffix}`;
    const cOwnerId = `test-owner-6b-${cSuffix}`;
    const cUser1Id = `test-u1-6b-${cSuffix}`;
    const cUser2Id = `test-u2-6b-${cSuffix}`;
    const cUser3Id = `test-u3-6b-${cSuffix}`;
    const cSeasonId = `test-season-6b-${cSuffix}`;
    const cClub1Id = `test-club1-6b-${cSuffix}`;
    const cClub2Id = `test-club2-6b-${cSuffix}`;
    const cClub3Id = `test-club3-6b-${cSuffix}`;
    const now = new Date();

    const fullAttrs99 = {
      attack: 80,
      defense: 75,
      balance: 78,
      stamina: 82,
      topSpeed: 84,
      acceleration: 83,
      response: 79,
      agility: 81,
      dribbleAccuracy: 80,
      dribbleSpeed: 80,
      shortPassAccuracy: 80,
      shortPassSpeed: 78,
      longPassAccuracy: 77,
      longPassSpeed: 76,
      shotAccuracy: 81,
      shotPower: 80,
      shotTechnique: 79,
      freeKickAccuracy: 74,
      curling: 75,
      header: 76,
      jump: 77,
      technique: 80,
      aggressiveness: 75,
      mentality: 78,
      goalkeepingSkills: 50,
      teamwork: 79,
    };
    const fullAttrs8 = {
      condition: 6,
      consistency: 6,
      weakFootFrequency: 5,
      weakFootAccuracy: 5,
    };

    try {
      await prisma.user.createMany({
        data: [
          {
            id: cOwnerId,
            email: `owner-6b-${cSuffix}@test.local`,
            username: `owner6b${cSuffix}`,
            name: 'Organizador 6B',
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
          {
            id: cUser1Id,
            email: `u1-6b-${cSuffix}@test.local`,
            username: `u16b${cSuffix}`,
            name: 'Técnico 1',
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
          {
            id: cUser2Id,
            email: `u2-6b-${cSuffix}@test.local`,
            username: `u26b${cSuffix}`,
            name: 'Técnico 2',
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
          {
            id: cUser3Id,
            email: `u3-6b-${cSuffix}@test.local`,
            username: `u36b${cSuffix}`,
            name: 'Técnico 3',
            role: 'USER',
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          },
        ],
      });

      await prisma.federation.create({
        data: {
          id: cFedId,
          ownerId: cOwnerId,
          name: `Fed Concorrência Leilão ${cSuffix}`,
          slug: `fed-6b-conc-${cSuffix}`,
          visibility: 'public',
          isPublic: true,
          status: 'open',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: {},
          currencySymbol: '€',
          currencyPreset: 'EUR',
          timezone: 'America/Sao_Paulo',
          createdAt: now,
          updatedAt: now,
        },
      });

      await prisma.season.create({
        data: {
          id: cSeasonId,
          federationId: cFedId,
          number: 1,
          name: 'Temporada 1',
          status: 'draft',
          launchMode: 'open_registrations',
          rulesVersion: 1,
          setupConfig: {
            positionCounts: {
              goalkeepers: 1,
              defenders: 4,
              midfielders: 4,
              forwards: 2,
            },
            overallRules: [],
          },
          draftConfig: {
            draftMode: 'opening_auction',
            executionTiming: 'post_deploy',
            clubOrderMode: 'manual',
            manualClubOrder: [cClub1Id, cClub2Id, cClub3Id],
            seed: 'CONC-6B-SEED',
            pickTimerSeconds: 60,
            auctionLotTimerSeconds: 45,
            auctionAntiSnipingWindowSec: 10,
            auctionAntiSnipingExtensionSec: 15,
            minBidIncrement: 500_000,
            fixedOpeningBid: 1_000_000,
            minReservePerRemainingSlot: 1_000_000,
            openingBidMode: 'fixed',
            openingBidByOvrReference: false,
            surplusPolicy: 'free_agents',
            timeoutPolicy: 'auto_pick_best_fit',
          },
          financesConfig: {
            salariesEnabled: true,
            ovrReferenceValueEnabled: false,
            ovrReferenceValueTiers: [],
            balanceVisibility: 'public',
          },
          operationsConfig: {
            windowRegime: 'always_open',
          },
          createdAt: now,
          updatedAt: now,
        },
      });

      const clubSpecs = [
        {
          clubId: cClub1Id,
          userId: cUser1Id,
          memberId: `test-mem1-6b-${cSuffix}`,
          name: 'Clube Alfa',
          abbr: 'ALF',
          optIdx: 0,
        },
        {
          clubId: cClub2Id,
          userId: cUser2Id,
          memberId: `test-mem2-6b-${cSuffix}`,
          name: 'Clube Beta',
          abbr: 'BET',
          optIdx: 1,
        },
        {
          clubId: cClub3Id,
          userId: cUser3Id,
          memberId: `test-mem3-6b-${cSuffix}`,
          name: 'Clube Gama',
          abbr: 'GAM',
          optIdx: 2,
        },
      ];

      await prisma.club.createMany({
        data: clubSpecs.map((c) => ({
          id: c.clubId,
          federationId: cFedId,
          optClubIndex: c.optIdx,
          name: c.name,
          abbreviation: c.abbr,
          createdAt: now,
          updatedAt: now,
        })),
      });

      await prisma.seasonClub.createMany({
        data: clubSpecs.map((c) => ({
          id: `test-sc-${c.clubId}`,
          federationId: cFedId,
          seasonId: cSeasonId,
          clubId: c.clubId,
          initialBudget: 50_000_000n,
          createdAt: now,
        })),
      });

      await prisma.federationMember.createMany({
        data: [
          {
            id: `test-mem-owner-6b-${cSuffix}`,
            federationId: cFedId,
            userId: cOwnerId,
            role: 'owner',
            status: 'staff',
            clubId: null,
            joinedAt: now,
            updatedAt: now,
          },
          ...clubSpecs.map((c) => ({
            id: c.memberId,
            federationId: cFedId,
            userId: c.userId,
            role: 'member',
            status: 'bound',
            clubId: c.clubId,
            joinedAt: now,
            updatedAt: now,
          })),
        ],
      });

      await prisma.clubFinancialAccount.createMany({
        data: clubSpecs.map((c) => ({
          id: `test-acc-${c.clubId}`,
          federationId: cFedId,
          clubId: c.clubId,
          accountingBalance: 50_000_000n,
          availableBalance: 50_000_000n,
          escrowReserved: 0n,
          lastSequence: 1,
          currentRoundNumber: 0,
          version: 1,
          createdAt: now,
          updatedAt: now,
        })),
      });

      await prisma.financialLedgerEntry.createMany({
        data: clubSpecs.map((c) => ({
          id: `test-open-${c.clubId}`,
          federationId: cFedId,
          clubId: c.clubId,
          seasonId: cSeasonId,
          sequence: 1,
          direction: 'credit',
          amount: 50_000_000n,
          signedAmount: 50_000_000n,
          escrowDelta: 0n,
          category: 'opening_balance',
          description: `Saldo inicial ${c.name}`,
          causeRef: `opening:${cSeasonId}`,
          counterpartyLabel: 'Tesouraria',
          actorUserId: cOwnerId,
          actorRole: 'system',
          idempotencyKey: `opening:${cFedId}:${cSeasonId}:${c.clubId}`,
          requestPayloadHash: 'b'.repeat(64),
          roundNumber: 0,
          metadata: {},
          createdAt: now,
        })),
      });

      // Cria 36 atletas válidos (4 GK, 13 CB, 13 CM, 7 CF) para 3 clubes × 11 vagas
      const playerSpecs: Array<{
        pos: string;
        count: number;
        baseOvr: number;
      }> = [
        { pos: 'GK', count: 4, baseOvr: 82 },
        { pos: 'CB', count: 13, baseOvr: 84 },
        { pos: 'CM', count: 13, baseOvr: 85 },
        { pos: 'CF', count: 7, baseOvr: 91 },
      ];
      const createdPlayerIds: string[] = [];
      const playerRows: Array<{
        id: string;
        federationId: string;
        optPlayerId: number;
        name: string;
        shirtName: string;
        nationality: string;
        nationalityCode: number;
        age: number;
        heightCm: number;
        weightKg: number;
        preferredFoot: string;
        favouredSide: string;
        injuryTolerance: string;
        growthType: number;
        registeredPosition: string;
        playablePositions: string[];
        basePlayablePositions: string[];
        overall: number;
        baseOverall: number;
        attributes99: typeof fullAttrs99;
        baseAttributes99: typeof fullAttrs99;
        attributes8: typeof fullAttrs8;
        baseAttributes8: typeof fullAttrs8;
        specialSkills: string[];
        baseSpecialSkills: string[];
        isRetired: boolean;
        retiringAtSeasonEnd: boolean;
        createdAt: Date;
        updatedAt: Date;
      }> = [];
      let pSeq = 1;
      for (const spec of playerSpecs) {
        for (let i = 0; i < spec.count; i += 1) {
          const pid = `test-p6b-${cSuffix}-${pSeq}`;
          createdPlayerIds.push(pid);
          const ovr = Math.max(70, spec.baseOvr - i);
          playerRows.push({
            id: pid,
            federationId: cFedId,
            optPlayerId: 500 + pSeq,
            name: `Atleta ${spec.pos} ${pSeq}`,
            shirtName: `ATL${pSeq}`,
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 24,
            heightCm: 180,
            weightKg: 75,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            growthType: 1,
            registeredPosition: spec.pos,
            playablePositions: [spec.pos],
            basePlayablePositions: [spec.pos],
            overall: ovr,
            baseOverall: ovr,
            attributes99: fullAttrs99,
            baseAttributes99: fullAttrs99,
            attributes8: fullAttrs8,
            baseAttributes8: fullAttrs8,
            specialSkills: [],
            baseSpecialSkills: [],
            isRetired: false,
            retiringAtSeasonEnd: false,
            createdAt: now,
            updatedAt: now,
          });
          pSeq += 1;
        }
      }
      await prisma.player.createMany({ data: playerRows });

      const orchestrator = moduleFixture.get(DraftRoomOrchestratorService);

      // 1. Inicia sala e nomeia atleta (club-1 abre em 1_000_000)
      await orchestrator.startDraftRoom({
        federationId: cFedId,
        seasonId: cSeasonId,
        actorUserId: cOwnerId,
        actorName: 'Organizador 6B',
        actorRole: FederationMemberRole.OWNER,
        actorClubId: null,
        allowVacantClubs: false,
      });

      const nominatedPlayerId = createdPlayerIds[createdPlayerIds.length - 1];
      const nomRes = await orchestrator.nominateAuctionPlayer({
        federationId: cFedId,
        seasonId: cSeasonId,
        actorUserId: cUser1Id,
        actorName: 'Técnico 1',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: cClub1Id,
        playerId: nominatedPlayerId,
        idempotencyKey: `conc-6b-nom-${cSuffix}`,
      });
      const lotId = nomRes.roomState.activeAuction!.id;

      // 2. AUC-CON-01: 2 clubes dão lances simultâneos de MESMO valor (2_000_000) -> exatamente 1 vence e 1 falha
      const sameAmountRace = await Promise.allSettled([
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser2Id,
          actorName: 'Técnico 2',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub2Id,
          amount: 2_000_000,
          idempotencyKey: `conc-6b-bid-c2-${cSuffix}`,
        }),
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser3Id,
          actorName: 'Técnico 3',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub3Id,
          amount: 2_000_000,
          idempotencyKey: `conc-6b-bid-c3-${cSuffix}`,
        }),
      ]);

      const fulfilledSame = sameAmountRace.filter(
        (r) => r.status === 'fulfilled',
      );
      const rejectedSame = sameAmountRace.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(fulfilledSame).toHaveLength(1);
      expect(rejectedSame).toHaveLength(1);
      expect(rejectedSame[0].reason).toBeInstanceOf(DraftRuleValidationError);

      // 3. AUC-BID-05: 3 chamadas paralelas com a MESMA idempotencyKey (3_000_000 por club-1)
      // Serializam sob FOR UPDATE: 1 grava lance + 2 recebem replay idempotente sem duplicar
      const sameKeyBid = `conc-6b-bid-replay-${cSuffix}`;
      const replayRace = await Promise.all([
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser1Id,
          actorName: 'Técnico 1',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub1Id,
          amount: 3_000_000,
          idempotencyKey: sameKeyBid,
        }),
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser1Id,
          actorName: 'Técnico 1',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub1Id,
          amount: 3_000_000,
          idempotencyKey: sameKeyBid,
        }),
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser1Id,
          actorName: 'Técnico 1',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub1Id,
          amount: 3_000_000,
          idempotencyKey: sameKeyBid,
        }),
      ]);
      expect(replayRace).toHaveLength(3);
      const replayRows = await prisma.draftAuctionBid.findMany({
        where: { federationId: cFedId, idempotencyKey: sameKeyBid },
      });
      expect(replayRows).toHaveLength(1);

      // 4. Corrida de lances distintos (4M por club-2 e 5M por club-3) + liquidação
      await Promise.allSettled([
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser2Id,
          actorName: 'Técnico 2',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub2Id,
          amount: 4_000_000,
          idempotencyKey: `conc-6b-bid-4m-${cSuffix}`,
        }),
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser3Id,
          actorName: 'Técnico 3',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub3Id,
          amount: 5_000_000,
          idempotencyKey: `conc-6b-bid-5m-${cSuffix}`,
        }),
      ]);

      const lotBeforeSettle = await prisma.draftAuctionLot.findUniqueOrThrow({
        where: { id: lotId },
      });
      expect(lotBeforeSettle.leaderClubId).toBe(cClub3Id);
      expect(lotBeforeSettle.currentBid).toBe(5_000_000n);

      // 5. AUC-LIQ-01: liquidação paralela dupla do mesmo lote -> idempotente (1 única liquidação/débito)
      const doubleSettleRace = await Promise.allSettled([
        orchestrator.settleAuctionLot({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cOwnerId,
          actorName: 'Organizador 6B',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedLotId: lotId,
        }),
        orchestrator.settleAuctionLot({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cOwnerId,
          actorName: 'Organizador 6B',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedLotId: lotId,
        }),
      ]);
      const doubleSettleFulfilled = doubleSettleRace.filter(
        (r) => r.status === 'fulfilled',
      );
      expect(doubleSettleFulfilled.length).toBeGreaterThanOrEqual(1);
      const picksForLot1 = await prisma.draftPick.findMany({
        where: { federationId: cFedId, playerId: nominatedPlayerId },
      });
      expect(picksForLot1).toHaveLength(1);
      expect(picksForLot1[0]?.winningBid).toBe(5_000_000n);

      // 6. AUC-LIQ-01 / AUC-CON-01: disputa real settleAuctionLot vs placeAuctionBid no Lote #2
      const secondPlayerId = createdPlayerIds[createdPlayerIds.length - 2];
      const nom2Res = await orchestrator.nominateAuctionPlayer({
        federationId: cFedId,
        seasonId: cSeasonId,
        actorUserId: cUser2Id,
        actorName: 'Técnico 2',
        actorRole: FederationMemberRole.MEMBER,
        actorClubId: cClub2Id,
        playerId: secondPlayerId,
        idempotencyKey: `conc-6b-nom2-${cSuffix}`,
      });
      const lot2Id = nom2Res.roomState.activeAuction!.id;
      await Promise.allSettled([
        orchestrator.settleAuctionLot({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cOwnerId,
          actorName: 'Organizador 6B',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedLotId: lot2Id,
        }),
        orchestrator.placeAuctionBid({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cUser1Id,
          actorName: 'Técnico 1',
          actorRole: FederationMemberRole.MEMBER,
          actorClubId: cClub1Id,
          amount: 2_000_000,
          idempotencyKey: `conc-6b-lot2-bid-${cSuffix}`,
        }),
      ]);

      // Se o lance venceu a corrida antes do settle, settle já liquidou com 2M (ou estendeu e liquidamos agora)
      const lot2AfterRace = await prisma.draftAuctionLot.findUniqueOrThrow({
        where: { id: lot2Id },
      });
      if (lot2AfterRace.status === 'open') {
        await orchestrator.settleAuctionLot({
          federationId: cFedId,
          seasonId: cSeasonId,
          actorUserId: cOwnerId,
          actorName: 'Organizador 6B',
          actorRole: FederationMemberRole.OWNER,
          actorClubId: null,
          expectedLotId: lot2Id,
        });
      }
      const lot2Settled = await prisma.draftAuctionLot.findUniqueOrThrow({
        where: { id: lot2Id },
      });
      expect(lot2Settled.status).toBe('settled');
      const picksForLot2 = await prisma.draftPick.findMany({
        where: { federationId: cFedId, playerId: secondPlayerId },
      });
      expect(picksForLot2).toHaveLength(1);
      expect([cClub1Id, cClub2Id]).toContain(picksForLot2[0]?.clubId);

      // Confere invariante contábil integral no PostgreSQL para TODOS os clubes (FIN-LED-05 / FIN-ESC-01)
      const finalAccounts = await prisma.clubFinancialAccount.findMany({
        where: { federationId: cFedId },
      });
      for (const acc of finalAccounts) {
        const entries = await prisma.financialLedgerEntry.findMany({
          where: { federationId: cFedId, clubId: acc.clubId },
        });
        const sumSigned = entries.reduce((sum, e) => sum + e.signedAmount, 0n);
        const sumEscrow = entries.reduce((sum, e) => sum + e.escrowDelta, 0n);
        expect(acc.availableBalance).toBe(sumSigned);
        expect(acc.escrowReserved).toBe(sumEscrow);
        expect(acc.escrowReserved).toBe(0n);
        expect(acc.availableBalance + acc.escrowReserved).toBe(
          acc.accountingBalance,
        );
      }

      const club3Account = finalAccounts.find((a) => a.clubId === cClub3Id)!;
      expect(club3Account.availableBalance).toBe(45_000_000n);
      const lot2WinnerIsClub1 = picksForLot2[0]?.clubId === cClub1Id;
      const club1Account = finalAccounts.find((a) => a.clubId === cClub1Id)!;
      const club2Account = finalAccounts.find((a) => a.clubId === cClub2Id)!;
      expect(club1Account.availableBalance).toBe(
        lot2WinnerIsClub1 ? 48_000_000n : 50_000_000n,
      );
      expect(club2Account.availableBalance).toBe(
        lot2WinnerIsClub1 ? 50_000_000n : 49_000_000n,
      );
    } finally {
      await cleanupSyntheticFederation(prisma, {
        federationId: cFedId,
        userIds: [cOwnerId, cUser1Id, cUser2Id, cUser3Id],
      });
    }
  });

  it('M9 (Bloco 7A — SQD-ELE-01, SQD-TAC-01, FED-MEM-11, A10-11, A16-08): valida constraints reais de squad_game_plans, club_players (<= 32 + optSlotIndex único + empréstimo + drop releaseClause), club_manager_tenures e clubs', async () => {
    const m9Suffix = randomUUID().slice(0, 8);
    const m9OwnerId = `test-m9-owner-${m9Suffix}`;
    const m9FedId = `test-fed-m9-${m9Suffix}`;
    const m9SeasonId = `test-m9-season-${m9Suffix}`;
    const m9ClubId = `test-m9-club-${m9Suffix}`;
    const m9OtherClubId = `test-m9-club2-${m9Suffix}`;
    const m9MemberId = `test-m9-mem-${m9Suffix}`;
    const m9Now = new Date('2026-12-30T04:00:00.000Z');

    try {
      // 1. Confirma remoção física da coluna club_players.releaseClause (A10-11)
      const releaseClauseCols = await prisma.$queryRaw<
        Array<{ column_name: string }>
      >`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'club_players'
          AND column_name = 'releaseClause'
      `;
      expect(releaseClauseCols).toHaveLength(0);

      // Setup mínimo sintético para testar todas as constraints da M9
      await prisma.user.create({
        data: {
          id: m9OwnerId,
          name: 'M9 Owner',
          email: `m9-${m9Suffix}@test.local`,
          username: `m9owner_${m9Suffix}`,
          role: 'USER',
          status: 'ACTIVE',
          createdAt: m9Now,
          updatedAt: m9Now,
        },
      });
      await prisma.federation.create({
        data: {
          id: m9FedId,
          ownerId: m9OwnerId,
          name: `Fed M9 ${m9Suffix}`,
          slug: `fed-m9-${m9Suffix}`,
          visibility: 'public',
          isPublic: true,
          status: 'open',
          currencySymbol: '€',
          timezone: 'America/Sao_Paulo',
          clubAssignmentMode: 'self_pick',
          clubAssignmentPolicy: {},
          createdAt: m9Now,
          updatedAt: m9Now,
        },
      });
      await prisma.season.create({
        data: {
          id: m9SeasonId,
          federationId: m9FedId,
          number: 1,
          name: 'Temporada M9',
          status: 'active',
          launchMode: 'active_season',
          setupConfig: {},
          financesConfig: {},
          operationsConfig: {},
          draftConfig: {},
          createdAt: m9Now,
          updatedAt: m9Now,
        },
      });
      await prisma.club.createMany({
        data: [
          {
            id: m9ClubId,
            federationId: m9FedId,
            optClubIndex: 1,
            name: 'M9 United',
            abbreviation: 'M9U',
            primaryColor: '#112233',
            secondaryColor: '#AABBCC',
            isEconomyFrozen: false,
            version: 1,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
          {
            id: m9OtherClubId,
            federationId: m9FedId,
            optClubIndex: 2,
            name: 'M9 City',
            abbreviation: 'M9C',
            isEconomyFrozen: false,
            version: 1,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        ],
      });
      await prisma.federationMember.create({
        data: {
          id: m9MemberId,
          federationId: m9FedId,
          userId: m9OwnerId,
          role: 'owner',
          status: 'bound',
          clubId: m9ClubId,
          joinedAt: m9Now,
          updatedAt: m9Now,
        },
      });

      // 2. clubs CHECKs: cor hex inválida, version < 1, name vazio
      await expect(
        prisma.club.create({
          data: {
            id: `test-m9-bad-color-${m9Suffix}`,
            federationId: m9FedId,
            name: 'Bad Color FC',
            abbreviation: 'BCF',
            primaryColor: 'not-hex',
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/clubs_colors_hex_check/);

      await expect(
        prisma.club.create({
          data: {
            id: `test-m9-bad-ver-${m9Suffix}`,
            federationId: m9FedId,
            name: 'Bad Version FC',
            abbreviation: 'BVF',
            version: 0,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/clubs_version_positive_check/);

      await expect(
        prisma.club.create({
          data: {
            id: `test-m9-bad-name-${m9Suffix}`,
            federationId: m9FedId,
            name: '   ',
            abbreviation: 'BNF',
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/clubs_name_not_empty_check/);

      // 3. club_manager_tenures CHECKs: endedAt != null exige endReason != null + enums válidos
      await expect(
        prisma.clubManagerTenure.create({
          data: {
            id: `test-m9-ten-noreason-${m9Suffix}`,
            federationId: m9FedId,
            clubId: m9ClubId,
            memberId: m9MemberId,
            startedSeasonId: m9SeasonId,
            bindingOrigin: 'self_pick',
            startedAt: m9Now,
            endedAt: m9Now,
            endReason: null,
          },
        }),
      ).rejects.toThrow(/club_manager_tenures_lifecycle_check/);

      await expect(
        prisma.clubManagerTenure.create({
          data: {
            id: `test-m9-ten-bad-origin-${m9Suffix}`,
            federationId: m9FedId,
            clubId: m9ClubId,
            memberId: m9MemberId,
            startedSeasonId: m9SeasonId,
            bindingOrigin: 'invalid_origin',
            startedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/club_manager_tenures_binding_origin_check/);

      // 4. squad_game_plans CHECKs: starterPlayerIdsJson deve ter 11 itens e plansJson precisa conter plan_a/plan_b/plan_c
      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-m9-sgp-len-${m9Suffix}`,
            federationId: m9FedId,
            seasonId: m9SeasonId,
            clubId: m9ClubId,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: ['p1', 'p2'],
            setPiecesJson: {},
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {}, plan_c: {} },
            version: 1,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_starters_array_check/);

      await expect(
        prisma.squadGamePlan.create({
          data: {
            id: `test-m9-sgp-keys-${m9Suffix}`,
            federationId: m9FedId,
            seasonId: m9SeasonId,
            clubId: m9ClubId,
            activePlanId: 'plan_a',
            starterPlayerIdsJson: Array.from(
              { length: 11 },
              (_, i) => `p-${i}`,
            ),
            setPiecesJson: {},
            quickStrategiesJson: [0, 0, 0, 0],
            cbOverlapStarterIndex: 0,
            strategyAuto: false,
            plansJson: { plan_a: {}, plan_b: {} },
            version: 1,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/squad_game_plans_plans_object_check/);

      // 5. club_players CHECKs, partial unique index optSlotIndex e trigger <= 32 (SQD-ELE-01)
      const createdPlayers = Array.from({ length: 33 }, (_, idx) => ({
        id: `test-m9-p-${idx + 1}-${m9Suffix}`,
        federationId: m9FedId,
        optPlayerId: 100 + idx,
        name: `M9 Player ${idx + 1}`,
        shirtName: `M9P${idx + 1}`,
        originalClubName: 'M9 Base',
        nationality: 'Brazil',
        nationalityCode: 45,
        age: 23,
        preferredFoot: 'R',
        favouredSide: 'S',
        injuryTolerance: 'B',
        registeredPosition: idx === 0 ? 'GK' : 'CB',
        playablePositions: [idx === 0 ? 'GK' : 'CB'],
        basePlayablePositions: [idx === 0 ? 'GK' : 'CB'],
        attributes99: {},
        baseAttributes99: {},
        attributes8: {},
        baseAttributes8: {},
        specialSkills: [],
        baseSpecialSkills: [],
        overall: 75,
        baseOverall: 75,
        createdAt: m9Now,
        updatedAt: m9Now,
      }));
      await prisma.player.createMany({ data: createdPlayers });

      // 5a. isOnLoan=false com loanFromClubId preenchido -> violação club_players_loan_origin_required_check
      await expect(
        prisma.clubPlayer.create({
          data: {
            id: `test-m9-cp-loan-bad-${m9Suffix}`,
            federationId: m9FedId,
            seasonId: m9SeasonId,
            clubId: m9ClubId,
            playerId: createdPlayers[0].id,
            shirtNumber: 1,
            isOnLoan: false,
            loanFromClubId: m9OtherClubId,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/club_players_loan_origin_required_check/);

      // 5b. Partial unique index club_players_season_club_opt_slot_key bloqueia optSlotIndex duplicado não nulo, mas permite múltiplos NULL
      await prisma.clubPlayer.create({
        data: {
          id: `test-m9-cp-0-${m9Suffix}`,
          federationId: m9FedId,
          seasonId: m9SeasonId,
          clubId: m9ClubId,
          playerId: createdPlayers[0].id,
          shirtNumber: 1,
          optSlotIndex: 0,
          createdAt: m9Now,
          updatedAt: m9Now,
        },
      });
      await expect(
        prisma.clubPlayer.create({
          data: {
            id: `test-m9-cp-dup-slot-${m9Suffix}`,
            federationId: m9FedId,
            seasonId: m9SeasonId,
            clubId: m9ClubId,
            playerId: createdPlayers[1].id,
            shirtNumber: 2,
            optSlotIndex: 0,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Insere jogadores 2..32 (alguns com optSlotIndex = NULL para provar que NULL não colide) -> total 32 atletas permitido
      await prisma.clubPlayer.createMany({
        data: createdPlayers.slice(1, 32).map((p, idx) => ({
          id: `test-m9-cp-${idx + 1}-${m9Suffix}`,
          federationId: m9FedId,
          seasonId: m9SeasonId,
          clubId: m9ClubId,
          playerId: p.id,
          shirtNumber: idx + 2,
          optSlotIndex: idx < 28 ? idx + 1 : null,
          createdAt: m9Now,
          updatedAt: m9Now,
        })),
      });

      // 5c. 33º atleta no mesmo (seasonId, clubId) -> bloqueado pelo trigger SQD-ELE-01!
      await expect(
        prisma.clubPlayer.create({
          data: {
            id: `test-m9-cp-33-${m9Suffix}`,
            federationId: m9FedId,
            seasonId: m9SeasonId,
            clubId: m9ClubId,
            playerId: createdPlayers[32].id,
            shirtNumber: 33,
            optSlotIndex: null,
            createdAt: m9Now,
            updatedAt: m9Now,
          },
        }),
      ).rejects.toThrow(/SQD-ELE-01/);
    } finally {
      await cleanupSyntheticFederation(prisma, {
        federationId: m9FedId,
        userIds: [m9OwnerId],
      });
    }
  });

  it('CMP-STG-01 / CMP-STG-02 / CMP-FMT-01 / CMP-QLF-01 / FIN-CAP-01 / GAM-TRF-01 / IDN-DEL-01 (M10 / A17-12, A06-07): impõe integridade de stage_groups, stage_standings, knockout_rounds, knockout_ties, competition_participants e trophies', async () => {
    const s = randomUUID().slice(0, 8);
    const t0 = new Date('2027-01-02T12:00:00.000Z');
    const ownerA = `test-m10a-owner-${s}`;
    const ownerB = `test-m10a-ownerb-${s}`;
    const trophyHolder = `test-m10a-trfuser-${s}`;
    const fedA = `test-fed-m10a-${s}`;
    const fedB = `test-fed-m10b-${s}`;
    const seasonA = `test-m10a-season-${s}`;
    const seasonB = `test-m10b-season-${s}`;
    const clubA1 = `test-m10a-c1-${s}`;
    const clubA2 = `test-m10a-c2-${s}`;
    const clubA3 = `test-m10a-c3-${s}`;
    const clubB1 = `test-m10b-c1-${s}`;
    const memberA = `test-m10a-mem-${s}`;
    const playerA1 = `test-m10a-p1-${s}`;
    const playerB1 = `test-m10b-p1-${s}`;
    const leagueSeriesA = `test-m10a-ls-${s}`;
    const cupSeriesA = `test-m10a-cs-${s}`;
    const leagueCompA = `test-m10a-lc-${s}`;
    const cupCompA = `test-m10a-cc-${s}`;
    const leagueStageA = `test-m10a-stg-l-${s}`;
    const groupStageA = `test-m10a-stg-g-${s}`;
    const koStageA = `test-m10a-stg-k-${s}`;
    const qRuleA = `test-m10a-qrule-${s}`;

    try {
      await prisma.user.createMany({
        data: [
          {
            id: ownerA,
            name: 'M10A Owner',
            email: `m10a-${s}@constraints.test`,
            username: `m10a_${s}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: ownerB,
            name: 'M10B Owner',
            email: `m10b-${s}@constraints.test`,
            username: `m10b_${s}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: trophyHolder,
            name: 'M10 Trophy Holder Only',
            email: `m10trf-${s}@constraints.test`,
            username: `m10trf_${s}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.federation.createMany({
        data: [
          {
            id: fedA,
            ownerId: ownerA,
            name: `Fed M10A ${s}`,
            slug: `fed-m10a-${s}`,
            visibility: 'private',
            isPublic: false,
            status: 'closed',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            patchUsed: 'PES 6 Vanilla',
            currencySymbol: '€',
            currencyPreset: 'EUR',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: fedB,
            ownerId: ownerB,
            name: `Fed M10B ${s}`,
            slug: `fed-m10b-${s}`,
            visibility: 'private',
            isPublic: false,
            status: 'closed',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            patchUsed: 'PES 6 Vanilla',
            currencySymbol: '€',
            currencyPreset: 'EUR',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.season.createMany({
        data: [
          {
            id: seasonA,
            federationId: fedA,
            number: 1,
            name: 'Temporada 01',
            status: 'active',
            launchMode: 'active_season',
            rulesVersion: 1,
            setupConfig: {},
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: seasonB,
            federationId: fedB,
            number: 1,
            name: 'Temporada 01',
            status: 'active',
            launchMode: 'active_season',
            rulesVersion: 1,
            setupConfig: {},
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.club.createMany({
        data: [
          {
            id: clubA1,
            federationId: fedA,
            name: 'M10 Alpha',
            abbreviation: 'ALP',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubA2,
            federationId: fedA,
            name: 'M10 Beta',
            abbreviation: 'BET',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubA3,
            federationId: fedA,
            name: 'M10 Gamma',
            abbreviation: 'GAM',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubB1,
            federationId: fedB,
            name: 'M10 Other Tenant',
            abbreviation: 'OTH',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.federationMember.create({
        data: {
          id: memberA,
          federationId: fedA,
          userId: ownerA,
          role: 'owner',
          status: 'bound',
          clubId: clubA1,
          joinedAt: t0,
          updatedAt: t0,
        },
      });

      await prisma.player.createMany({
        data: [
          {
            id: playerA1,
            federationId: fedA,
            optPlayerId: 501,
            name: 'M10 Striker A',
            shirtName: 'STRIKA',
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 24,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            basePlayablePositions: ['CF'],
            overall: 82,
            baseOverall: 82,
            attributes99: {},
            baseAttributes99: {},
            attributes8: {},
            baseAttributes8: {},
            specialSkills: [],
            baseSpecialSkills: [],
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: playerB1,
            federationId: fedB,
            optPlayerId: 502,
            name: 'M10 Striker B',
            shirtName: 'STRIKB',
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 24,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            basePlayablePositions: ['CF'],
            overall: 80,
            baseOverall: 80,
            attributes99: {},
            baseAttributes99: {},
            attributes8: {},
            baseAttributes8: {},
            specialSkills: [],
            baseSpecialSkills: [],
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competitionSeries.createMany({
        data: [
          {
            id: leagueSeriesA,
            federationId: fedA,
            kind: 'league',
            name: 'Série A',
            acronym: 'SA',
            color: '#9cff93',
            divisionLevel: 1,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: cupSeriesA,
            federationId: fedA,
            kind: 'cup',
            category: 'main',
            name: 'Copa Legacy',
            acronym: 'CLG',
            color: '#60a5fa',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competition.createMany({
        data: [
          {
            id: leagueCompA,
            federationId: fedA,
            seasonId: seasonA,
            seriesId: leagueSeriesA,
            kind: 'league',
            name: 'Série A',
            acronym: 'SA',
            color: '#9cff93',
            divisionLevel: 1,
            clubsCount: 4,
            format: 'points',
            scheduleConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: cupCompA,
            federationId: fedA,
            seasonId: seasonA,
            seriesId: cupSeriesA,
            kind: 'cup',
            category: 'main',
            name: 'Copa Legacy',
            acronym: 'CLG',
            color: '#60a5fa',
            clubsCount: 4,
            format: 'groups_knockout',
            scheduleConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competitionStage.createMany({
        data: [
          {
            id: leagueStageA,
            federationId: fedA,
            competitionId: leagueCompA,
            order: 1,
            name: 'Turno Único',
            type: 'LEAGUE',
            status: 'active',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: groupStageA,
            federationId: fedA,
            competitionId: cupCompA,
            order: 1,
            name: 'Fase de Grupos',
            type: 'GROUP_STAGE',
            status: 'active',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: koStageA,
            federationId: fedA,
            competitionId: cupCompA,
            order: 2,
            name: 'Mata-Mata',
            type: 'KNOCKOUT',
            status: 'pending',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competitionQualificationRule.create({
        data: {
          id: qRuleA,
          federationId: fedA,
          targetCompetitionId: cupCompA,
          sourceCompetitionId: leagueCompA,
          sourceSeriesId: leagueSeriesA,
          sourceType: 'league_positions',
          positionFrom: 1,
          slotsCount: 4,
          entryStage: 'initial',
          targetStageOrder: 1,
          priority: 0,
          createdAt: t0,
        },
      });

      // 1. stage_groups: válido em GROUP_STAGE, proibido em LEAGUE/KNOCKOUT (CMP-STG-01)
      const groupAId = `test-m10a-grp-a-${s}`;
      await prisma.stageGroup.create({
        data: {
          id: groupAId,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: cupCompA,
          stageId: groupStageA,
          name: 'Grupo A',
          shortName: 'A',
          order: 1,
          createdAt: t0,
          updatedAt: t0,
        },
      });

      await expect(
        prisma.stageGroup.create({
          data: {
            id: `test-m10a-grp-bad-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: leagueCompA,
            stageId: leagueStageA,
            name: 'Grupo Inválido',
            shortName: 'X',
            order: 1,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/CMP-STG-01/);

      await expect(
        prisma.stageGroup.create({
          data: {
            id: `test-m10a-grp-ord-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: groupStageA,
            name: 'Grupo Zero',
            shortName: 'Z',
            order: 0,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/stage_groups_order_positive_check/);

      // 2. stage_standings: CMP-STG-01 (groupId null em LEAGUE, not null em GROUP_STAGE, proibido em KNOCKOUT)
      // + splits aritméticos + pointsDeduction (FIN-CAP-01) + isolamento cross-tenant
      await prisma.stageStanding.create({
        data: {
          id: `test-m10a-st-league-${s}`,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: leagueCompA,
          stageId: leagueStageA,
          groupId: null,
          clubId: clubA1,
          position: 1,
          previousRank: 2,
          played: 2,
          won: 1,
          drawn: 0,
          lost: 1,
          goalsFor: 3,
          goalsAgainst: 2,
          goalDifference: 1,
          points: -1, // 3 pts ganhos - 4 de dedução por teto salarial (FIN-CAP-01)
          pointsDeduction: 4,
          yellowCards: 2,
          secondYellowCards: 1,
          redCards: 0,
          homePlayed: 1,
          homeWon: 1,
          homeDrawn: 0,
          homeLost: 0,
          homeGoalsFor: 2,
          homeGoalsAgainst: 0,
          homePoints: 3,
          awayPlayed: 1,
          awayWon: 0,
          awayDrawn: 0,
          awayLost: 1,
          awayGoalsFor: 1,
          awayGoalsAgainst: 2,
          awayPoints: 0,
          createdAt: t0,
          updatedAt: t0,
        },
      });

      await prisma.stageStanding.create({
        data: {
          id: `test-m10a-st-group-${s}`,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: cupCompA,
          stageId: groupStageA,
          groupId: groupAId,
          clubId: clubA1,
          position: 1,
          createdAt: t0,
          updatedAt: t0,
        },
      });

      // GROUP_STAGE sem groupId -> bloqueado por CMP-STG-01
      await expect(
        prisma.stageStanding.create({
          data: {
            id: `test-m10a-st-grp-null-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: groupStageA,
            groupId: null,
            clubId: clubA2,
            position: 2,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/CMP-STG-01/);

      // KNOCKOUT em stage_standings -> bloqueado por CMP-STG-01
      await expect(
        prisma.stageStanding.create({
          data: {
            id: `test-m10a-st-ko-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            groupId: null,
            clubId: clubA2,
            position: 1,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/CMP-STG-01/);

      // Aritmética de splits inconsistente -> bloqueada (incluindo points != homePoints + awayPoints - pointsDeduction)
      await expect(
        prisma.stageStanding.create({
          data: {
            id: `test-m10a-st-math-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: leagueCompA,
            stageId: leagueStageA,
            groupId: null,
            clubId: clubA2,
            position: 2,
            played: 2,
            won: 1,
            drawn: 0,
            lost: 0,
            homePlayed: 1,
            homeWon: 1,
            homePoints: 3,
            points: 3,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/stage_standings_splits_math_check/);

      await expect(
        prisma.stageStanding.create({
          data: {
            id: `test-m10a-st-pts-drift-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: leagueCompA,
            stageId: leagueStageA,
            groupId: null,
            clubId: clubA2,
            position: 2,
            played: 1,
            won: 1,
            drawn: 0,
            lost: 0,
            homePlayed: 1,
            homeWon: 1,
            homePoints: 3,
            pointsDeduction: 0,
            points: 1, // 3 - 0 != 1 -> bloqueado!
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/stage_standings_splits_math_check/);

      // Mutação de competition_stages.type com filhos existentes -> bloqueada por trg_comp_stages_no_type_mutation
      await expect(
        prisma.competitionStage.update({
          where: { id: leagueStageA },
          data: { type: 'GROUP_STAGE' },
        }),
      ).rejects.toThrow(/CMP-STG-01/);

      // Cross-tenant clubId -> rejeitado por FK composta multi-tenant (PLT-TEN-01)
      await expect(
        prisma.stageStanding.create({
          data: {
            id: `test-m10a-st-xten-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: leagueCompA,
            stageId: leagueStageA,
            groupId: null,
            clubId: clubB1,
            position: 3,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/stage_standings_tenant_club_fkey/);

      // 3. knockout_rounds & knockout_ties (CMP-FMT-01, MAT-WO-01)
      const sfRoundId = `test-m10a-kr-sf-${s}`;
      const thirdRoundId = `test-m10a-kr-3rd-${s}`;
      const finalRoundId = `test-m10a-kr-fin-${s}`;

      await prisma.knockoutRound.createMany({
        data: [
          {
            id: sfRoundId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            name: 'Semifinais',
            shortName: 'SF',
            roundOrder: 1,
            roundType: 'regular',
            legsFormat: 'two_legs',
            isThirdPlace: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: thirdRoundId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            name: 'Disputa de 3º Lugar',
            shortName: '3º',
            roundOrder: 2,
            roundType: 'third_place',
            legsFormat: 'single_leg',
            isThirdPlace: true,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: finalRoundId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            name: 'Final',
            shortName: 'FIN',
            roundOrder: 3,
            roundType: 'final',
            legsFormat: 'single_leg',
            isThirdPlace: false,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // knockout_round em LEAGUE -> bloqueado
      await expect(
        prisma.knockoutRound.create({
          data: {
            id: `test-m10a-kr-badstg-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: leagueCompA,
            stageId: leagueStageA,
            name: 'Final Inválida',
            shortName: 'FIN',
            roundOrder: 1,
            roundType: 'final',
            legsFormat: 'single_leg',
            isThirdPlace: false,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/CMP-FMT-01/);

      // 2ª Final no mesmo stage -> bloqueada por ko_rounds_single_final_key
      await expect(
        prisma.knockoutRound.create({
          data: {
            id: `test-m10a-kr-fin2-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            name: 'Final Duplicada',
            shortName: 'FIN2',
            roundOrder: 4,
            roundType: 'final',
            legsFormat: 'single_leg',
            isThirdPlace: false,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // isThirdPlace inconsistente -> bloqueado
      await expect(
        prisma.knockoutRound.create({
          data: {
            id: `test-m10a-kr-3bad-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            name: 'Regular Falso 3º',
            shortName: 'REG',
            roundOrder: 5,
            roundType: 'regular',
            legsFormat: 'single_leg',
            isThirdPlace: true,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/ko_rounds_third_place_sync_check/);

      // knockout_ties: final, 3rd place, semi com nextTie + loserNextTie + admin_decision + BYE
      const finalTieId = `test-m10a-tie-fin-${s}`;
      const thirdTieId = `test-m10a-tie-3rd-${s}`;
      const sf1TieId = `test-m10a-tie-sf1-${s}`;
      const byeTieId = `test-m10a-tie-bye-${s}`;

      await prisma.knockoutTie.createMany({
        data: [
          {
            id: finalTieId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: finalRoundId,
            tieCode: 'FIN',
            slotOrder: 1,
            status: 'tbd',
            homeSeedLabel: 'Vencedor SF1',
            awaySeedLabel: 'Vencedor SF2',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: thirdTieId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: thirdRoundId,
            tieCode: '3RD',
            slotOrder: 1,
            status: 'tbd',
            homeSeedLabel: 'Perdedor SF1',
            awaySeedLabel: 'Perdedor SF2',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: sf1TieId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: sfRoundId,
            tieCode: 'SF1',
            slotOrder: 1,
            status: 'finished',
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeSeedLabel: '1º A',
            awaySeedLabel: '2º B',
            nextTieId: finalTieId,
            nextTieSlot: 'home',
            loserNextTieId: thirdTieId,
            loserNextTieSlot: 'home',
            winnerClubId: clubA1,
            loserClubId: clubA2,
            decidedBy: 'admin_decision',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: byeTieId,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: sfRoundId,
            tieCode: 'SF2',
            slotOrder: 2,
            status: 'finished',
            isBye: true,
            homeClubId: clubA3,
            awayClubId: null,
            homeSeedLabel: 'Seed #1',
            awaySeedLabel: 'BYE',
            nextTieId: finalTieId,
            nextTieSlot: 'away',
            winnerClubId: clubA3,
            loserClubId: null,
            decidedBy: 'bye',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // Prova de 3VL SQL: BYE com awayClubId=NULL não pode aceitar winnerClubId estranho (clubA2 != clubA3)!
      await expect(
        prisma.knockoutTie.create({
          data: {
            id: `test-m10a-tie-3vl-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: sfRoundId,
            tieCode: 'SF3',
            slotOrder: 3,
            status: 'finished',
            isBye: true,
            homeClubId: clubA3,
            awayClubId: null,
            homeSeedLabel: 'Seed #2',
            awaySeedLabel: 'BYE',
            winnerClubId: clubA2,
            decidedBy: 'bye',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/ko_ties_outcome_clubs_member_check/);

      // Empate nos pênaltis em knockout_ties -> rejeitado
      await expect(
        prisma.knockoutTie.create({
          data: {
            id: `test-m10a-tie-pen-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: sfRoundId,
            tieCode: 'SF4',
            slotOrder: 4,
            status: 'finished',
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeSeedLabel: '1º A',
            awaySeedLabel: '2º B',
            penaltiesHome: 4,
            penaltiesAway: 4,
            winnerClubId: clubA1,
            loserClubId: clubA2,
            decidedBy: 'penalties',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/ko_ties_scores_bounds_check/);

      // decidedBy = 'penalties' sem placar de pênaltis -> rejeitado
      await expect(
        prisma.knockoutTie.create({
          data: {
            id: `test-m10a-tie-pen-null-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            stageId: koStageA,
            roundId: sfRoundId,
            tieCode: 'SF5',
            slotOrder: 5,
            status: 'finished',
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeSeedLabel: '1º A',
            awaySeedLabel: '2º B',
            penaltiesHome: null,
            penaltiesAway: null,
            winnerClubId: clubA1,
            loserClubId: clubA2,
            decidedBy: 'penalties',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/ko_ties_scores_bounds_check/);

      // 4. competition_participants + PG 15+ ON DELETE SET NULL ("qualificationRuleId")
      const part1Id = `test-m10a-part1-${s}`;
      const part2Id = `test-m10a-part2-${s}`;
      await prisma.competitionParticipant.createMany({
        data: [
          {
            id: part1Id,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            clubId: clubA1,
            qualificationRuleId: qRuleA,
            originType: 'qualification_rule',
            originPosition: 1,
            manualOrder: 1,
            seedRank: 1,
            entryStage: 'initial',
            confirmedByUserId: ownerA,
            confirmedAt: t0,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: part2Id,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            clubId: clubA2,
            originType: 'contingency_random',
            manualOrder: null,
            seedRank: null,
            entryStage: 'knockout_bye',
            drawSeed: 'seed-audit-01',
            confirmedAt: t0,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // Duplicidade de manualOrder não-nulo -> P2002 (comp_part_manual_order_key)
      await expect(
        prisma.competitionParticipant.create({
          data: {
            id: `test-m10a-part-dupord-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cupCompA,
            clubId: clubA3,
            originType: 'manual_invite',
            manualOrder: 1,
            entryStage: 'initial',
            confirmedAt: t0,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Deletar a regra de qualificação seta apenas qualificationRuleId=NULL mantendo federationId/competitionId intactos!
      await prisma.competitionQualificationRule.delete({
        where: { id: qRuleA },
      });
      const partAfterRuleDelete =
        await prisma.competitionParticipant.findUniqueOrThrow({
          where: { id: part1Id },
        });
      expect(partAfterRuleDelete.qualificationRuleId).toBeNull();
      expect(partAfterRuleDelete.federationId).toBe(fedA);

      // 5. trophies (GAM-TRF-01, IDN-DEL-01) — usa usuário dedicado para isolar exatamente trophies_userId_fkey
      await prisma.trophy.create({
        data: {
          id: `test-m10a-trf-1-${s}`,
          federationId: fedA,
          seasonId: seasonA,
          competitionSeriesId: cupSeriesA,
          competitionId: cupCompA,
          clubId: clubA1,
          managerMemberId: memberA,
          userId: trophyHolder,
          playerId: playerA1,
          category: 'highest_avg_rating',
          title: 'Maior Nota Média — Copa Legacy T1',
          snapshotMeta: { avgRating: 8.15 },
          awardedAt: t0,
          createdAt: t0,
        },
      });

      // Troféu sem nenhum destinatário -> bloqueado
      await expect(
        prisma.trophy.create({
          data: {
            id: `test-m10a-trf-norec-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            category: 'champion',
            title: 'Sem Destinatário',
            awardedAt: t0,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/trophies_recipient_present_check/);

      // Troféu com playerId de outra federação -> bloqueado por PLT-TEN-01
      await expect(
        prisma.trophy.create({
          data: {
            id: `test-m10a-trf-xten-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            playerId: playerB1,
            category: 'mvp',
            title: 'Cross Tenant MVP',
            awardedAt: t0,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/trophies_tenant_player_fkey/);

      // IDN-DEL-01: User referenciado exclusivamente em trophies não pode sofrer DELETE físico (trophies_userId_fkey)
      await expect(
        prisma.user.delete({ where: { id: trophyHolder } }),
      ).rejects.toThrow(/trophies_userId_fkey/);
    } finally {
      await cleanupSyntheticFederation(prisma, {
        federationId: fedA,
        userIds: [],
      });
      await cleanupSyntheticFederation(prisma, {
        federationId: fedB,
        userIds: [ownerA, ownerB, trophyHolder],
      });
    }
  });

  it('MAT-PRZ-01 / CMP-STG-02 / MAT-RPT-01 / MAT-EVT-01 / MAT-WO-01 / MAT-DIS-01 / MAT-AUT-01 / PLT-TEN-01 (M10 / A07-11, A09-06, A18-12): impõe constraints, índices parciais, FKs multi-tenant e triggers append-only em rodadas, partidas, provas, eventos, notas, conflitos, suspensões e telemetria IA', async () => {
    const s = randomUUID().slice(0, 8);
    const t0 = new Date('2027-01-02T14:00:00.000Z');
    const t1 = new Date('2027-01-03T14:00:00.000Z');
    const t2 = new Date('2027-01-03T20:00:00.000Z');
    const t3 = new Date('2027-01-04T20:00:00.000Z');
    const shaA = 'a'.repeat(64);
    const shaB = 'b'.repeat(64);

    const ownerA = `test-m10b-owner-${s}`;
    const ownerB = `test-m10b-ownerb-${s}`;
    const fedA = `test-fed-m10r-a-${s}`;
    const fedB = `test-fed-m10r-b-${s}`;
    const seasonA = `test-m10r-s-a-${s}`;
    const seasonB = `test-m10r-s-b-${s}`;
    const clubA1 = `test-m10r-ca1-${s}`;
    const clubA2 = `test-m10r-ca2-${s}`;
    const clubB1 = `test-m10r-cb1-${s}`;
    const clubB2 = `test-m10r-cb2-${s}`;
    const playerA1 = `test-m10r-pa1-${s}`;
    const playerA2 = `test-m10r-pa2-${s}`;
    const playerB1 = `test-m10r-pb1-${s}`;
    const lSeriesA = `test-m10r-lsa-${s}`;
    const cSeriesA = `test-m10r-csa-${s}`;
    const lSeriesB = `test-m10r-lsb-${s}`;
    const lCompA = `test-m10r-lca-${s}`;
    const cCompA = `test-m10r-cca-${s}`;
    const lCompB = `test-m10r-lcb-${s}`;
    const lStageA = `test-m10r-stgl-a-${s}`;
    const kStageA = `test-m10r-stgk-a-${s}`;
    const lStageB = `test-m10r-stgl-b-${s}`;
    const koRoundA = `test-m10r-kor-${s}`;
    const koTieA = `test-m10r-kot-${s}`;

    try {
      await prisma.user.createMany({
        data: [
          {
            id: ownerA,
            name: 'M10 Match Owner A',
            email: `m10r-a-${s}@constraints.test`,
            username: `m10ra_${s}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: ownerB,
            name: 'M10 Match Owner B',
            email: `m10r-b-${s}@constraints.test`,
            username: `m10rb_${s}`,
            role: 'USER',
            status: 'ACTIVE',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.federation.createMany({
        data: [
          {
            id: fedA,
            ownerId: ownerA,
            name: `Fed M10R A ${s}`,
            slug: `fed-m10r-a-${s}`,
            visibility: 'private',
            isPublic: false,
            status: 'closed',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            patchUsed: 'PES 6 Vanilla',
            currencySymbol: '€',
            currencyPreset: 'EUR',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: fedB,
            ownerId: ownerB,
            name: `Fed M10R B ${s}`,
            slug: `fed-m10r-b-${s}`,
            visibility: 'private',
            isPublic: false,
            status: 'closed',
            clubAssignmentMode: 'self_pick',
            clubAssignmentPolicy: {},
            patchUsed: 'PES 6 Vanilla',
            currencySymbol: '€',
            currencyPreset: 'EUR',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.season.createMany({
        data: [
          {
            id: seasonA,
            federationId: fedA,
            number: 1,
            name: 'Temporada 01',
            status: 'active',
            launchMode: 'active_season',
            rulesVersion: 1,
            setupConfig: {},
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: seasonB,
            federationId: fedB,
            number: 1,
            name: 'Temporada 01',
            status: 'active',
            launchMode: 'active_season',
            rulesVersion: 1,
            setupConfig: {},
            financesConfig: {},
            operationsConfig: {},
            draftConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.club.createMany({
        data: [
          {
            id: clubA1,
            federationId: fedA,
            name: 'Home A',
            abbreviation: 'HMA',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubA2,
            federationId: fedA,
            name: 'Away A',
            abbreviation: 'AWA',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubB1,
            federationId: fedB,
            name: 'Home B',
            abbreviation: 'HMB',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: clubB2,
            federationId: fedB,
            name: 'Away B',
            abbreviation: 'AWB',
            isEconomyFrozen: false,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.player.createMany({
        data: [
          {
            id: playerA1,
            federationId: fedA,
            optPlayerId: 601,
            name: 'Scorer A1',
            shirtName: 'SCOR1',
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 25,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            basePlayablePositions: ['CF'],
            overall: 85,
            baseOverall: 85,
            attributes99: {},
            baseAttributes99: {},
            attributes8: {},
            baseAttributes8: {},
            specialSkills: [],
            baseSpecialSkills: [],
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: playerA2,
            federationId: fedA,
            optPlayerId: 602,
            name: 'Assist A2',
            shirtName: 'ASST2',
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 22,
            preferredFoot: 'L',
            favouredSide: 'S',
            injuryTolerance: 'A',
            registeredPosition: 'AM',
            playablePositions: ['AM'],
            basePlayablePositions: ['AM'],
            overall: 81,
            baseOverall: 81,
            attributes99: {},
            baseAttributes99: {},
            attributes8: {},
            baseAttributes8: {},
            specialSkills: [],
            baseSpecialSkills: [],
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: playerB1,
            federationId: fedB,
            optPlayerId: 603,
            name: 'Tenant B Player',
            shirtName: 'TENB1',
            nationality: 'Brazil',
            nationalityCode: 45,
            age: 23,
            preferredFoot: 'R',
            favouredSide: 'S',
            injuryTolerance: 'B',
            registeredPosition: 'CF',
            playablePositions: ['CF'],
            basePlayablePositions: ['CF'],
            overall: 79,
            baseOverall: 79,
            attributes99: {},
            baseAttributes99: {},
            attributes8: {},
            baseAttributes8: {},
            specialSkills: [],
            baseSpecialSkills: [],
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competitionSeries.createMany({
        data: [
          {
            id: lSeriesA,
            federationId: fedA,
            kind: 'league',
            name: 'Série A',
            acronym: 'SA',
            color: '#9cff93',
            divisionLevel: 1,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: cSeriesA,
            federationId: fedA,
            kind: 'cup',
            category: 'supercup',
            name: 'Supercopa',
            acronym: 'SUP',
            color: '#f59e0b',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: lSeriesB,
            federationId: fedB,
            kind: 'league',
            name: 'Série A B',
            acronym: 'SB',
            color: '#9cff93',
            divisionLevel: 1,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competition.createMany({
        data: [
          {
            id: lCompA,
            federationId: fedA,
            seasonId: seasonA,
            seriesId: lSeriesA,
            kind: 'league',
            name: 'Série A',
            acronym: 'SA',
            color: '#9cff93',
            divisionLevel: 1,
            clubsCount: 4,
            format: 'points',
            scheduleConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: cCompA,
            federationId: fedA,
            seasonId: seasonA,
            seriesId: cSeriesA,
            kind: 'cup',
            category: 'supercup',
            name: 'Supercopa',
            acronym: 'SUP',
            color: '#f59e0b',
            clubsCount: 2,
            format: 'knockout',
            scheduleConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: lCompB,
            federationId: fedB,
            seasonId: seasonB,
            seriesId: lSeriesB,
            kind: 'league',
            name: 'Série A B',
            acronym: 'SB',
            color: '#9cff93',
            divisionLevel: 1,
            clubsCount: 4,
            format: 'points',
            scheduleConfig: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.competitionStage.createMany({
        data: [
          {
            id: lStageA,
            federationId: fedA,
            competitionId: lCompA,
            order: 1,
            name: 'Pontos Corridos',
            type: 'LEAGUE',
            status: 'active',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: kStageA,
            federationId: fedA,
            competitionId: cCompA,
            order: 1,
            name: 'Final Única',
            type: 'KNOCKOUT',
            status: 'active',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: lStageB,
            federationId: fedB,
            competitionId: lCompB,
            order: 1,
            name: 'Pontos Corridos B',
            type: 'LEAGUE',
            status: 'active',
            config: {},
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await prisma.knockoutRound.create({
        data: {
          id: koRoundA,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: cCompA,
          stageId: kStageA,
          name: 'Final',
          shortName: 'FIN',
          roundOrder: 1,
          roundType: 'final',
          legsFormat: 'single_leg',
          isThirdPlace: false,
          createdAt: t0,
          updatedAt: t0,
        },
      });

      await prisma.knockoutTie.create({
        data: {
          id: koTieA,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: cCompA,
          stageId: kStageA,
          roundId: koRoundA,
          tieCode: 'FIN',
          slotOrder: 1,
          status: 'scheduled',
          homeClubId: clubA1,
          awayClubId: clubA2,
          homeSeedLabel: 'Campeão Liga',
          awaySeedLabel: 'Campeão Copa',
          createdAt: t0,
          updatedAt: t0,
        },
      });

      // 1. competition_rounds (MAT-PRZ-01): timeline válida + rejeições de borda
      const round1Id = `test-m10r-rnd1-${s}`;
      const round2Id = `test-m10r-rnd2-${s}`;
      await prisma.competitionRound.createMany({
        data: [
          {
            id: round1Id,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            roundNumber: 1,
            label: 'Rodada 1',
            opensAt: t0,
            closesAt: t1,
            graceEndsAt: t2,
            extendedClosesAt: t3,
            status: 'extended',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: round2Id,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            roundNumber: 2,
            label: 'Rodada 2 (Manual)',
            opensAt: t0,
            closesAt: null,
            status: 'open',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      await expect(
        prisma.competitionRound.create({
          data: {
            id: `test-m10r-rnd-badext-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            roundNumber: 3,
            label: 'Rodada 3',
            opensAt: t0,
            closesAt: t1,
            status: 'extended',
            extendedClosesAt: null,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/comp_rounds_timeline_check/);

      await expect(
        prisma.competitionRound.create({
          data: {
            id: `test-m10r-rnd-badclose-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            roundNumber: 4,
            label: 'Rodada 4',
            opensAt: t1,
            closesAt: t0,
            status: 'open',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/comp_rounds_timeline_check/);

      // status = 'grace' exige closesAt e graceEndsAt preenchidos (MAT-PRZ-01)
      await expect(
        prisma.competitionRound.create({
          data: {
            id: `test-m10r-rnd-badgrace-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            roundNumber: 5,
            label: 'Rodada 5',
            opensAt: t0,
            closesAt: null,
            graceEndsAt: null,
            status: 'grace',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/comp_rounds_timeline_check/);

      // 2. matches (CMP-STG-02, MAT-WO-01): liga + mata-mata + validações + PG 15+ SET NULL round
      const leagueMatchA = `test-m10r-ml-a-${s}`;
      const koMatchA = `test-m10r-mk-a-${s}`;
      const leagueMatchB = `test-m10r-ml-b-${s}`;

      await prisma.match.createMany({
        data: [
          {
            id: leagueMatchA,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            competitionRoundId: round2Id,
            roundNumber: 2,
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeScore: 2,
            awayScore: 1,
            outcomeKind: 'normal',
            status: 'confirmed',
            registrationMethod: 'ai_image',
            scheduleStatus: 'agreed',
            scheduledAt: t1,
            proposedByClubId: clubA1,
            confirmedAt: t1,
            motmPlayerId: playerA1,
            technicalStatsJson: { possessionHome: 55, cornersHome: 6 },
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: koMatchA,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cCompA,
            stageId: kStageA,
            knockoutTieId: koTieA,
            legNumber: 1,
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeScore: 1,
            awayScore: 1,
            penaltiesHome: 5,
            penaltiesAway: 4,
            outcomeKind: 'penalties',
            status: 'confirmed',
            confirmedAt: t1,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: leagueMatchB,
            federationId: fedB,
            seasonId: seasonB,
            competitionId: lCompB,
            stageId: lStageB,
            roundNumber: 1,
            homeClubId: clubB1,
            awayClubId: clubB2,
            status: 'scheduled',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // Deletar round2Id preserva leagueMatchA com competitionRoundId=NULL (PG 15+ ON DELETE SET NULL)
      await prisma.competitionRound.delete({ where: { id: round2Id } });
      const matchAfterRoundDelete = await prisma.match.findUniqueOrThrow({
        where: { id: leagueMatchA },
      });
      expect(matchAfterRoundDelete.competitionRoundId).toBeNull();
      expect(matchAfterRoundDelete.federationId).toBe(fedA);

      // homeClubId = awayClubId -> rejeitado
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-same-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            homeClubId: clubA1,
            awayClubId: clubA1,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_distinct_clubs_check/);

      // MAT-WO-01: wo_double proibido em KNOCKOUT
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-kowod-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cCompA,
            stageId: kStageA,
            knockoutTieId: koTieA,
            legNumber: 2,
            homeClubId: clubA2,
            awayClubId: clubA1,
            outcomeKind: 'wo_double',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_no_ko_wo_double_check|MAT-WO-01/);

      // CMP-STG-02: partida em KNOCKOUT sem knockoutTieId -> bloqueada pelo trigger
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-kotienull-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cCompA,
            stageId: kStageA,
            knockoutTieId: null,
            homeClubId: clubA1,
            awayClubId: clubA2,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/CMP-STG-02/);

      // CMP-STG-02 [3VL SQL]: knockoutTieId preenchido com legNumber = NULL -> bloqueado por matches_stage_context_check
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-kolegnull-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cCompA,
            stageId: kStageA,
            knockoutTieId: koTieA,
            legNumber: null,
            homeClubId: clubA1,
            awayClubId: clubA2,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_stage_context_check/);

      // A18-08: extra_time/penalties proibidos fora de KNOCKOUT (em LEAGUE)
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-lpen-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeScore: 1,
            awayScore: 1,
            penaltiesHome: 5,
            penaltiesAway: 4,
            outcomeKind: 'penalties',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_scores_bounds_check/);

      // confirmedAt preenchido em status != 'confirmed' -> bloqueado por matches_confirmed_lifecycle_check
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-badconf-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            homeClubId: clubA1,
            awayClubId: clubA2,
            status: 'scheduled',
            confirmedAt: t1,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_confirmed_lifecycle_check/);

      // Parcial unique (knockoutTieId, legNumber=1) duplicado -> P2002
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-dupleg-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: cCompA,
            stageId: kStageA,
            knockoutTieId: koTieA,
            legNumber: 1,
            homeClubId: clubA1,
            awayClubId: clubA2,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Placar fora de 0..30 -> rejeitado
      await expect(
        prisma.match.create({
          data: {
            id: `test-m10r-m-score31-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            stageId: lStageA,
            homeClubId: clubA1,
            awayClubId: clubA2,
            homeScore: 31,
            awayScore: 0,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matches_scores_bounds_check/);

      // 3. match_reports: idempotencyKey escopada por tenant (PLT-TEN-01) + 1 complement por partida (MAT-RPT-01)
      const sharedIdempKey = `idem-match-report-${s}`;
      const repHomeA = `test-m10r-reph-a-${s}`;
      const repAwayA = `test-m10r-repa-a-${s}`;
      const repCompA = `test-m10r-repc-a-${s}`;

      await prisma.matchReport.createMany({
        data: [
          {
            id: repHomeA,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            submittedByUserId: ownerA,
            submittedByClubId: clubA1,
            reportRole: 'primary',
            homeScore: 2,
            awayScore: 1,
            method: 'ai_image',
            idempotencyKey: sharedIdempKey,
            submittedAt: t0,
            createdAt: t0,
          },
          {
            id: repAwayA,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            submittedByUserId: ownerA,
            submittedByClubId: clubA2,
            reportRole: 'counter',
            homeScore: 1,
            awayScore: 1,
            method: 'manual',
            idempotencyKey: `${sharedIdempKey}-away`,
            submittedAt: t1,
            createdAt: t1,
          },
          {
            id: repCompA,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            submittedByUserId: ownerA,
            submittedByClubId: clubA2,
            reportRole: 'complement',
            homeScore: 2,
            awayScore: 1,
            method: 'ai_image',
            idempotencyKey: `${sharedIdempKey}-comp`,
            submittedAt: t1,
            createdAt: t1,
          },
          // Mesma idempotencyKey em OUTRA federação (fedB) -> PERMITIDO (escopo por tenant!)
          {
            id: `test-m10r-rep-b-${s}`,
            federationId: fedB,
            seasonId: seasonB,
            matchId: leagueMatchB,
            submittedByUserId: ownerB,
            submittedByClubId: clubB1,
            reportRole: 'primary',
            homeScore: 0,
            awayScore: 0,
            method: 'manual',
            idempotencyKey: sharedIdempKey,
            submittedAt: t0,
            createdAt: t0,
          },
        ],
      });

      // Mesma idempotencyKey na mesma federação (fedA) -> P2002
      await expect(
        prisma.matchReport.create({
          data: {
            id: `test-m10r-rep-dupidem-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: koMatchA,
            submittedByUserId: ownerA,
            reportRole: 'primary',
            homeScore: 1,
            awayScore: 0,
            method: 'manual',
            idempotencyKey: sharedIdempKey,
            submittedAt: t0,
            createdAt: t0,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 2º complement na mesma partida -> P2002 (mrep_single_complement_per_match_key)
      await expect(
        prisma.matchReport.create({
          data: {
            id: `test-m10r-rep-dupcomp-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            submittedByUserId: ownerA,
            reportRole: 'complement',
            homeScore: 2,
            awayScore: 1,
            method: 'manual',
            idempotencyKey: `${sharedIdempKey}-comp2`,
            submittedAt: t2,
            createdAt: t2,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // MAT-WO-01 [3VL SQL]: isWalkoverRequest=true exige walkoverWinnerSide preenchido; false exige NULL
      await expect(
        prisma.matchReport.create({
          data: {
            id: `test-m10r-rep-wonull-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: koMatchA,
            submittedByUserId: ownerA,
            reportRole: 'primary',
            homeScore: 3,
            awayScore: 0,
            isWalkoverRequest: true,
            walkoverWinnerSide: null,
            method: 'manual',
            idempotencyKey: `${sharedIdempKey}-wonull`,
            submittedAt: t2,
            createdAt: t2,
          },
        }),
      ).rejects.toThrow(/mrep_wo_consistency_check/);

      await expect(
        prisma.matchReport.create({
          data: {
            id: `test-m10r-rep-wobadside-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: koMatchA,
            submittedByUserId: ownerA,
            reportRole: 'primary',
            homeScore: 3,
            awayScore: 0,
            isWalkoverRequest: false,
            walkoverWinnerSide: 'home',
            method: 'manual',
            idempotencyKey: `${sharedIdempKey}-wobadside`,
            submittedAt: t2,
            createdAt: t2,
          },
        }),
      ).rejects.toThrow(/mrep_wo_consistency_check/);

      // 4. match_report_attachments: ciclo pending/linked + 7 telas PES 6
      await prisma.matchReportAttachment.createMany({
        data: [
          {
            id: `test-m10r-att-pend-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            reportId: null,
            uploadedByUserId: ownerA,
            status: 'pending',
            screenType: 'own_goal_events',
            classifiedBy: 'ai',
            storageKey: `proofs/${fedA}/pending.webp`,
            mimeType: 'image/webp',
            sizeBytes: 120_000,
            sha256: shaA,
            expiresAt: t1,
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: `test-m10r-att-link-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            reportId: repHomeA,
            uploadedByUserId: ownerA,
            status: 'linked',
            screenType: 'match_details',
            classifiedBy: 'manual',
            storageKey: `proofs/${fedA}/linked.webp`,
            mimeType: 'image/webp',
            sizeBytes: 150_000,
            sha256: shaB,
            expiresAt: null,
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // pending sem expiresAt -> bloqueado
      await expect(
        prisma.matchReportAttachment.create({
          data: {
            id: `test-m10r-att-bad1-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            reportId: null,
            uploadedByUserId: ownerA,
            status: 'pending',
            screenType: 'assists',
            classifiedBy: 'ai',
            storageKey: 'proofs/bad.webp',
            mimeType: 'image/webp',
            sizeBytes: 1024,
            sha256: shaA,
            expiresAt: null,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matt_status_lifecycle_check/);

      // screenType='auto' (proibido em 8C-2) -> rejeitado
      await expect(
        prisma.matchReportAttachment.create({
          data: {
            id: `test-m10r-att-bad2-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            reportId: repHomeA,
            uploadedByUserId: ownerA,
            status: 'linked',
            screenType: 'auto',
            classifiedBy: 'ai',
            storageKey: 'proofs/bad2.webp',
            mimeType: 'image/webp',
            sizeBytes: 1024,
            sha256: shaA,
            expiresAt: null,
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/matt_screen_type_check/);

      // 5. match_events (MAT-EVT-01, A09-06, T04-09)
      const secondYellowEvtId = `test-m10r-evt-2y-${s}`;
      await prisma.matchEvent.createMany({
        data: [
          {
            id: `test-m10r-evt-g1-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: playerA1,
            relatedPlayerId: playerA2,
            type: 'goal',
            goalStyle: 'free_kick',
            minute: 45,
            createdAt: t0,
          },
          {
            id: `test-m10r-evt-og-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: null, // permitido exclusivamente em own_goal (MAT-EVT-01)
            type: 'own_goal',
            minute: null,
            createdAt: t0,
          },
          {
            id: secondYellowEvtId,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA2,
            playerId: playerA2,
            type: 'second_yellow',
            minute: 88,
            createdAt: t0,
          },
        ],
      });

      // playerId=null em 'goal' -> bloqueado por MAT-EVT-01
      await expect(
        prisma.matchEvent.create({
          data: {
            id: `test-m10r-evt-badnull-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: null,
            type: 'goal',
            minute: 10,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/mevt_player_required_except_og_check/);

      // Assistência em gol de pênalti -> bloqueada por T04-09
      await expect(
        prisma.matchEvent.create({
          data: {
            id: `test-m10r-evt-badpen-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: playerA1,
            relatedPlayerId: playerA2,
            type: 'goal',
            goalStyle: 'penalty',
            minute: 55,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/mevt_assist_eligibility_check/);

      // Minuto 121 -> fora de 1..120
      await expect(
        prisma.matchEvent.create({
          data: {
            id: `test-m10r-evt-min121-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: playerA1,
            type: 'yellow',
            minute: 121,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/mevt_minute_bounds_check/);

      // 6. match_player_appearances: rating 1.0..10.0 sem passo 0.5 + unicidade MOTM + 12 posições PES 6
      await prisma.matchPlayerAppearance.createMany({
        data: [
          {
            id: `test-m10r-app-1-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: playerA1,
            isStarter: true,
            participated: true,
            playedPosition: 'CF',
            rating: '6.30', // passo diferente de 0.5 explicitamente permitido no banco (8A)
            isMotm: true,
            source: 'ai',
            createdAt: t0,
            updatedAt: t0,
          },
          {
            id: `test-m10r-app-2-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA2,
            playerId: playerA2,
            isStarter: false,
            participated: true,
            playedPosition: 'AM',
            rating: null, // "-" aceito como NULL
            isMotm: false,
            source: 'manual',
            createdAt: t0,
            updatedAt: t0,
          },
        ],
      });

      // Nota 0.99 e 10.01 -> rejeitadas
      await expect(
        prisma.matchPlayerAppearance.create({
          data: {
            id: `test-m10r-app-low-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: koMatchA,
            clubId: clubA1,
            playerId: playerA1,
            participated: true,
            rating: '0.99',
            source: 'manual',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/mapp_rating_bounds_check/);

      await expect(
        prisma.matchPlayerAppearance.create({
          data: {
            id: `test-m10r-app-high-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: koMatchA,
            clubId: clubA1,
            playerId: playerA1,
            participated: true,
            rating: '10.01',
            source: 'manual',
            createdAt: t0,
            updatedAt: t0,
          },
        }),
      ).rejects.toThrow(/mapp_rating_bounds_check/);

      // 2º MOTM na mesma partida -> P2002 (mapp_single_motm_per_match_key)
      await expect(
        prisma.matchPlayerAppearance.update({
          where: { id: `test-m10r-app-2-${s}` },
          data: { isMotm: true },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // 7. match_conflicts + evidence_requests + conflict_attachments
      const conflictId = `test-m10r-cnf-1-${s}`;
      const evReqId = `test-m10r-evreq-1-${s}`;
      const cnfAttId = `test-m10r-cnfatt-1-${s}`;

      await prisma.matchConflict.create({
        data: {
          id: conflictId,
          federationId: fedA,
          seasonId: seasonA,
          matchId: leagueMatchA,
          scope: 'layer1',
          homeReportId: repHomeA,
          awayReportId: repAwayA,
          openedByUserId: ownerA,
          openedByClubId: clubA2,
          reason: 'Divergência de placar',
          discrepanciesJson: ['homeScore'],
          status: 'open',
          openedAt: t1,
          createdAt: t1,
          updatedAt: t1,
        },
      });

      // 2º conflito aberto simultâneo na mesma partida -> P2002
      await expect(
        prisma.matchConflict.create({
          data: {
            id: `test-m10r-cnf-dup-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            scope: 'layer2',
            openedByUserId: ownerA,
            status: 'open',
            openedAt: t1,
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      // Veredito exclusivo de layer2 em conflito layer1 -> rejeitado
      await expect(
        prisma.matchConflict.update({
          where: { id: conflictId },
          data: {
            status: 'resolved',
            resolvedByUserId: ownerA,
            resolvedAt: t2,
            verdict: 'homologate_without_complement',
            justification: 'Tentativa indevida em layer1',
          },
        }),
      ).rejects.toThrow(/mcnf_verdict_check/);

      // Conflito resolved sem justificativa válida (< 3 ou > 1000 chars) -> rejeitado por mcnf_lifecycle_check
      await expect(
        prisma.matchConflict.update({
          where: { id: conflictId },
          data: {
            status: 'resolved',
            resolvedByUserId: ownerA,
            resolvedAt: t2,
            verdict: 'accept_home',
            justification: 'ok',
          },
        }),
      ).rejects.toThrow(/mcnf_lifecycle_check/);

      await expect(
        prisma.matchConflict.update({
          where: { id: conflictId },
          data: {
            status: 'resolved',
            resolvedByUserId: ownerA,
            resolvedAt: t2,
            verdict: 'accept_home',
            justification: 'x'.repeat(1001),
          },
        }),
      ).rejects.toThrow(/mcnf_lifecycle_check/);

      // Pedido de prova para targetSide='home' sem targetClubId -> rejeitado por mcer_target_side_check
      await expect(
        prisma.matchConflictEvidenceRequest.create({
          data: {
            id: `test-m10r-evreq-bad-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            conflictId,
            requestedByUserId: ownerA,
            targetSide: 'home',
            targetClubId: null,
            message: 'Print da súmula do mandante',
            status: 'pending',
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/mcer_target_side_check/);

      await prisma.matchConflictEvidenceRequest.create({
        data: {
          id: evReqId,
          federationId: fedA,
          seasonId: seasonA,
          matchId: leagueMatchA,
          conflictId,
          requestedByUserId: ownerA,
          targetSide: 'both',
          targetClubId: null,
          message: 'Enviar print completo do placar final',
          status: 'pending',
          dueAt: t2,
          createdAt: t1,
          updatedAt: t1,
        },
      });

      await prisma.matchConflictAttachment.create({
        data: {
          id: cnfAttId,
          federationId: fedA,
          seasonId: seasonA,
          matchId: leagueMatchA,
          conflictId,
          evidenceRequestId: evReqId,
          uploadedByUserId: ownerA,
          uploadedByClubId: clubA1,
          storageKey: `proofs/${fedA}/conflict-ev.webp`,
          mimeType: 'image/webp',
          sizeBytes: 98_000,
          sha256: shaA,
          createdAt: t1,
        },
      });

      // PG 15+ ON DELETE SET NULL ("evidenceRequestId") preserva anexo ao remover pedido
      await prisma.matchConflictEvidenceRequest.delete({
        where: { id: evReqId },
      });
      const cnfAttAfter =
        await prisma.matchConflictAttachment.findUniqueOrThrow({
          where: { id: cnfAttId },
        });
      expect(cnfAttAfter.evidenceRequestId).toBeNull();
      expect(cnfAttAfter.federationId).toBe(fedA);

      // 8. player_suspensions (MAT-DIS-01, A09-06)
      const secondYellowSuspId = `test-m10r-sus-2y-${s}`;
      await prisma.playerSuspension.create({
        data: {
          id: secondYellowSuspId,
          federationId: fedA,
          seasonId: seasonA,
          competitionId: lCompA,
          playerId: playerA2,
          clubId: clubA2,
          sourceMatchId: leagueMatchA,
          sourceEventId: secondYellowEvtId,
          reason: 'second_yellow',
          cardScopeApplied: 'per_competition',
          matchesRequired: 1,
          matchesServed: 0,
          status: 'active',
          createdAt: t1,
          updatedAt: t1,
        },
      });

      // PG 15+ ON DELETE SET NULL ("sourceEventId") preserva player_suspensions ao remover evento fonte
      await prisma.matchEvent.delete({ where: { id: secondYellowEvtId } });
      const suspAfterEventDelete =
        await prisma.playerSuspension.findUniqueOrThrow({
          where: { id: secondYellowSuspId },
        });
      expect(suspAfterEventDelete.sourceEventId).toBeNull();
      expect(suspAfterEventDelete.federationId).toBe(fedA);

      // status='reset' sem resetRuleApplied e status='served' com matchesServed < matchesRequired -> bloqueados
      await expect(
        prisma.playerSuspension.create({
          data: {
            id: `test-m10r-sus-resetnull-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            playerId: playerA1,
            clubId: clubA1,
            sourceMatchId: leagueMatchA,
            reason: 'yellow_accumulation',
            cardScopeApplied: 'per_competition',
            matchesRequired: 1,
            matchesServed: 0,
            status: 'reset',
            resetRuleApplied: null,
            resolvedAt: t2,
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/psus_lifecycle_check/);

      await expect(
        prisma.playerSuspension.create({
          data: {
            id: `test-m10r-sus-servedinc-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            playerId: playerA1,
            clubId: clubA1,
            sourceMatchId: leagueMatchA,
            reason: 'direct_red',
            cardScopeApplied: 'per_competition',
            matchesRequired: 2,
            matchesServed: 1,
            status: 'served',
            resolvedAt: t2,
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/psus_lifecycle_check/);

      // second_yellow com 2 jogos -> bloqueado (sempre 1 jogo — A09-06)
      await expect(
        prisma.playerSuspension.create({
          data: {
            id: `test-m10r-sus-bad2y-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            playerId: playerA1,
            clubId: clubA1,
            sourceMatchId: leagueMatchA,
            reason: 'second_yellow',
            cardScopeApplied: 'per_competition',
            matchesRequired: 2,
            matchesServed: 0,
            status: 'active',
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/psus_matches_bounds_check/);

      // matchesServed > matchesRequired -> bloqueado
      await expect(
        prisma.playerSuspension.create({
          data: {
            id: `test-m10r-sus-served-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: null,
            playerId: playerA1,
            clubId: clubA1,
            sourceMatchId: leagueMatchA,
            reason: 'direct_red',
            cardScopeApplied: 'federation_wide',
            matchesRequired: 2,
            matchesServed: 3,
            status: 'active',
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/psus_matches_bounds_check/);

      // federation_wide com competitionId preenchido -> bloqueado
      await expect(
        prisma.playerSuspension.create({
          data: {
            id: `test-m10r-sus-scope-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            competitionId: lCompA,
            playerId: playerA1,
            clubId: clubA1,
            sourceMatchId: leagueMatchA,
            reason: 'yellow_accumulation',
            cardScopeApplied: 'federation_wide',
            matchesRequired: 1,
            matchesServed: 0,
            status: 'active',
            createdAt: t1,
            updatedAt: t1,
          },
        }),
      ).rejects.toThrow(/psus_scope_comp_check/);

      // 9. match_ai_extraction_telemetry — CHECKs + Triggers Append-Only (UPDATE, DELETE, TRUNCATE)
      const telemetryId = `test-m10r-mait-1-${s}`;
      await prisma.matchAiExtractionTelemetry.create({
        data: {
          id: telemetryId,
          federationId: fedA,
          seasonId: seasonA,
          matchId: leagueMatchA,
          reportId: repHomeA,
          screenType: 'match_details',
          promptVersion: 'v1.0',
          model: 'gemini-2.5-flash',
          fieldDiffsJson: { homeScore: { ai: 2, final: 2 } },
          editRate: '0.2500',
          createdAt: t1,
        },
      });

      // editRate > 1.0 -> bloqueado
      await expect(
        prisma.matchAiExtractionTelemetry.create({
          data: {
            id: `test-m10r-mait-bad-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            reportId: repHomeA,
            screenType: 'match_details',
            promptVersion: 'v1.0',
            model: 'gemini-2.5-flash',
            fieldDiffsJson: {},
            editRate: '1.0001',
            createdAt: t1,
          },
        }),
      ).rejects.toThrow(/mait_metadata_check/);

      // UPDATE bloqueado pelo trigger append-only (MAT-RPT-01)
      await expect(
        prisma.$executeRaw`UPDATE "match_ai_extraction_telemetry" SET "model" = 'tampered' WHERE "id" = ${telemetryId}`,
      ).rejects.toThrow(/MAT-RPT-01.*append-only/);

      // DELETE bloqueado pelo trigger append-only (inclusive 0 linhas via statement trigger)
      await expect(
        prisma.$executeRaw`DELETE FROM "match_ai_extraction_telemetry" WHERE "id" = ${telemetryId}`,
      ).rejects.toThrow(/MAT-RPT-01.*append-only/);

      await expect(
        prisma.$executeRaw`DELETE FROM "match_ai_extraction_telemetry" WHERE 1 = 0`,
      ).rejects.toThrow(/MAT-RPT-01.*append-only/);

      // TRUNCATE bloqueado pelo trigger append-only
      await expect(
        prisma.$executeRaw`TRUNCATE TABLE "match_ai_extraction_telemetry"`,
      ).rejects.toThrow(/MAT-RPT-01.*append-only/);

      // Cross-tenant playerB1 em match_events de fedA -> rejeitado por FK composta
      await expect(
        prisma.matchEvent.create({
          data: {
            id: `test-m10r-evt-xten-${s}`,
            federationId: fedA,
            seasonId: seasonA,
            matchId: leagueMatchA,
            clubId: clubA1,
            playerId: playerB1,
            type: 'goal',
            minute: 12,
            createdAt: t0,
          },
        }),
      ).rejects.toThrow(/mevt_tenant_player_fkey/);
    } finally {
      await cleanupSyntheticFederation(prisma, {
        federationId: fedA,
        userIds: [],
      });
      await cleanupSyntheticFederation(prisma, {
        federationId: fedB,
        userIds: [ownerA, ownerB],
      });
    }
  });
});
