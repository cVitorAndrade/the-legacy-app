import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/shared/infrastructure/database/prisma/prisma.service';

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
          password: 'hashed-password-placeholder',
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
          password: 'hashed-password-placeholder',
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
          launchMode: 'draft_only',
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
        role: 'MEMBER',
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
      // Remove na ordem segura respeitando ON DELETE RESTRICT
      await prisma.clubManagerTenure.deleteMany({ where: { federationId } });
      await prisma.federationInviteRedemption.deleteMany({
        where: { federationId },
      });
      await prisma.federationInvite.deleteMany({ where: { federationId } });
      await prisma.clubPlayer.deleteMany({ where: { federationId } });
      await prisma.seasonClub.deleteMany({ where: { federationId } });
      await prisma.federationMember.deleteMany({ where: { federationId } });
      await prisma.federation.deleteMany({ where: { id: federationId } });
      await prisma.user.deleteMany({
        where: { id: { in: [ownerId, memberUserId] } },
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
        targetRole: 'MEMBER',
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
          targetRole: 'MEMBER',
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
          targetRole: 'MEMBER',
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
          targetRole: 'MEMBER',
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
});
