import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import {
  ClubAssignmentPolicy,
  FederationStatus,
  FederationVisibility,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubDrawSessionRepository } from 'src/modules/federation/domain/repositories/club-draw-session.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import {
  ClubDrawPairRecord,
  DEFAULT_CLUB_DRAW_SEED,
} from 'src/modules/federation/domain/services/club-draw.service';
import { shouldMaskClubRoster } from 'src/modules/federation/domain/services/roster-visibility.service';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { deriveIsLiveDraftPending } from '../list-user-federations/list-user-federations.use-case';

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

export interface OnboardingDrawSessionDto {
  id: string | null;
  seed: string;
  fingerprint: string | null;
  respectDivisions: boolean;
  status: 'lobby' | 'locked' | 'cancelled';
  pairs: ClubDrawPairRecord[];
  executedAtIso: string | null;
  participants: Array<{
    memberId: string;
    memberName: string;
    memberUsername: string;
    checkedIn: boolean;
    checkedInAtIso: string | null;
  }>;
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
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    name: string;
    status: string;
    isMidSeason: boolean;
    isPreDrawnRoster: boolean;
    isLiveDraftPending: boolean;
  } | null;
  membership: {
    memberId: string;
    role: FederationMemberRole;
    status: string;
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
  preferenceRequests: OnboardingPreferenceRequestDto[];
  clubChangeRequests: OnboardingClubChangeRequestDto[];
  joinRequests: OnboardingJoinRequestDto[];
  drawSession: OnboardingDrawSessionDto | null;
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

function toSafeMonetaryNumber(value: bigint): number {
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric)) {
    throw new RangeError(
      `Valor monetário ${value.toString()} excede Number.MAX_SAFE_INTEGER.`,
    );
  }
  return numeric;
}

function mapOnboardingAuditAction(action: string): string {
  switch (action) {
    case 'CLUB_SELF_PICKED':
      return 'self_pick_claimed';
    case 'PREFERENCE_SUBMITTED':
      return 'preference_submitted';
    case 'PREFERENCE_CANCELLED':
      return 'preference_cancelled';
    case 'ADMIN_ASSIGNED':
    case 'CLUB_CHANGED':
      return 'admin_assigned';
    case 'CLUB_INVITE_CLAIMED':
      return 'club_invite_claimed';
    case 'CLUB_DRAW_LOCKED':
      return 'club_draw_locked';
    case 'WAITLIST_JOINED':
      return 'waitlist_joined';
    case 'WAITLIST_LEFT':
      return 'waitlist_left';
    case 'ENTERED_WITHOUT_CLUB':
      return 'entered_without_club';
    case 'CLUB_RELEASED':
      return 'club_released';
    default:
      return 'admin_assigned';
  }
}

const ONBOARDING_AUDIT_ACTIONS = new Set<string>([
  'CLUB_SELF_PICKED',
  'PREFERENCE_SUBMITTED',
  'PREFERENCE_CANCELLED',
  'PREFERENCE_REJECTED',
  'ADMIN_ASSIGNED',
  'CLUB_INVITE_CLAIMED',
  'CLUB_DRAW_SEED_UPDATED',
  'CLUB_DRAW_LOCKED',
  'WAITLIST_JOINED',
  'WAITLIST_LEFT',
  'ENTERED_WITHOUT_CLUB',
  'CLUB_CHANGE_REQUESTED',
  'CLUB_CHANGE_CANCELLED',
  'CLUB_CHANGE_REJECTED',
  'CLUB_RELEASED',
  'CLUB_CHANGED',
  'MEMBER_JOINED',
  'JOIN_REQUEST_APPROVED',
  'JOIN_REQUEST_REJECTED',
]);

