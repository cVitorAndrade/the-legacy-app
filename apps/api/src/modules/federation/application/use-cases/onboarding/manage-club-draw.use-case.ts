import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ListSeasonClubsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { OpenClubManagerTenureUseCase } from 'src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case';
import { UpdateClubEconomyUseCase } from 'src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ActiveSeasonRequiredError,
  ClubDrawError,
  MemberAlreadyHasClubError,
  MemberNotFoundError,
  OnboardingModeNotAllowedError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import {
  ClubAssignmentPolicy,
  ClubDrawMode,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import {
  ClubDrawPairRecord,
  DEFAULT_CLUB_DRAW_SEED,
  deriveNextClubDrawSeed,
  runDeterministicClubDraw,
} from 'src/modules/federation/domain/services/club-draw.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

// Regra: FED-MEM-05, FED-MEM-07, FED-MEM-09, FED-MEM-11, PLT-AUD-01
@Injectable()
export class ManageClubDrawUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly updateClubEconomyUseCase: UpdateClubEconomyUseCase,
    private readonly openClubManagerTenureUseCase: OpenClubManagerTenureUseCase,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly enqueueOutboxEventUseCase: EnqueueOutboxEventUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  private resolvePolicyDrawMode(policy: ClubAssignmentPolicy): ClubDrawMode {
    if (
      policy.drawMode === 'random_all' ||
      policy.drawMode === 'top_down_divisions' ||
      policy.drawMode === 'division_pots'
    ) {
      return policy.drawMode;
    }
    return policy.respectDivisionsOnDraw ? 'top_down_divisions' : 'random_all';
  }

  private async ensureOpenLobbySession(params: {
    federationId: string;
    seasonId: string;
    defaultSeed: string;
    drawMode: ClubDrawMode;
    now: Date;
  }): Promise<ClubDrawSession> {
    const latest = await this.clubDrawSessionRepository.findLatestBySeason(
      params.federationId,
      params.seasonId,
    );
    if (latest) {
      const lockedRow =
        (await this.clubDrawSessionRepository.lockSessionForUpdate(
          params.federationId,
          latest.id,
        )) ?? latest;
      if (lockedRow.status === 'locked') {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'O sorteio oficial de clubes desta temporada já foi executado e travado.',
          'CONFLICT',
        );
      }
      if (lockedRow.status === 'lobby') {
        return lockedRow;
      }
    }

    const session = new ClubDrawSession(
      {
        federationId: params.federationId,
        seasonId: params.seasonId,
        drawMode: params.drawMode,
        seed: params.defaultSeed,
        respectDivisions: params.drawMode !== 'random_all',
        status: 'lobby',
        createdAt: params.now,
        updatedAt: params.now,
      },
      this.random.uuid(),
    );
    await this.clubDrawSessionRepository.createSession(session);
    return session;
  }

  async toggleCheckin(params: {
    federationId: string;
    userId: string;
  }): Promise<{ sessionId: string; checkedIn: boolean }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }
    if (federation.clubAssignmentPolicy.mode !== 'club_draw') {
      throw new OnboardingModeNotAllowedError(
        'MODE_NOT_CLUB_DRAW',
        'Esta federação não utiliza Sorteio de Clubes nesta temporada.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const member =
        await this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          federation.id,
        );
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }

      const now = this.clock.now();
      const defaultSeed =
        typeof activeSeason.draftConfig['seed'] === 'string' &&
        activeSeason.draftConfig['seed'].trim().length > 0
          ? activeSeason.draftConfig['seed'].trim().slice(0, 40)
          : DEFAULT_CLUB_DRAW_SEED;

      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        defaultSeed,
        drawMode: this.resolvePolicyDrawMode(federation.clubAssignmentPolicy),
        now,
      });

      const removed = await this.clubDrawSessionRepository.removeCheckin(
        federation.id,
        session.id,
        member.id,
      );
      if (removed) {
        return { sessionId: session.id, checkedIn: false };
      }

      const checkin = new ClubDrawCheckin(
        {
          federationId: federation.id,
          sessionId: session.id,
          memberId: member.id,
          checkedInAt: now,
        },
        this.random.uuid(),
      );
      await this.clubDrawSessionRepository.addCheckin(checkin);
      return { sessionId: session.id, checkedIn: true };
    });
  }

  async updateSeed(params: {
    federationId: string;
    seed?: string;
    reroll?: boolean;
    actorUserId?: string;
    actorName?: string;
    actorRole?: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{ sessionId: string; seed: string }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }
    if (federation.clubAssignmentPolicy.mode !== 'club_draw') {
      throw new OnboardingModeNotAllowedError(
        'MODE_NOT_CLUB_DRAW',
        'Esta federação não utiliza Sorteio de Clubes nesta temporada.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();
      const defaultSeed =
        typeof activeSeason.draftConfig['seed'] === 'string' &&
        activeSeason.draftConfig['seed'].trim().length > 0
          ? activeSeason.draftConfig['seed'].trim().slice(0, 40)
          : DEFAULT_CLUB_DRAW_SEED;

      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        defaultSeed,
        drawMode: this.resolvePolicyDrawMode(federation.clubAssignmentPolicy),
        now,
      });

      const nextSeed = params.reroll
        ? deriveNextClubDrawSeed(session.seed, this.random.nextInt(1, 99))
        : params.seed?.trim() || session.seed;

      const updated = session.updateSeed({ seed: nextSeed, now });
      const applied =
        await this.clubDrawSessionRepository.updateSession(updated);
      if (!applied) {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'O sorteio oficial de clubes desta temporada já foi executado e travado.',
          'CONFLICT',
        );
      }

      if (params.actorUserId) {
        await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: params.actorUserId,
          actorRole: params.actorRole ?? null,
          action: 'CLUB_DRAW_SEED_UPDATED',
          entityType: 'club_draw_session',
          entityId: updated.id,
          before: { seed: session.seed },
          after: { seed: updated.seed },
          metadata: {
            actorName: params.actorName ?? 'Admin',
            summary: `${params.actorName ?? 'Admin'} atualizou a seed do Sorteio de Clubes para ${updated.seed}.`,
          },
          ipAddress: params.ipAddress ?? null,
        });
      }

      return { sessionId: updated.id, seed: updated.seed };
    });
  }

  async lockDraw(params: {
    federationId: string;
    expectedFingerprint?: string;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    seed: string;
    fingerprint: string;
    pairs: ClubDrawPairRecord[];
  }> {
    const federation = await this.federationRepository.findById(
      params.federationId,
    );
    if (!federation) {
      throw new FederationNotFoundError();
    }
    if (federation.clubAssignmentPolicy.mode !== 'club_draw') {
      throw new OnboardingModeNotAllowedError(
        'MODE_NOT_CLUB_DRAW',
        'Esta federação não utiliza Sorteio de Clubes nesta temporada.',
      );
    }

    const activeSeason = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
    );
    if (!activeSeason) {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();
      const latestFound =
        await this.clubDrawSessionRepository.findLatestBySeason(
          federation.id,
          activeSeason.id,
        );

      if (!latestFound) {
        throw new ClubDrawError(
          'CLUB_DRAW_NO_PARTICIPANTS',
          'Nenhum técnico confirmou presença no lobby do sorteio ainda.',
        );
      }

      // Lock pessimista na sessão de sorteio para serializar check-ins, seed e lock concorrentes
      const latestSession =
        (await this.clubDrawSessionRepository.lockSessionForUpdate(
          federation.id,
          latestFound.id,
        )) ?? latestFound;

      if (latestSession.status === 'locked') {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'O sorteio oficial de clubes desta temporada já foi executado.',
          'CONFLICT',
        );
      }

      const [checkins, members, seasonClubs, competitions] = await Promise.all([
        this.clubDrawSessionRepository.listCheckins(
          federation.id,
          latestSession.id,
        ),
        this.federationMemberRepository.findManyByFederation(federation.id),
        this.listSeasonClubsUseCase.execute(federation.id, activeSeason.id),
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
      ]);

      const divisionById = new Map(
        competitions
          .filter((comp) => comp.kind === 'league')
          .map((comp) => [comp.id, comp]),
      );
      const defaultDivision = competitions.find(
        (comp) => comp.kind === 'league',
      );
      const memberByClubId = new Map(
        members
          .filter((item) => item.member.clubId !== null)
          .map((item) => [item.member.clubId!, item]),
      );
      const memberById = new Map(members.map((item) => [item.member.id, item]));
      const clubById = new Map(seasonClubs.map((club) => [club.id, club]));

      const checkinByMemberId = new Map(
        checkins.map((checkin) => [checkin.memberId, checkin]),
      );
      const eligibleParticipants = members
        .filter(
          (item) =>
            item.member.clubId === null &&
            checkinByMemberId.has(item.member.id),
        )
        .map((item) => ({
          memberId: item.member.id,
          memberName: item.userName,
          memberUsername: item.username,
          checkedIn: true,
          potDivisionId:
            checkinByMemberId.get(item.member.id)?.potDivisionId ?? null,
        }));

      if (eligibleParticipants.length === 0) {
        throw new ClubDrawError(
          'CLUB_DRAW_NO_PARTICIPANTS',
          'Confirme pelo menos 1 técnico elegível sem clube no lobby antes de executar o sorteio.',
        );
      }

      const drawClubs = seasonClubs.map((club) => {
        const div = club.divisionCompetitionId
          ? (divisionById.get(club.divisionCompetitionId) ?? defaultDivision)
          : defaultDivision;
        return {
          id: club.id,
          name: club.name,
          abbreviation: club.abbreviation,
          divisionId: div?.id ?? 'unassigned',
          divisionName: div?.name ?? 'Divisão Principal',
          divisionLevel: div?.divisionLevel ?? 1,
          managerId: memberByClubId.get(club.id)?.member.id ?? null,
        };
      });

      const vacantCount = drawClubs.filter((c) => c.managerId === null).length;
      if (vacantCount === 0) {
        throw new ClubDrawError(
          'CLUB_DRAW_NO_VACANT_CLUBS',
          'Não há clubes vagos disponíveis para sortear nesta temporada.',
        );
      }

      const computation = runDeterministicClubDraw({
        clubs: drawClubs,
        participants: eligibleParticipants,
        seed: latestSession.seed,
        drawMode: latestSession.drawMode,
        respectDivisions: latestSession.respectDivisions,
      });

      if (
        params.expectedFingerprint &&
        params.expectedFingerprint.trim().toUpperCase() !==
          computation.fingerprint
      ) {
        throw new ClubDrawError(
          'CLUB_DRAW_FINGERPRINT_MISMATCH',
          'Os check-ins ou clubes vagos mudaram desde a prévia exibida. Recarregue o lobby e confirme o sorteio novamente.',
          'CONFLICT',
        );
      }

      const lockedSession = latestSession.lock({
        fingerprint: computation.fingerprint,
        pairs: computation.pairs,
        unassignedClubIds: computation.unassignedClubIds,
        unassignedMemberIds: computation.unassignedMemberIds,
        executedByUserId: params.actorUserId,
        now,
      });
      const transitioned =
        await this.clubDrawSessionRepository.updateSession(lockedSession);
      if (!transitioned) {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'O sorteio oficial de clubes desta temporada já foi executado.',
          'CONFLICT',
        );
      }

      // Ordem determinística por clubId evita deadlocks em locks múltiplos
      const orderedPairsForWrite = [...computation.pairs].sort((a, b) =>
        a.clubId.localeCompare(b.clubId),
      );

      let anyMemberLeftWaitlist = false;
      for (const pair of orderedPairsForWrite) {
        const memberRecord = memberById.get(pair.memberId);
        const clubRecord = clubById.get(pair.clubId);
        if (!memberRecord || !clubRecord) {
          continue;
        }
        if (memberRecord.member.status === 'waitlist') {
          anyMemberLeftWaitlist = true;
        }

        await this.updateClubEconomyUseCase.execute({
          federationId: federation.id,
          clubId: clubRecord.id,
          isEconomyFrozen: false,
          expectedVersion: clubRecord.version,
        });

        const boundMember = memberRecord.member.bindClub({
          clubId: clubRecord.id,
          bindingOrigin: 'club_draw',
          now,
        });
        await this.federationMemberRepository.update(boundMember);

        await this.openClubManagerTenureUseCase.execute({
          federationId: federation.id,
          clubId: clubRecord.id,
          memberId: boundMember.id,
          startedSeasonId: activeSeason.id,
          bindingOrigin: 'club_draw',
        });

        await this.clubPreferenceRequestRepository.cancelPendingByMember(
          federation.id,
          activeSeason.id,
          boundMember.id,
          now,
        );
      }

      if (anyMemberLeftWaitlist) {
        await this.federationMemberRepository.compactWaitlistPositions(
          federation.id,
          now,
        );
      }

      const summary = `${params.actorName} executou e travou o Sorteio Oficial (${computation.pairs.length} clube(s)) com seed ${computation.seed} • FP ${computation.fingerprint}.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_LOCKED',
        entityType: 'club_draw_session',
        entityId: lockedSession.id,
        before: { status: 'lobby' },
        after: {
          status: 'locked',
          seed: computation.seed,
          fingerprint: computation.fingerprint,
          pairsCount: computation.pairs.length,
        },
        metadata: {
          seed: computation.seed,
          fingerprint: computation.fingerprint,
          actorName: params.actorName,
          summary,
        },
        ipAddress: params.ipAddress ?? null,
      });

      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'club_draw_session',
        aggregateId: lockedSession.id,
        eventType: 'federation.club_draw.locked',
        payload: {
          sessionId: lockedSession.id,
          seed: computation.seed,
          fingerprint: computation.fingerprint,
          pairsCount: computation.pairs.length,
        },
      });

      return {
        sessionId: lockedSession.id,
        seed: computation.seed,
        fingerprint: computation.fingerprint,
        pairs: computation.pairs,
      };
    });
  }
}
