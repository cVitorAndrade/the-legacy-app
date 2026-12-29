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
  DraftInProgressError,
  MemberAlreadyHasClubError,
  MemberNotFoundError,
  OnboardingModeNotAllowedError,
} from 'src/modules/federation/application/errors/federation-onboarding.errors';
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
import { ActiveDraftSessionCheckerPort } from 'src/modules/federation/application/ports/active-draft-session-checker.port';
import { ClubDrawCheckin } from 'src/modules/federation/domain/entities/club-draw-checkin.entity';
import { ClubDrawSession } from 'src/modules/federation/domain/entities/club-draw-session.entity';
import {
  ClubAssignmentPolicy,
  ClubDrawMode,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import {
  ClubDrawPairRecord,
  DEFAULT_CLUB_DRAW_SEED,
  MAX_CLUB_DRAW_SEED_LENGTH,
  deriveClubDrawEffectiveSeed,
  runDeterministicClubDraw,
  validateClubDrawPots,
} from 'src/modules/federation/domain/services/club-draw.service';
import { EnqueueOutboxEventUseCase } from 'src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

const HEX_ALPHABET = '0123456789abcdef';
const SERVER_NONCE_HEX_LENGTH = 32;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// Regra: FED-MEM-05 (A13-02, Invariante #7) — entropia CSPRNG injetada via Random (128 bits = 32 hex chars)
function generateClubDrawServerNonce(random: Random): string {
  let nonce = '';
  for (let i = 0; i < SERVER_NONCE_HEX_LENGTH; i += 1) {
    nonce += HEX_ALPHABET[random.nextInt(0, 15)];
  }
  return nonce;
}

function normalizeOptionalAdminTag(rawTag?: string | null): string | null {
  if (rawTag === undefined || rawTag === null) {
    return null;
  }
  const trimmed = rawTag.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (
    trimmed.length > MAX_CLUB_DRAW_SEED_LENGTH ||
    CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    throw new DomainError(
      `A tag do sorteio deve ter no máximo ${MAX_CLUB_DRAW_SEED_LENGTH} caracteres sem caracteres de controle.`,
      { code: 'INVALID_CLUB_DRAW_SEED' },
    );
  }
  return trimmed;
}

// Regra: FED-MEM-05, FED-MEM-06, FED-MEM-07, FED-MEM-09, FED-MEM-11, FED-INV-01, PLT-AUD-01, T05-05 (A13-01..05, A13-08, A13-09, A13-12, A13-15)
@Injectable()
export class ManageClubDrawUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly activeDraftSessionChecker: ActiveDraftSessionCheckerPort,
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

  private resolvePolicyDrawMode(
    policy: ClubAssignmentPolicy,
    leaguesCount: number,
  ): ClubDrawMode {
    if (leaguesCount <= 1) {
      return 'random_all';
    }
    if (
      policy.drawMode === 'random_all' ||
      policy.drawMode === 'top_down_divisions' ||
      policy.drawMode === 'division_pots'
    ) {
      return policy.drawMode;
    }
    return policy.respectDivisionsOnDraw
      ? 'division_pots'
      : 'top_down_divisions';
  }

  private async ensureOpenLobbySession(params: {
    federationId: string;
    seasonId: string;
    drawMode: ClubDrawMode;
    now: Date;
    seasonAlreadyLocked?: boolean;
  }): Promise<ClubDrawSession> {
    if (!params.seasonAlreadyLocked) {
      // Regra: A13-05 — serializa criação lazy de sessão de lobby na temporada (anti-P2002)
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        params.federationId,
        params.seasonId,
      );
    }

    const openLobby = await this.clubDrawSessionRepository.findLobbyBySeason(
      params.federationId,
      params.seasonId,
    );
    if (openLobby) {
      return (
        (await this.clubDrawSessionRepository.lockSessionForUpdate(
          params.federationId,
          openLobby.id,
        )) ?? openLobby
      );
    }

    const latest = await this.clubDrawSessionRepository.findLatestBySeason(
      params.federationId,
      params.seasonId,
    );
    if (latest && latest.status === 'locked') {
      throw new ClubDrawError(
        'CLUB_DRAW_ALREADY_LOCKED',
        'A rodada atual do sorteio já foi executada e travada. Abra uma nova rodada se ainda houver vagas livres.',
        'CONFLICT',
      );
    }

    // Regra: FED-MEM-05 (A13-05, A13-12) — bloqueia abertura lazy de lobby durante Draft ao vivo ativo/pausado
    const hasActiveDraft =
      await this.activeDraftSessionChecker.hasActiveDraftSession(
        params.federationId,
        params.seasonId,
      );
    if (hasActiveDraft) {
      throw new DraftInProgressError(
        'Não é possível abrir o lobby de sorteio de clubes enquanto o Draft ao vivo estiver em andamento ou pausado.',
      );
    }

    const nextRoundNumber = latest ? latest.roundNumber + 1 : 1;
    // Regra: A13-01, A13-08 — seed placeholder interna nunca exposta pré-lock e 100% desacoplada de draftConfig.seed
    const session = new ClubDrawSession(
      {
        federationId: params.federationId,
        seasonId: params.seasonId,
        roundNumber: nextRoundNumber,
        drawMode: params.drawMode,
        seed: DEFAULT_CLUB_DRAW_SEED,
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
  }): Promise<{ sessionId: string; roundNumber: number; checkedIn: boolean }> {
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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: A13-05 — serializa leitura de member.clubId com vínculos concorrentes (claim/assign/redeem/lockDraw)
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        federation.id,
        activeSeason.id,
      );

      const [member, competitions] = await Promise.all([
        this.federationMemberRepository.findByUserAndFederation(
          params.userId,
          federation.id,
        ),
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
      ]);
      if (!member) {
        throw new MemberNotFoundError();
      }
      if (member.clubId !== null) {
        throw new MemberAlreadyHasClubError();
      }

      const leaguesCount = competitions.filter(
        (comp) => comp.kind === 'league',
      ).length;
      const now = this.clock.now();
      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        drawMode: this.resolvePolicyDrawMode(
          federation.clubAssignmentPolicy,
          leaguesCount,
        ),
        now,
        seasonAlreadyLocked: true,
      });

      const removed = await this.clubDrawSessionRepository.removeCheckin(
        federation.id,
        session.id,
        member.id,
      );
      if (removed) {
        return {
          sessionId: session.id,
          roundNumber: session.roundNumber,
          checkedIn: false,
        };
      }

      const checkin = new ClubDrawCheckin(
        {
          federationId: federation.id,
          sessionId: session.id,
          memberId: member.id,
          potDivisionId: null,
          checkedInAt: now,
        },
        this.random.uuid(),
      );
      await this.clubDrawSessionRepository.addCheckin(checkin);
      return {
        sessionId: session.id,
        roundNumber: session.roundNumber,
        checkedIn: true,
      };
    });
  }

  // Regra: FED-MEM-05 (A13-04, A13-12) — abre nova rodada (roundNumber + 1) enquanto houver vagas e nenhum draft ativo
  async openNewRound(params: {
    federationId: string;
    drawMode?: ClubDrawMode;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    roundNumber: number;
    drawMode: ClubDrawMode;
    respectDivisions: boolean;
    status: 'lobby';
  }> {
    assertFederationAdminRole(params.actorRole);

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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        federation.id,
        activeSeason.id,
      );

      // Regra: FED-MEM-05 (A13-05, A13-12) — checagem de Draft ativo dentro da transação após lock (anti-TOCTOU)
      const hasActiveDraft =
        await this.activeDraftSessionChecker.hasActiveDraftSession(
          federation.id,
          activeSeason.id,
        );
      if (hasActiveDraft) {
        throw new DraftInProgressError(
          'Não é possível abrir uma nova rodada de sorteio de clubes enquanto o Draft ao vivo estiver em andamento ou pausado.',
        );
      }

      const now = this.clock.now();
      const [
        openLobby,
        latest,
        members,
        seasonClubs,
        competitions,
        activeClubLockedInvites,
      ] = await Promise.all([
        this.clubDrawSessionRepository.findLobbyBySeason(
          federation.id,
          activeSeason.id,
        ),
        this.clubDrawSessionRepository.findLatestBySeason(
          federation.id,
          activeSeason.id,
        ),
        this.federationMemberRepository.findManyByFederation(federation.id),
        this.listSeasonClubsUseCase.execute(federation.id, activeSeason.id),
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
        this.federationInviteRepository.listActiveClubLockedByFederation(
          federation.id,
          now,
        ),
      ]);

      if (openLobby) {
        throw new ClubDrawError(
          'CLUB_DRAW_LOBBY_ALREADY_OPEN',
          'Já existe uma rodada de sorteio aberta em lobby nesta temporada.',
          'CONFLICT',
        );
      }

      const occupiedClubIds = new Set(
        members
          .map((item) => item.member.clubId)
          .filter((clubId): clubId is string => clubId !== null),
      );
      const reservedClubIds = new Set(
        activeClubLockedInvites
          .map((invite) => invite.targetClubId)
          .filter((clubId): clubId is string => clubId !== null),
      );

      const eligibleVacantCount = seasonClubs.filter(
        (club) =>
          !occupiedClubIds.has(club.id) && !reservedClubIds.has(club.id),
      ).length;
      if (eligibleVacantCount === 0) {
        throw new ClubDrawError(
          'CLUB_DRAW_NO_VACANT_CLUBS',
          'Não há clubes vagos elegíveis (desocupados e sem convite direto ativo) para abrir uma nova rodada de sorteio.',
        );
      }

      const leaguesCount = competitions.filter(
        (comp) => comp.kind === 'league',
      ).length;
      if (
        leaguesCount <= 1 &&
        params.drawMode !== undefined &&
        params.drawMode !== 'random_all'
      ) {
        throw new ClubDrawError(
          'CLUB_DRAW_SINGLE_DIVISION_MODE_ONLY',
          'Federações com apenas 1 divisão utilizam exclusivamente o modo Pote Único (random_all).',
        );
      }

      const resolvedDrawMode: ClubDrawMode =
        leaguesCount <= 1
          ? 'random_all'
          : (params.drawMode ??
            this.resolvePolicyDrawMode(
              federation.clubAssignmentPolicy,
              leaguesCount,
            ));

      const nextRoundNumber = (latest?.roundNumber ?? 0) + 1;
      const session = new ClubDrawSession(
        {
          federationId: federation.id,
          seasonId: activeSeason.id,
          roundNumber: nextRoundNumber,
          drawMode: resolvedDrawMode,
          seed: DEFAULT_CLUB_DRAW_SEED,
          respectDivisions: resolvedDrawMode !== 'random_all',
          status: 'lobby',
          createdAt: now,
          updatedAt: now,
        },
        this.random.uuid(),
      );

      await this.clubDrawSessionRepository.createSession(session);

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_ROUND_OPENED',
        entityType: 'club_draw_session',
        entityId: session.id,
        before: latest ? { roundNumber: latest.roundNumber } : null,
        after: {
          roundNumber: session.roundNumber,
          drawMode: session.drawMode,
          status: session.status,
          eligibleVacantCount,
        },
        metadata: {
          roundNumber: session.roundNumber,
          drawMode: session.drawMode,
          actorName: params.actorName,
          summary: `${params.actorName} abriu a Rodada #${session.roundNumber} do Sorteio de Clubes (${eligibleVacantCount} vaga(s) elegível(is)).`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return {
        sessionId: session.id,
        roundNumber: session.roundNumber,
        drawMode: session.drawMode,
        respectDivisions: session.respectDivisions,
        status: 'lobby',
      };
    });
  }

  // Regra: FED-MEM-05 (A13-03) — alterna o modo do sorteio no lobby antes do lock
  async updateDrawMode(params: {
    federationId: string;
    drawMode: ClubDrawMode;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    roundNumber: number;
    drawMode: ClubDrawMode;
    respectDivisions: boolean;
  }> {
    assertFederationAdminRole(params.actorRole);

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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      const competitions = await this.listSeasonCompetitionsUseCase.execute(
        federation.id,
        activeSeason.id,
      );
      const leaguesCount = competitions.filter(
        (comp) => comp.kind === 'league',
      ).length;

      if (leaguesCount <= 1 && params.drawMode !== 'random_all') {
        throw new ClubDrawError(
          'CLUB_DRAW_SINGLE_DIVISION_MODE_ONLY',
          'Federações com apenas 1 divisão utilizam exclusivamente o modo Pote Único (random_all).',
        );
      }

      const now = this.clock.now();
      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        drawMode: this.resolvePolicyDrawMode(
          federation.clubAssignmentPolicy,
          leaguesCount,
        ),
        now,
      });

      if (session.drawMode === params.drawMode) {
        return {
          sessionId: session.id,
          roundNumber: session.roundNumber,
          drawMode: session.drawMode,
          respectDivisions: session.respectDivisions,
        };
      }

      const updated = session.updateDrawMode({
        drawMode: params.drawMode,
        now,
      });
      const applied =
        await this.clubDrawSessionRepository.updateSession(updated);
      if (!applied) {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'A rodada do sorteio já foi executada e travada.',
          'CONFLICT',
        );
      }

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_MODE_UPDATED',
        entityType: 'club_draw_session',
        entityId: updated.id,
        before: { drawMode: session.drawMode },
        after: { drawMode: updated.drawMode },
        metadata: {
          roundNumber: updated.roundNumber,
          drawMode: updated.drawMode,
          actorName: params.actorName,
          summary: `${params.actorName} alterou o modo da Rodada #${updated.roundNumber} do Sorteio de Clubes para ${updated.drawMode}.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return {
        sessionId: updated.id,
        roundNumber: updated.roundNumber,
        drawMode: updated.drawMode,
        respectDivisions: updated.respectDivisions,
      };
    });
  }

  // Regra: FED-MEM-05 (A13-09) — admin confirma ou remove check-in de membro elegível sem clube no lobby
  async setParticipantCheckinByAdmin(params: {
    federationId: string;
    targetMemberId: string;
    checkedIn: boolean;
    potDivisionId?: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    roundNumber: number;
    memberId: string;
    checkedIn: boolean;
    potDivisionId: string | null;
  }> {
    assertFederationAdminRole(params.actorRole);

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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: A13-05 — serializa leitura de member.clubId com vínculos concorrentes
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        federation.id,
        activeSeason.id,
      );

      const [memberWithUser, competitions] = await Promise.all([
        this.federationMemberRepository.findByIdWithUser(
          federation.id,
          params.targetMemberId,
        ),
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
      ]);
      if (!memberWithUser) {
        throw new MemberNotFoundError();
      }
      if (memberWithUser.member.clubId !== null) {
        throw new MemberAlreadyHasClubError(
          'Este membro já comanda um clube e não pode participar do lobby do sorteio.',
        );
      }

      const leagues = competitions.filter((comp) => comp.kind === 'league');
      const now = this.clock.now();
      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        drawMode: this.resolvePolicyDrawMode(
          federation.clubAssignmentPolicy,
          leagues.length,
        ),
        now,
        seasonAlreadyLocked: true,
      });

      const targetLabel = `${memberWithUser.userName} (@${memberWithUser.username})`;

      if (!params.checkedIn) {
        await this.clubDrawSessionRepository.removeCheckin(
          federation.id,
          session.id,
          memberWithUser.member.id,
        );

        await this.recordAuditLogUseCase.execute({
          federationId: federation.id,
          actorUserId: params.actorUserId,
          actorRole: params.actorRole,
          action: 'CLUB_DRAW_PARTICIPANT_UPDATED',
          entityType: 'club_draw_session',
          entityId: session.id,
          before: { memberId: memberWithUser.member.id, checkedIn: true },
          after: {
            memberId: memberWithUser.member.id,
            checkedIn: false,
            potDivisionId: null,
          },
          metadata: {
            roundNumber: session.roundNumber,
            targetMemberId: memberWithUser.member.id,
            targetMemberName: memberWithUser.userName,
            targetMemberUsername: memberWithUser.username,
            actorName: params.actorName,
            summary: `${params.actorName} removeu ${targetLabel} do check-in da Rodada #${session.roundNumber} do Sorteio de Clubes.`,
          },
          ipAddress: params.ipAddress ?? null,
        });

        return {
          sessionId: session.id,
          roundNumber: session.roundNumber,
          memberId: memberWithUser.member.id,
          checkedIn: false,
          potDivisionId: null,
        };
      }

      const normalizedPotId = params.potDivisionId?.trim() || null;
      if (normalizedPotId !== null) {
        if (session.drawMode !== 'division_pots') {
          throw new ClubDrawError(
            'CLUB_DRAW_POT_REQUIRES_DIVISION_POTS',
            'Alterne o modo do sorteio para Potes por Divisão (division_pots) antes de alocar técnicos em potes.',
          );
        }
        const validLeague = leagues.some((comp) => comp.id === normalizedPotId);
        if (!validLeague) {
          throw new ClubDrawError(
            'CLUB_DRAW_INVALID_POT_DIVISION',
            'A divisão informada para o pote não existe nesta temporada.',
          );
        }
      }

      const checkin = new ClubDrawCheckin(
        {
          federationId: federation.id,
          sessionId: session.id,
          memberId: memberWithUser.member.id,
          potDivisionId: normalizedPotId,
          checkedInAt: now,
        },
        this.random.uuid(),
      );
      await this.clubDrawSessionRepository.upsertCheckin(checkin);

      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_PARTICIPANT_UPDATED',
        entityType: 'club_draw_session',
        entityId: session.id,
        before: null,
        after: {
          memberId: memberWithUser.member.id,
          checkedIn: true,
          potDivisionId: normalizedPotId,
        },
        metadata: {
          roundNumber: session.roundNumber,
          targetMemberId: memberWithUser.member.id,
          targetMemberName: memberWithUser.userName,
          targetMemberUsername: memberWithUser.username,
          actorName: params.actorName,
          summary: `${params.actorName} confirmou ${targetLabel} na Rodada #${session.roundNumber} do Sorteio de Clubes.`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return {
        sessionId: session.id,
        roundNumber: session.roundNumber,
        memberId: memberWithUser.member.id,
        checkedIn: true,
        potDivisionId: normalizedPotId,
      };
    });
  }

  // Regra: FED-MEM-05 (A13-03, A13-09) — admin atribui ou limpa potDivisionId de técnico confirmado no lobby
  async setParticipantPotByAdmin(params: {
    federationId: string;
    targetMemberId: string;
    potDivisionId: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    roundNumber: number;
    memberId: string;
    potDivisionId: string | null;
  }> {
    assertFederationAdminRole(params.actorRole);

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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    return this.transactionManagerService.execute(async () => {
      // Regra: A13-05 — serializa leitura de member.clubId com vínculos concorrentes
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        federation.id,
        activeSeason.id,
      );

      const [memberWithUser, competitions] = await Promise.all([
        this.federationMemberRepository.findByIdWithUser(
          federation.id,
          params.targetMemberId,
        ),
        this.listSeasonCompetitionsUseCase.execute(
          federation.id,
          activeSeason.id,
        ),
      ]);
      if (!memberWithUser) {
        throw new MemberNotFoundError();
      }
      if (memberWithUser.member.clubId !== null) {
        throw new MemberAlreadyHasClubError(
          'Este membro já comanda um clube e não pode ser alocado em um pote de sorteio.',
        );
      }

      const leagues = competitions.filter((comp) => comp.kind === 'league');
      const now = this.clock.now();
      const session = await this.ensureOpenLobbySession({
        federationId: federation.id,
        seasonId: activeSeason.id,
        drawMode: this.resolvePolicyDrawMode(
          federation.clubAssignmentPolicy,
          leagues.length,
        ),
        now,
        seasonAlreadyLocked: true,
      });

      const normalizedPotId = params.potDivisionId?.trim() || null;
      let divisionName: string | null = null;
      if (normalizedPotId !== null) {
        if (session.drawMode !== 'division_pots') {
          throw new ClubDrawError(
            'CLUB_DRAW_POT_REQUIRES_DIVISION_POTS',
            'Alterne o modo do sorteio para Potes por Divisão (division_pots) antes de alocar técnicos em potes.',
          );
        }
        const matchedLeague = leagues.find(
          (comp) => comp.id === normalizedPotId,
        );
        if (!matchedLeague) {
          throw new ClubDrawError(
            'CLUB_DRAW_INVALID_POT_DIVISION',
            'A divisão informada para o pote não existe nesta temporada.',
          );
        }
        divisionName = matchedLeague.name;
      }

      const updated =
        await this.clubDrawSessionRepository.updateCheckinPotDivision(
          federation.id,
          session.id,
          memberWithUser.member.id,
          normalizedPotId,
        );
      if (!updated) {
        throw new ClubDrawError(
          'CLUB_DRAW_PARTICIPANT_NOT_CHECKED_IN',
          'Confirme a presença do técnico no lobby antes de alocá-lo em um pote de divisão.',
        );
      }

      const targetLabel = `${memberWithUser.userName} (@${memberWithUser.username})`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_PARTICIPANT_UPDATED',
        entityType: 'club_draw_session',
        entityId: session.id,
        before: null,
        after: {
          memberId: memberWithUser.member.id,
          potDivisionId: normalizedPotId,
        },
        metadata: {
          roundNumber: session.roundNumber,
          targetMemberId: memberWithUser.member.id,
          targetMemberName: memberWithUser.userName,
          targetMemberUsername: memberWithUser.username,
          actorName: params.actorName,
          summary: divisionName
            ? `${params.actorName} alocou ${targetLabel} no pote de ${divisionName} (Rodada #${session.roundNumber}).`
            : `${params.actorName} moveu ${targetLabel} para "Sem pote" (Rodada #${session.roundNumber}).`,
        },
        ipAddress: params.ipAddress ?? null,
      });

      return {
        sessionId: session.id,
        roundNumber: session.roundNumber,
        memberId: memberWithUser.member.id,
        potDivisionId: normalizedPotId,
      };
    });
  }

  // Regra: FED-MEM-05 (A13-01..05, A13-08, A13-12, A13-15) — sorteio 100% cego com CSPRNG no lock
  async lockDraw(params: {
    federationId: string;
    adminTag?: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: FederationMemberRole;
    ipAddress?: string | null;
  }): Promise<{
    sessionId: string;
    roundNumber: number;
    drawMode: ClubDrawMode;
    seed: string;
    serverNonce: string;
    adminTag: string | null;
    fingerprint: string;
    pairs: ClubDrawPairRecord[];
    unassignedClubIds: string[];
    unassignedMemberIds: string[];
    migratedToWaitlist: Array<{ memberId: string; position: number }>;
  }> {
    assertFederationAdminRole(params.actorRole);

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
    if (!activeSeason || activeSeason.status === 'finished') {
      throw new ActiveSeasonRequiredError();
    }

    const normalizedAdminTag = normalizeOptionalAdminTag(params.adminTag);

    return this.transactionManagerService.execute(async () => {
      const now = this.clock.now();

      // Ordem determinística de locks: federations -> seasons -> club_draw_sessions -> clubs (codepoint) -> members
      await this.federationMemberRepository.lockFederationForWaitlist(
        federation.id,
      );
      await this.clubDrawSessionRepository.lockSeasonForDrawSession(
        federation.id,
        activeSeason.id,
      );

      // Regra: FED-MEM-05, A13-05, A13-12 — bloqueia execução durante Draft ao Vivo em andamento/pausado (dentro da transação, anti-TOCTOU)
      const hasActiveDraft =
        await this.activeDraftSessionChecker.hasActiveDraftSession(
          federation.id,
          activeSeason.id,
        );
      if (hasActiveDraft) {
        throw new DraftInProgressError(
          'Não é possível executar o sorteio de clubes enquanto a Sala de Draft ao vivo estiver em andamento ou pausada.',
        );
      }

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

      // Lock pessimista na sessão de sorteio para serializar check-ins, modo e lock concorrentes
      const latestSession =
        (await this.clubDrawSessionRepository.lockSessionForUpdate(
          federation.id,
          latestFound.id,
        )) ?? latestFound;

      if (latestSession.status === 'locked') {
        throw new ClubDrawError(
          'CLUB_DRAW_ALREADY_LOCKED',
          'A rodada atual do sorteio oficial de clubes já foi executada e travada.',
          'CONFLICT',
        );
      }
      if (latestSession.status !== 'lobby') {
        throw new ClubDrawError(
          'CLUB_DRAW_SESSION_NOT_FOUND',
          'Não há sessão de lobby aberta para executar o sorteio.',
        );
      }

      const [
        checkins,
        members,
        seasonClubs,
        competitions,
        activeClubLockedInvites,
      ] = await Promise.all([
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
        this.federationInviteRepository.listActiveClubLockedByFederation(
          federation.id,
          now,
        ),
      ]);

      const leagues = competitions.filter((comp) => comp.kind === 'league');
      const divisionById = new Map(leagues.map((comp) => [comp.id, comp]));
      const defaultDivision = leagues[0];
      const memberByClubId = new Map(
        members
          .filter((item) => item.member.clubId !== null)
          .map((item) => [item.member.clubId!, item]),
      );
      const memberById = new Map(members.map((item) => [item.member.id, item]));
      const clubById = new Map(seasonClubs.map((club) => [club.id, club]));
      const reservedClubIds = new Set(
        activeClubLockedInvites
          .map((invite) => invite.targetClubId)
          .filter((clubId): clubId is string => clubId !== null),
      );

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

      // Regra: FED-INV-01 (A13-05) — clubes com convite club_locked ativo ficam fora do pote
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
          isReservedByInvite: reservedClubIds.has(club.id),
        };
      });

      const eligibleVacantCount = drawClubs.filter(
        (c) => c.managerId === null && !c.isReservedByInvite,
      ).length;
      if (eligibleVacantCount === 0) {
        throw new ClubDrawError(
          'CLUB_DRAW_NO_VACANT_CLUBS',
          'Não há clubes vagos elegíveis disponíveis para sortear nesta temporada.',
        );
      }

      const effectiveDrawMode: ClubDrawMode =
        leagues.length <= 1 ? 'random_all' : latestSession.drawMode;

      // Regra: FED-MEM-05 (A13-03) — valida potes reais antes de gerar seed/travar
      const potValidation = validateClubDrawPots({
        clubs: drawClubs,
        participants: eligibleParticipants,
        drawMode: effectiveDrawMode,
      });
      if (!potValidation.valid) {
        const firstViolation = potValidation.violations[0];
        const errorCode =
          firstViolation?.code === 'POT_DIVISION_NOT_FOUND'
            ? 'CLUB_DRAW_INVALID_POT_DIVISION'
            : 'CLUB_DRAW_POT_OVERFLOW';
        const detailMsg =
          firstViolation?.code === 'POT_OVERFLOW'
            ? `O pote de ${firstViolation.divisionName ?? firstViolation.divisionId} possui ${firstViolation.assignedParticipantsCount} técnico(s) para apenas ${firstViolation.vacantClubsCount} clube(s) vago(s) elegível(is).`
            : `Há técnico(s) alocados em uma divisão de pote inexistente (${firstViolation?.divisionId ?? 'desconhecida'}).`;
        throw new ClubDrawError(errorCode, detailMsg, 'DOMAIN_RULE', {
          violations: potValidation.violations,
        });
      }

      // Regra: FED-MEM-05 (A13-02) — gera entropia CSPRNG no momento do lock e deriva seed auditável SHA-256
      const serverNonce = generateClubDrawServerNonce(this.random);
      const effectiveSeed = deriveClubDrawEffectiveSeed({
        serverNonce,
        adminTag: normalizedAdminTag,
      });

      const computation = runDeterministicClubDraw({
        clubs: drawClubs,
        participants: eligibleParticipants,
        seed: effectiveSeed,
        drawMode: effectiveDrawMode,
        respectDivisions: effectiveDrawMode !== 'random_all',
      });

      const sessionAligned =
        latestSession.drawMode === effectiveDrawMode
          ? latestSession
          : latestSession.updateDrawMode({ drawMode: effectiveDrawMode, now });

      const lockedSession = sessionAligned.lock({
        seed: computation.seed,
        serverNonce,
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
          'A rodada atual do sorteio oficial de clubes já foi executada.',
          'CONFLICT',
        );
      }

      // Regra: A13-05 — ordem determinística por codepoint de clubId (independente de locale)
      const orderedPairsForWrite = [...computation.pairs].sort((a, b) =>
        compareCodepoint(a.clubId, b.clubId),
      );

      let anyMemberLeftWaitlist = false;
      for (const pair of orderedPairsForWrite) {
        const memberRecord = memberById.get(pair.memberId);
        const clubRecord = clubById.get(pair.clubId);
        if (!memberRecord || !clubRecord) {
          throw new DomainError(
            'Inconsistência interna ao persistir resultado do sorteio de clubes.',
            { code: 'INVALID_CLUB_DRAW_SESSION' },
          );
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
        await this.federationMemberRepository.update(boundMember, {
          expectedVersion: memberRecord.member.version,
        });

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

      // Regra: FED-MEM-05, FED-MEM-06 (A13-04 Decisão #4b) — migra excedentes não sorteados para Fila FIFO
      const migratedToWaitlist: Array<{ memberId: string; position: number }> =
        [];
      if (
        computation.unassignedMemberIds.length > 0 &&
        federation.clubAssignmentPolicy.allowWaitlistWhenFull
      ) {
        let nextPosition =
          await this.federationMemberRepository.findMaxWaitlistPosition(
            federation.id,
          );
        for (const unassignedMemberId of computation.unassignedMemberIds) {
          const memberRecord = memberById.get(unassignedMemberId);
          if (!memberRecord) continue;
          if (
            memberRecord.member.clubId !== null ||
            memberRecord.member.status === 'waitlist'
          ) {
            continue;
          }
          nextPosition += 1;
          const waitlisted = memberRecord.member.enterWaitlist({
            position: nextPosition,
            now,
          });
          await this.federationMemberRepository.update(waitlisted, {
            expectedVersion: memberRecord.member.version,
          });
          await this.clubPreferenceRequestRepository.cancelPendingByMember(
            federation.id,
            activeSeason.id,
            waitlisted.id,
            now,
          );
          migratedToWaitlist.push({
            memberId: waitlisted.id,
            position: nextPosition,
          });
        }
      }

      const summary = `${params.actorName} executou e travou a Rodada #${lockedSession.roundNumber} do Sorteio Oficial (${computation.pairs.length} clube(s)) • FP ${computation.fingerprint}.`;
      await this.recordAuditLogUseCase.execute({
        federationId: federation.id,
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'CLUB_DRAW_LOCKED',
        entityType: 'club_draw_session',
        entityId: lockedSession.id,
        before: { status: 'lobby', roundNumber: lockedSession.roundNumber },
        after: {
          status: 'locked',
          roundNumber: lockedSession.roundNumber,
          drawMode: effectiveDrawMode,
          seed: computation.seed,
          serverNonce,
          adminTag: normalizedAdminTag,
          fingerprint: computation.fingerprint,
          pairsCount: computation.pairs.length,
          unassignedClubsCount: computation.unassignedClubIds.length,
          unassignedMembersCount: computation.unassignedMemberIds.length,
          migratedToWaitlistCount: migratedToWaitlist.length,
        },
        metadata: {
          sessionId: lockedSession.id,
          roundNumber: lockedSession.roundNumber,
          drawMode: effectiveDrawMode,
          seed: computation.seed,
          serverNonce,
          adminTag: normalizedAdminTag,
          fingerprint: computation.fingerprint,
          actorName: params.actorName,
          summary,
        },
        ipAddress: params.ipAddress ?? null,
      });

      // Regra: A13-15 — inclui roundNumber e resumo dos pares no outbox
      await this.enqueueOutboxEventUseCase.execute({
        federationId: federation.id,
        aggregateType: 'club_draw_session',
        aggregateId: lockedSession.id,
        eventType: 'federation.club_draw.locked',
        payload: {
          sessionId: lockedSession.id,
          roundNumber: lockedSession.roundNumber,
          drawMode: effectiveDrawMode,
          seed: computation.seed,
          fingerprint: computation.fingerprint,
          pairsCount: computation.pairs.length,
          pairs: computation.pairs.map((pair) => ({
            memberId: pair.memberId,
            clubId: pair.clubId,
            divisionId: pair.divisionId,
          })),
        },
      });

      return {
        sessionId: lockedSession.id,
        roundNumber: lockedSession.roundNumber,
        drawMode: effectiveDrawMode,
        seed: computation.seed,
        serverNonce,
        adminTag: normalizedAdminTag,
        fingerprint: computation.fingerprint,
        pairs: computation.pairs,
        unassignedClubIds: computation.unassignedClubIds,
        unassignedMemberIds: computation.unassignedMemberIds,
        migratedToWaitlist,
      };
    });
  }
}
