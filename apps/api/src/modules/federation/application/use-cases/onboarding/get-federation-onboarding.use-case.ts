import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { ActiveDraftSessionCheckerPort } from 'src/modules/federation/application/ports/active-draft-session-checker.port';
import {
  ClubAssignmentPolicy,
  ClubDrawMode,
  FederationMemberStatus,
  FederationStatus,
  FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import {
  ClubDrawPairRecord,
  ClubDrawPotValidationResult,
  validateClubDrawPots,
} from 'src/modules/federation/domain/services/club-draw.service';
import { isFederationAdminRole } from 'src/modules/federation/domain/services/federation-rbac.policy';
import {
  canViewerSeeOnboardingClubBudget,
  resolveSeasonBalanceVisibility,
} from 'src/modules/federation/domain/services/onboarding-club-visibility.policy';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export interface GetFederationOnboardingRequest {
  federationId: string;
  userId: string;
  userName: string;
  username: string;
}

export interface OnboardingClubDto {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  budget: number;
  isBudgetMasked: boolean;
  currencySymbol: string;
  averageOvr: number | null;
  squadCount: number;
  highlightPlayers: Array<{
    id: string;
    name: string;
    position: string;
    overall: number;
    isPreAllocated: boolean;
  }>;
  standing: null;
  isEconomyFrozen: boolean;
  isOccupied: boolean;
  isReservedByInvite: boolean;
  managerId: string | null;
  managerName: string | null;
  managerUsername: string | null;
  version: number;
}

export interface OnboardingPreferenceRequestDto {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  preferredClubIds: string[];
  anyAvailableClub: boolean;
  note: string;
  status: string;
  assignedClubId: string | null;
  submittedAtIso: string;
  resolvedAtIso: string | null;
  resolvedBy: string | null;
}

export interface OnboardingClubChangeRequestDto {
  id: string;
  memberId: string;
  memberName: string;
  memberUsername: string;
  currentClubId: string;
  currentClubName: string;
  requestedClubId: string | null;
  requestedClubName: string | null;
  reason: string;
  status: string;
  submittedAtIso: string;
  reviewedAtIso: string | null;
  reviewedBy: string | null;
}

export interface OnboardingJoinRequestDto {
  id: string;
  userId: string;
  userName: string;
  username: string;
  message: string | null;
  status: string;
  reviewedBy: string | null;
  reviewedAtIso: string | null;
  createdAtIso: string;
}

export interface OnboardingUnassignedMemberDto {
  memberId: string;
  userId: string;
  memberName: string;
  memberUsername: string;
  role: FederationMemberRole;
  status: FederationMemberStatus;
  waitlistPosition: number | null;
  joinedAtIso: string;
}

export interface OnboardingDrawParticipantDto {
  memberId: string;
  memberName: string;
  memberUsername: string;
  role: FederationMemberRole;
  memberStatus: FederationMemberStatus;
  checkedIn: boolean;
  checkedInAtIso: string | null;
  potDivisionId: string | null;
}

export interface OnboardingLockedDrawRoundDto {
  id: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  seed: string;
  serverNonce: string | null;
  adminTag: string | null;
  fingerprint: string;
  respectDivisions: boolean;
  pairs: ClubDrawPairRecord[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  executedAtIso: string;
}

export interface OnboardingDrawSessionDto {
  id: string | null;
  roundNumber: number;
  drawMode: ClubDrawMode;
  /** Regra: FED-MEM-05 (A13-01/02) — sempre `null` enquanto `status === 'lobby'`. */
  seed: string | null;
  serverNonce: string | null;
  adminTag: string | null;
  fingerprint: string | null;
  respectDivisions: boolean;
  status: 'lobby' | 'locked' | 'cancelled';
  pairs: ClubDrawPairRecord[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  executedAtIso: string | null;
  participants: OnboardingDrawParticipantDto[];
  potValidation: ClubDrawPotValidationResult | null;
}

export interface GetFederationOnboardingResponse {
  accessState: 'member' | 'not_joined' | 'join_request_pending';
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    coverImage?: string;
    formatLabel: string;
    patchLabel: string;
    organizerName: string;
    visibility: FederationVisibility;
    status: FederationStatus;
    currencySymbol: string;
    timezone: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    name: string;
    status: string;
    isMidSeason: boolean;
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
    hasActiveDraftSession: boolean;
  } | null;
  membership: {
    memberId: string;
    role: FederationMemberRole;
    status: FederationMemberStatus;
    clubId: string | null;
    bindingOrigin: string | null;
    waitlistPosition: number | null;
  } | null;
  pendingJoinRequest: OnboardingJoinRequestDto | null;
  divisions: Array<{
    id: string;
    name: string;
    acronym: string;
    divisionLevel: number;
    color: string;
    clubsCount: number;
  }>;
  clubs: OnboardingClubDto[];
  unassignedMembers: OnboardingUnassignedMemberDto[];
  preferenceRequests: OnboardingPreferenceRequestDto[];
  clubChangeRequests: OnboardingClubChangeRequestDto[];
  joinRequests: OnboardingJoinRequestDto[];
  drawSession: OnboardingDrawSessionDto | null;
  drawRounds: OnboardingLockedDrawRoundDto[];
  waitlist: Array<{
    memberId: string;
    memberName: string;
    memberUsername: string;
    joinedAtIso: string;
    position: number;
  }>;
  auditLog: Array<{
    id: string;
    action: string;
    actorName: string;
    summary: string;
    timestampIso: string;
    clubId?: string | null;
    seed?: string | null;
  }>;
  nowIso: string;
}

// Regra: A12-03, A13-08 — mapeamento explícito de todas as ações sem fallback falso para 'admin_assigned'
function mapOnboardingAuditAction(action: string): string {
  switch (action) {
    case 'CLUB_SELF_PICKED':
      return 'self_pick_claimed';
    case 'PREFERENCE_SUBMITTED':
      return 'preference_submitted';
    case 'PREFERENCE_CANCELLED':
      return 'preference_cancelled';
    case 'PREFERENCE_REJECTED':
      return 'preference_rejected';
    case 'ADMIN_ASSIGNED':
      return 'admin_assigned';
    case 'CLUB_CHANGED':
      return 'club_changed';
    case 'CLUB_INVITE_CLAIMED':
      return 'club_invite_claimed';
    case 'CLUB_DRAW_LOCKED':
      return 'club_draw_locked';
    case 'CLUB_DRAW_ROUND_OPENED':
      return 'club_draw_round_opened';
    case 'CLUB_DRAW_MODE_UPDATED':
      return 'club_draw_mode_updated';
    case 'CLUB_DRAW_PARTICIPANT_UPDATED':
      return 'club_draw_participant_updated';
    case 'CLUB_DRAW_SEED_UPDATED':
      return 'club_draw_seed_updated';
    case 'WAITLIST_JOINED':
      return 'waitlist_joined';
    case 'WAITLIST_LEFT':
      return 'waitlist_left';
    case 'ENTERED_WITHOUT_CLUB':
      return 'entered_without_club';
    case 'CLUB_CHANGE_REQUESTED':
      return 'club_change_requested';
    case 'CLUB_CHANGE_CANCELLED':
      return 'club_change_cancelled';
    case 'CLUB_CHANGE_REJECTED':
      return 'club_change_rejected';
    case 'CLUB_RELEASED':
      return 'club_released';
    case 'MEMBER_JOINED':
      return 'member_joined';
    case 'JOIN_REQUEST_SUBMITTED':
      return 'join_request_submitted';
    case 'JOIN_REQUEST_CANCELLED':
      return 'join_request_cancelled';
    case 'JOIN_REQUEST_APPROVED':
      return 'join_request_approved';
    case 'JOIN_REQUEST_REJECTED':
      return 'join_request_rejected';
    default:
      return action.toLowerCase();
  }
}

// Regra: PLT-TEN-01, A12-03, A13-01 — eventos públicos visíveis a todos os membros
export const PUBLIC_ONBOARDING_AUDIT_ACTIONS: readonly string[] = [
  'CLUB_SELF_PICKED',
  'ADMIN_ASSIGNED',
  'CLUB_INVITE_CLAIMED',
  'CLUB_DRAW_LOCKED',
  'WAITLIST_JOINED',
  'WAITLIST_LEFT',
  'ENTERED_WITHOUT_CLUB',
  'CLUB_RELEASED',
  'CLUB_CHANGED',
  'MEMBER_JOINED',
];

// Regra: PLT-TEN-01, A12-03 — eventos administrativos/privados restritos a OWNER e ADMIN
export const ADMIN_ONBOARDING_AUDIT_ACTIONS: readonly string[] = [
  ...PUBLIC_ONBOARDING_AUDIT_ACTIONS,
  'PREFERENCE_SUBMITTED',
  'PREFERENCE_CANCELLED',
  'PREFERENCE_REJECTED',
  'CLUB_CHANGE_REQUESTED',
  'CLUB_CHANGE_CANCELLED',
  'CLUB_CHANGE_REJECTED',
  'JOIN_REQUEST_SUBMITTED',
  'JOIN_REQUEST_CANCELLED',
  'JOIN_REQUEST_APPROVED',
  'JOIN_REQUEST_REJECTED',
  'CLUB_DRAW_ROUND_OPENED',
  'CLUB_DRAW_MODE_UPDATED',
  'CLUB_DRAW_PARTICIPANT_UPDATED',
];

function resolveDefaultDrawMode(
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
  return policy.respectDivisionsOnDraw ? 'division_pots' : 'top_down_divisions';
}

// Regra: FED-MEM-01..12, FED-INV-01, FIN-AUT-01, PLT-TEN-01, PLT-TEN-02 (A12-02/03/06/09, A13-01/04/09)
@Injectable()
export class GetFederationOnboardingUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly activeDraftSessionChecker: ActiveDraftSessionCheckerPort,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: GetFederationOnboardingRequest,
  ): Promise<GetFederationOnboardingResponse> {
    const record = await this.federationRepository.findByIdWithOwner(
      request.federationId,
    );
    if (!record) {
      throw new FederationNotFoundError();
    }

    const { federation, ownerName } = record;
    const now = this.clock.now();

    const currentMember =
      await this.federationMemberRepository.findByUserAndFederation(
        request.userId,
        federation.id,
      );

    // Regra: PLT-TEN-02 — não-membro nunca vê federação privada
    if (!currentMember && federation.visibility === 'private') {
      throw new FederationNotFoundError();
    }

    const season = await this.findActiveSeasonByFederationUseCase.execute(
      federation.id,
      { includeFinished: true },
    );
    const isLiveDraftPending = deriveIsLiveDraftPending(season);
    const isPreDrawnRoster = deriveIsPreDrawnRoster(season);
    const balanceVisibility = resolveSeasonBalanceVisibility(season);
    const hasActiveDraftSession = season
      ? await this.activeDraftSessionChecker.hasActiveDraftSession(
          federation.id,
          season.id,
        )
      : false;

    // Visitante autenticado em federação pública ou sob aprovação: retorno mínimo sem vazar membros/pedidos privados
    if (!currentMember) {
      const [
        pendingJoin,
        competitions,
        seasonClubs,
        federationMembers,
        activeClubLockedInvites,
        clubAccountsById,
      ] = await Promise.all([
        this.federationJoinRequestRepository.findPendingByUser(
          federation.id,
          request.userId,
        ),
        season
          ? this.listSeasonCompetitionsUseCase.execute(federation.id, season.id)
          : Promise.resolve([]),
        season
          ? this.listSeasonClubsUseCase.execute(federation.id, season.id)
          : Promise.resolve([]),
        this.federationMemberRepository.findManyByFederation(federation.id),
        this.federationInviteRepository.listActiveClubLockedByFederation(
          federation.id,
          now,
        ),
        this.listFederationClubAccountsUseCase.execute(federation.id),
      ]);

      const divisions = competitions
        .filter((comp) => comp.kind === 'league')
        .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99))
        .map((comp) => ({
          id: comp.id,
          name: comp.name,
          acronym: comp.acronym,
          divisionLevel: comp.divisionLevel ?? 1,
          color: comp.color,
          clubsCount: comp.clubsCount,
        }));

      const occupiedClubIds = new Set(
        federationMembers
          .map((item) => item.member.clubId)
          .filter((clubId): clubId is string => clubId !== null),
      );
      const reservedClubIds = new Set(
        activeClubLockedInvites
          .map((invite) => invite.targetClubId)
          .filter((clubId): clubId is string => clubId !== null),
      );
      const divisionById = new Map(divisions.map((d) => [d.id, d]));

      // Regra: A12-09 — sem sentinela 'occupied' em managerId (usa isOccupied) e saldo sob FIN-AUT-01
      const publicClubs: OnboardingClubDto[] = seasonClubs.map((club) => {
        const div = club.divisionCompetitionId
          ? (divisionById.get(club.divisionCompetitionId) ?? divisions[0])
          : divisions[0];
        const isOccupied = occupiedClubIds.has(club.id);
        const financialAccount = clubAccountsById.get(club.id) ?? null;
        const liveBalance =
          financialAccount?.accountingBalance ?? club.initialBudget;
        const canSeeBalance = canViewerSeeOnboardingClubBudget({
          balanceVisibility,
          viewerRole: null,
          viewerClubId: null,
          targetClubId: club.id,
          isOccupied,
        });

        return {
          id: club.id,
          name: club.name,
          abbreviation: club.abbreviation,
          logoUrl: club.logoUrl ?? '',
          divisionId: div?.id ?? 'unassigned',
          divisionName: div?.name ?? 'Divisão Principal',
          divisionLevel: div?.divisionLevel ?? 1,
          budget: canSeeBalance ? bigIntToSafeMonetaryNumber(liveBalance) : 0,
          isBudgetMasked: !canSeeBalance,
          currencySymbol: federation.currencySymbol,
          averageOvr: null,
          squadCount: 0,
          highlightPlayers: [],
          standing: null,
          isEconomyFrozen: club.isEconomyFrozen,
          isOccupied,
          isReservedByInvite: !isOccupied && reservedClubIds.has(club.id),
          managerId: null,
          managerName: null,
          managerUsername: null,
          version: club.version,
        };
      });

      return {
        accessState: pendingJoin ? 'join_request_pending' : 'not_joined',
        federation: {
          id: federation.id,
          name: federation.name,
          slug: federation.slug,
          logo: federation.logoUrl ?? undefined,
          coverImage: federation.coverImageUrl ?? undefined,
          formatLabel: federation.formatLabel ?? 'Master Liga',
          patchLabel: federation.patchUsed,
          organizerName: ownerName,
          visibility: federation.visibility,
          status: federation.status,
          currencySymbol: federation.currencySymbol,
          timezone: federation.timezone,
          policy: federation.clubAssignmentPolicy,
        },
        season: season
          ? {
              id: season.id,
              name: season.name,
              status: season.status,
              isMidSeason: season.status === 'active',
              isPreDrawnRoster,
              isLiveDraftPending,
              hasActiveDraftSession,
            }
          : null,
        membership: null,
        pendingJoinRequest: pendingJoin
          ? {
              id: pendingJoin.id,
              userId: pendingJoin.userId,
              userName: request.userName,
              username: request.username,
              message: pendingJoin.message,
              status: pendingJoin.status,
              reviewedBy: null,
              reviewedAtIso: null,
              createdAtIso: pendingJoin.createdAt.toISOString(),
            }
          : null,
        divisions,
        clubs: publicClubs,
        unassignedMembers: [],
        preferenceRequests: [],
        clubChangeRequests: [],
        joinRequests: [],
        drawSession: null,
        drawRounds: [],
        waitlist: [],
        auditLog: [],
        nowIso: now.toISOString(),
      };
    }

    const isAdminViewer = isFederationAdminRole(currentMember.role);
    const allowedAuditActions = isAdminViewer
      ? ADMIN_ONBOARDING_AUDIT_ACTIONS
      : PUBLIC_ONBOARDING_AUDIT_ACTIONS;

    const [
      members,
      competitions,
      seasonClubs,
      preferenceRows,
      changeRows,
      joinRows,
      allDrawSessions,
      activeClubLockedInvites,
      clubAccountsById,
      auditLogs,
    ] = await Promise.all([
      this.federationMemberRepository.findManyByFederation(federation.id),
      season
        ? this.listSeasonCompetitionsUseCase.execute(federation.id, season.id)
        : Promise.resolve([]),
      season
        ? this.listSeasonClubsUseCase.execute(federation.id, season.id)
        : Promise.resolve([]),
      season
        ? this.clubPreferenceRequestRepository.listBySeason(
            federation.id,
            season.id,
          )
        : Promise.resolve([]),
      season
        ? this.clubChangeRequestRepository.listBySeason(
            federation.id,
            season.id,
          )
        : Promise.resolve([]),
      isAdminViewer
        ? this.federationJoinRequestRepository.listByFederation(federation.id)
        : Promise.resolve([]),
      season
        ? this.clubDrawSessionRepository.listBySeason(federation.id, season.id)
        : Promise.resolve([]),
      this.federationInviteRepository.listActiveClubLockedByFederation(
        federation.id,
        now,
      ),
      this.listFederationClubAccountsUseCase.execute(federation.id),
      // Regra: A12-03 — filtra ações permitidas por papel direto no SQL antes do LIMIT
      this.listFederationAuditLogsUseCase.execute({
        federationId: federation.id,
        actions: allowedAuditActions,
        limit: 30,
      }),
    ]);

    const activeLobbySession =
      allDrawSessions.find((sessionItem) => sessionItem.status === 'lobby') ??
      null;
    const lockedDrawSessions = allDrawSessions.filter(
      (sessionItem) => sessionItem.status === 'locked',
    );
    const currentDrawSession =
      activeLobbySession ??
      lockedDrawSessions[lockedDrawSessions.length - 1] ??
      null;

    const [rosterStatsByClub, drawCheckins, drawLockedAuditLogs] =
      await Promise.all([
        this.getClubsRosterStatsUseCase.execute(
          [federation.id],
          seasonClubs.map((club) => club.id),
          season ? [season.id] : [],
        ),
        currentDrawSession
          ? this.clubDrawSessionRepository.listCheckins(
              federation.id,
              currentDrawSession.id,
            )
          : Promise.resolve([]),
        lockedDrawSessions.length > 0
          ? this.listFederationAuditLogsUseCase.execute({
              federationId: federation.id,
              actions: ['CLUB_DRAW_LOCKED'],
              limit: 50,
            })
          : Promise.resolve([]),
      ]);

    const divisions = competitions
      .filter((comp) => comp.kind === 'league')
      .sort((a, b) => (a.divisionLevel ?? 99) - (b.divisionLevel ?? 99))
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        divisionLevel: comp.divisionLevel ?? 1,
        color: comp.color,
        clubsCount: comp.clubsCount,
      }));
    const divisionById = new Map(divisions.map((div) => [div.id, div]));

    const memberByClubId = new Map(
      members
        .filter((item) => item.member.clubId !== null)
        .map((item) => [item.member.clubId!, item]),
    );
    const userNameByUserId = new Map(
      members.map((item) => [item.member.userId, item.userName]),
    );
    const clubNameById = new Map(
      seasonClubs.map((club) => [club.id, club.name]),
    );
    const reservedClubIds = new Set(
      activeClubLockedInvites
        .map((invite) => invite.targetClubId)
        .filter((clubId): clubId is string => clubId !== null),
    );

    const policy = federation.clubAssignmentPolicy;
    const clubs: OnboardingClubDto[] = seasonClubs.map((club) => {
      const division = club.divisionCompetitionId
        ? (divisionById.get(club.divisionCompetitionId) ?? divisions[0])
        : divisions[0];
      const manager = memberByClubId.get(club.id) ?? null;
      const isOccupied = manager !== null;
      const rosterStats = rosterStatsByClub.get(club.id);

      // Regra: FED-MEM-02 — máscara server-side apenas em clubes vagos de balanced_auto + pre_deploy
      const shouldMaskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: policy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: policy.mode,
        viewerRole: currentMember.role,
        viewerClubId: currentMember.clubId,
        clubId: club.id,
        isOccupied,
      });

      // Regra: FIN-AUT-01 (A12-09) — saldo vivo de ClubFinancialAccount sob balanceVisibility
      const financialAccount = clubAccountsById.get(club.id) ?? null;
      const liveBalance =
        financialAccount?.accountingBalance ?? club.initialBudget;
      const canSeeBalance = canViewerSeeOnboardingClubBudget({
        balanceVisibility,
        viewerRole: currentMember.role,
        viewerClubId: currentMember.clubId,
        targetClubId: club.id,
        isOccupied,
      });

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName: division?.name ?? 'Divisão Principal',
        divisionLevel: division?.divisionLevel ?? 1,
        budget: canSeeBalance ? bigIntToSafeMonetaryNumber(liveBalance) : 0,
        isBudgetMasked: !canSeeBalance,
        currencySymbol: federation.currencySymbol,
        averageOvr: shouldMaskRoster ? null : (rosterStats?.averageOvr ?? null),
        squadCount: rosterStats?.squadCount ?? 0,
        highlightPlayers: shouldMaskRoster
          ? []
          : (rosterStats?.highlightPlayers ?? []).map((hp) => ({
              id: hp.playerId,
              name: hp.name,
              position: hp.position,
              overall: hp.overall,
              isPreAllocated: hp.isPreAllocated,
            })),
        standing: null,
        isEconomyFrozen: club.isEconomyFrozen,
        isOccupied,
        isReservedByInvite: !isOccupied && reservedClubIds.has(club.id),
        managerId: manager?.member.id ?? null,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
        version: club.version,
      };
    });

    // Regra: A12-06 — expõe lista de membros sem clube exclusivamente para OWNER/ADMIN (Atribuição Direta)
    const unassignedMembers: OnboardingUnassignedMemberDto[] = isAdminViewer
      ? members
          .filter((item) => item.member.clubId === null)
          .map((item) => ({
            memberId: item.member.id,
            userId: item.member.userId,
            memberName: item.userName,
            memberUsername: item.username,
            role: item.member.role,
            status: item.member.status,
            waitlistPosition: item.member.waitlistPosition,
            joinedAtIso: item.member.joinedAt.toISOString(),
          }))
      : [];

    const visiblePreferences = (
      isAdminViewer
        ? preferenceRows
        : preferenceRows.filter(
            (row) => row.request.memberId === currentMember.id,
          )
    ).map((row) => ({
      id: row.request.id,
      memberId: row.request.memberId,
      memberName: row.memberName,
      memberUsername: row.memberUsername,
      preferredClubIds: row.request.preferredClubIds,
      anyAvailableClub: row.request.anyAvailableClub,
      note: row.request.note ?? '',
      status: row.request.status,
      assignedClubId: row.request.assignedClubId,
      submittedAtIso: row.request.createdAt.toISOString(),
      resolvedAtIso: row.request.resolvedAt?.toISOString() ?? null,
      resolvedBy: row.resolvedByName,
    }));

    const visibleChangeRequests = (
      isAdminViewer
        ? changeRows
        : changeRows.filter((row) => row.request.memberId === currentMember.id)
    ).map((row) => ({
      id: row.request.id,
      memberId: row.request.memberId,
      memberName: row.memberName,
      memberUsername: row.memberUsername,
      currentClubId: row.request.currentClubId,
      currentClubName:
        clubNameById.get(row.request.currentClubId) ??
        row.request.currentClubId,
      requestedClubId: row.request.requestedClubId,
      requestedClubName: row.request.requestedClubId
        ? (clubNameById.get(row.request.requestedClubId) ??
          row.request.requestedClubId)
        : null,
      reason: row.request.reason ?? '',
      status: row.request.status,
      submittedAtIso: row.request.createdAt.toISOString(),
      reviewedAtIso: row.request.reviewedAt?.toISOString() ?? null,
      reviewedBy: row.reviewedByName,
    }));

    const visibleJoinRequests: OnboardingJoinRequestDto[] = joinRows.map(
      (row) => ({
        id: row.request.id,
        userId: row.request.userId,
        userName: row.userName,
        username: row.username,
        message: row.request.message,
        status: row.request.status,
        reviewedBy: row.reviewedByName,
        reviewedAtIso: row.request.reviewedAt?.toISOString() ?? null,
        createdAtIso: row.request.createdAt.toISOString(),
      }),
    );

    // Extrai adminTag de logs CLUB_DRAW_LOCKED (se informada no lock) para verificação pós-lock no cliente
    const adminTagBySessionId = new Map<string, string | null>();
    for (const log of drawLockedAuditLogs) {
      if (log.action === 'CLUB_DRAW_LOCKED') {
        const meta = log.metadata ?? {};
        const tag =
          typeof meta['adminTag'] === 'string' ? meta['adminTag'] : null;
        adminTagBySessionId.set(log.entityId, tag);
      }
    }

    const drawRounds: OnboardingLockedDrawRoundDto[] = lockedDrawSessions.map(
      (locked) => ({
        id: locked.id,
        roundNumber: locked.roundNumber,
        drawMode: locked.drawMode,
        seed: locked.seed,
        serverNonce: locked.serverNonce,
        adminTag: adminTagBySessionId.get(locked.id) ?? null,
        fingerprint: locked.fingerprint ?? '',
        respectDivisions: locked.respectDivisions,
        pairs: locked.pairs,
        unassignedClubIds: locked.unassignedClubIds,
        unassignedMemberIds: locked.unassignedMemberIds,
        executedAtIso: (locked.executedAt ?? locked.updatedAt).toISOString(),
      }),
    );

    const checkinByMemberId = new Map(drawCheckins.map((c) => [c.memberId, c]));
    const isCurrentDrawLocked = currentDrawSession?.status === 'locked';

    // Regra: A13-09 — participantes enriquecidos com role, memberStatus e potDivisionId
    const drawParticipants: OnboardingDrawParticipantDto[] = members
      .filter((item) => {
        if (isCurrentDrawLocked && currentDrawSession) {
          return (
            checkinByMemberId.has(item.member.id) ||
            currentDrawSession.pairs.some(
              (p) => p.memberId === item.member.id,
            ) ||
            currentDrawSession.unassignedMemberIds.includes(item.member.id)
          );
        }
        return item.member.clubId === null;
      })
      .map((item) => {
        const checkin = checkinByMemberId.get(item.member.id) ?? null;
        return {
          memberId: item.member.id,
          memberName: item.userName,
          memberUsername: item.username,
          role: item.member.role,
          memberStatus: item.member.status,
          checkedIn: checkin !== null,
          checkedInAtIso: checkin?.checkedInAt.toISOString() ?? null,
          potDivisionId: checkin?.potDivisionId ?? null,
        };
      });

    const defaultDrawMode = resolveDefaultDrawMode(policy, divisions.length);
    const activeDrawMode: ClubDrawMode =
      divisions.length <= 1
        ? 'random_all'
        : (currentDrawSession?.drawMode ?? defaultDrawMode);

    const potValidation =
      season && !isCurrentDrawLocked
        ? validateClubDrawPots({
            clubs: clubs.map((club) => ({
              id: club.id,
              name: club.name,
              abbreviation: club.abbreviation,
              divisionId: club.divisionId,
              divisionName: club.divisionName,
              divisionLevel: club.divisionLevel,
              managerId: club.managerId,
              isReservedByInvite: club.isReservedByInvite,
            })),
            participants: drawParticipants.map((p) => ({
              memberId: p.memberId,
              memberName: p.memberName,
              memberUsername: p.memberUsername,
              checkedIn: p.checkedIn,
              potDivisionId: p.potDivisionId,
            })),
            drawMode: activeDrawMode,
          })
        : null;

    // Regra: FED-MEM-05 (A13-01, A13-02) — sorteio 100% cego pré-lock:
    // enquanto status === 'lobby', NUNCA retorna seed, serverNonce, fingerprint nem pairs.
    const drawSession: OnboardingDrawSessionDto | null = season
      ? {
          id: currentDrawSession?.id ?? null,
          roundNumber: currentDrawSession?.roundNumber ?? 1,
          drawMode: activeDrawMode,
          seed: isCurrentDrawLocked ? (currentDrawSession?.seed ?? null) : null,
          serverNonce: isCurrentDrawLocked
            ? (currentDrawSession?.serverNonce ?? null)
            : null,
          adminTag:
            isCurrentDrawLocked && currentDrawSession
              ? (adminTagBySessionId.get(currentDrawSession.id) ?? null)
              : null,
          fingerprint: isCurrentDrawLocked
            ? (currentDrawSession?.fingerprint ?? null)
            : null,
          respectDivisions: activeDrawMode !== 'random_all',
          status: currentDrawSession?.status ?? 'lobby',
          pairs: isCurrentDrawLocked ? (currentDrawSession?.pairs ?? []) : [],
          unassignedClubIds: isCurrentDrawLocked
            ? (currentDrawSession?.unassignedClubIds ?? [])
            : [],
          unassignedMemberIds: isCurrentDrawLocked
            ? (currentDrawSession?.unassignedMemberIds ?? [])
            : [],
          executedAtIso: isCurrentDrawLocked
            ? (currentDrawSession?.executedAt?.toISOString() ?? null)
            : null,
          participants: drawParticipants,
          potValidation,
        }
      : null;

    const waitlist = members
      .filter((item) => item.member.status === 'waitlist')
      .sort(
        (a, b) =>
          (a.member.waitlistPosition ?? Number.MAX_SAFE_INTEGER) -
          (b.member.waitlistPosition ?? Number.MAX_SAFE_INTEGER),
      )
      .map((item, idx) => ({
        memberId: item.member.id,
        memberName: item.userName,
        memberUsername: item.username,
        joinedAtIso: item.member.updatedAt.toISOString(),
        position: item.member.waitlistPosition ?? idx + 1,
      }));

    const allowedAuditSet = new Set<string>(allowedAuditActions);
    const mappedAuditLog = auditLogs
      .filter((log) => allowedAuditSet.has(log.action))
      .map((log) => {
        const meta = log.metadata ?? {};
        return {
          id: log.id,
          action: mapOnboardingAuditAction(log.action),
          actorName:
            (log.actorUserId
              ? userNameByUserId.get(log.actorUserId)
              : undefined) ??
            (typeof meta['actorName'] === 'string'
              ? meta['actorName']
              : 'Sistema'),
          summary:
            typeof meta['summary'] === 'string'
              ? meta['summary']
              : `${log.action} em ${log.entityType}.`,
          timestampIso: log.createdAt.toISOString(),
          clubId: typeof meta['clubId'] === 'string' ? meta['clubId'] : null,
          // Regra: A13-01 — seed nunca aparece em logs que não sejam CLUB_DRAW_LOCKED
          seed:
            log.action === 'CLUB_DRAW_LOCKED' &&
            typeof meta['seed'] === 'string'
              ? meta['seed']
              : null,
        };
      });

    return {
      accessState: 'member',
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        logo: federation.logoUrl ?? undefined,
        coverImage: federation.coverImageUrl ?? undefined,
        formatLabel: federation.formatLabel ?? 'Master Liga',
        patchLabel: federation.patchUsed,
        organizerName: ownerName,
        visibility: federation.visibility,
        status: federation.status,
        currencySymbol: federation.currencySymbol,
        timezone: federation.timezone,
        policy,
      },
      season: season
        ? {
            id: season.id,
            name: season.name,
            status: season.status,
            isMidSeason: season.status === 'active',
            isPreDrawnRoster,
            isLiveDraftPending,
            hasActiveDraftSession,
          }
        : null,
      membership: {
        memberId: currentMember.id,
        role: currentMember.role,
        status: currentMember.status,
        clubId: currentMember.clubId,
        bindingOrigin: currentMember.bindingOrigin,
        waitlistPosition: currentMember.waitlistPosition,
      },
      pendingJoinRequest: null,
      divisions,
      clubs,
      unassignedMembers,
      preferenceRequests: visiblePreferences,
      clubChangeRequests: visibleChangeRequests,
      joinRequests: visibleJoinRequests,
      drawSession,
      drawRounds,
      waitlist,
      auditLog: mappedAuditLog,
      nowIso: now.toISOString(),
    };
  }
}
