import { randomUUID } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';
import { RedeemFederationInviteUseCase } from './../src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case';
import { ClaimClubUseCase } from './../src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case';
import { ClubFinancialAccountRepository } from './../src/modules/finance/domain/repositories/club-financial-account.repository';
import { SquadGamePlanRepository } from './../src/modules/squad/domain/repositories/squad-game-plan.repository';
import { TransactionManagerService } from './../src/shared/application/database/protocols/transaction-manager.protocol';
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
      await prisma.clubDrawCheckin.deleteMany({ where: { federationId } });
      await prisma.clubDrawSession.deleteMany({ where: { federationId } });
      await prisma.clubChangeRequest.deleteMany({ where: { federationId } });
      await prisma.clubPreferenceRequest.deleteMany({
        where: { federationId },
      });
      await prisma.federationJoinRequest.deleteMany({
        where: { federationId },
      });
      await prisma.clubManagerTenure.deleteMany({ where: { federationId } });
      await prisma.federationInviteRedemption.deleteMany({
        where: { federationId },
      });
      await prisma.federationInvite.deleteMany({ where: { federationId } });
      await prisma.clubPlayer.deleteMany({ where: { federationId } });
      await prisma.financeIdempotencyRecord.deleteMany({
        where: { federationId },
      });
      await prisma.clubFinancialAccount.deleteMany({
        where: { federationId },
      });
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
          password: 'hashed-password-placeholder',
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
            password: 'hashed-password-placeholder',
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
      await prisma.auditLog.deleteMany({ where: { federationId } });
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
});