// Regra: FED-MEM-01..12, PLT-TEN-01, PLT-TEN-02
@Injectable()
export class GetFederationOnboardingUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
    private readonly clubDrawSessionRepository: ClubDrawSessionRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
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
    );
    const isLiveDraftPending = deriveIsLiveDraftPending(season);
    const isPreDrawnRoster = !isLiveDraftPending;

    // Visitante autenticado em federação pública ou sob aprovação: retorno mínimo sem vazar membros/pedidos privados
    if (!currentMember) {
      const pendingJoin =
        await this.federationJoinRequestRepository.findPendingByUser(
          federation.id,
          request.userId,
        );

      const [competitions, seasonClubs, federationMembers] = await Promise.all([
        season
          ? this.listSeasonCompetitionsUseCase.execute(federation.id, season.id)
          : Promise.resolve([]),
        season
          ? this.listSeasonClubsUseCase.execute(federation.id, season.id)
          : Promise.resolve([]),
        this.federationMemberRepository.findManyByFederation(federation.id),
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
      const divisionById = new Map(divisions.map((d) => [d.id, d]));

      // Expõe apenas lista básica de clubes com ocupação real sem vazar identidades de membros ou elencos
      const publicClubs: OnboardingClubDto[] = seasonClubs.map((club) => {
        const div = club.divisionCompetitionId
          ? (divisionById.get(club.divisionCompetitionId) ?? divisions[0])
          : divisions[0];
        return {
          id: club.id,
          name: club.name,
          abbreviation: club.abbreviation,
          logoUrl: club.logoUrl ?? '',
          divisionId: div?.id ?? 'unassigned',
          divisionName: div?.name ?? 'Divisão Principal',
          divisionLevel: div?.divisionLevel ?? 1,
          budget: toSafeMonetaryNumber(club.initialBudget),
          currencySymbol: federation.currencySymbol,
          averageOvr: null,
          squadCount: 0,
          highlightPlayers: [],
          standing: null,
          isEconomyFrozen: club.isEconomyFrozen,
          managerId: occupiedClubIds.has(club.id) ? 'occupied' : null,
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
        preferenceRequests: [],
        clubChangeRequests: [],
        joinRequests: [],
        drawSession: null,
        waitlist: [],
        auditLog: [],
        nowIso: now.toISOString(),
      };
    }

    const isAdminViewer =
      currentMember.role === FederationMemberRole.OWNER ||
      currentMember.role === FederationMemberRole.ADMIN;

    const [
      members,
      competitions,
      seasonClubs,
      preferenceRows,
      changeRows,
      joinRows,
      latestDrawSession,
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
        ? this.clubDrawSessionRepository.findLatestBySeason(
            federation.id,
            season.id,
          )
        : Promise.resolve(null),
      this.listFederationAuditLogsUseCase.execute({
        federationId: federation.id,
        limit: 30,
      }),
    ]);

    const [rosterStatsByClub, drawCheckins] = await Promise.all([
      this.getClubsRosterStatsUseCase.execute(
        [federation.id],
        seasonClubs.map((club) => club.id),
        season ? [season.id] : [],
      ),
      latestDrawSession
        ? this.clubDrawSessionRepository.listCheckins(
            federation.id,
            latestDrawSession.id,
          )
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

    const policy = federation.clubAssignmentPolicy;
    const clubs: OnboardingClubDto[] = seasonClubs.map((club) => {
      const division = club.divisionCompetitionId
        ? (divisionById.get(club.divisionCompetitionId) ?? divisions[0])
        : divisions[0];
      const manager = memberByClubId.get(club.id) ?? null;
      const rosterStats = rosterStatsByClub.get(club.id);

      // Máscara server-side real de elenco pré-sorteado (função pura canônica do domínio)
      const shouldMaskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: policy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: policy.mode,
        viewerRole: currentMember.role,
        viewerClubId: currentMember.clubId,
        clubId: club.id,
      });

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName: division?.name ?? 'Divisão Principal',
        divisionLevel: division?.divisionLevel ?? 1,
        budget: toSafeMonetaryNumber(club.initialBudget),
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
        managerId: manager?.member.id ?? null,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
        version: club.version,
      };
    });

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

    const checkinByMemberId = new Map(drawCheckins.map((c) => [c.memberId, c]));
    // Participantes do sorteio: membros sem clube (ou já sorteados nesta sessão travada)
    const drawParticipants = members
      .filter((item) => {
        if (latestDrawSession?.status === 'locked') {
          return (
            checkinByMemberId.has(item.member.id) ||
            latestDrawSession.pairs.some((p) => p.memberId === item.member.id)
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
          checkedIn: checkin !== null,
          checkedInAtIso: checkin?.checkedInAt.toISOString() ?? null,
        };
      });

    const defaultSeedFromSeason =
      typeof season?.draftConfig['seed'] === 'string' &&
      season.draftConfig['seed'].trim().length > 0
        ? season.draftConfig['seed'].trim().slice(0, 40)
        : DEFAULT_CLUB_DRAW_SEED;

    const drawSession: OnboardingDrawSessionDto | null = season
      ? {
          id: latestDrawSession?.id ?? null,
          seed: latestDrawSession?.seed ?? defaultSeedFromSeason,
          fingerprint: latestDrawSession?.fingerprint ?? null,
          respectDivisions:
            latestDrawSession?.respectDivisions ??
            policy.respectDivisionsOnDraw,
          status: latestDrawSession?.status ?? 'lobby',
          pairs: latestDrawSession?.pairs ?? [],
          executedAtIso: latestDrawSession?.executedAt?.toISOString() ?? null,
          participants: drawParticipants,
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

    const mappedAuditLog = auditLogs
      .filter((log) => ONBOARDING_AUDIT_ACTIONS.has(log.action))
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
          seed: typeof meta['seed'] === 'string' ? meta['seed'] : null,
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
      preferenceRequests: visiblePreferences,
      clubChangeRequests: visibleChangeRequests,
      joinRequests: visibleJoinRequests,
      drawSession,
      waitlist,
      auditLog: mappedAuditLog,
      nowIso: now.toISOString(),
    };
  }
}
