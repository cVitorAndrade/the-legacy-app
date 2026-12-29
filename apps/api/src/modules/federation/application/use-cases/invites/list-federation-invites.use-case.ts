import { Injectable } from '@nestjs/common';
import { ListFederationAuditLogsUseCase } from 'src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import {
  GetClubsRosterStatsUseCase,
  ListSeasonClubsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case';
import { FederationNotFoundError } from 'src/modules/federation/application/errors/federation-not-found.error';
import { assertFederationAdminRole } from 'src/modules/federation/application/policies/assert-federation-admin-role';
import { ClubAssignmentPolicy } from 'src/modules/federation/domain/enums/federation.enum';
import { FederationInviteRepository } from 'src/modules/federation/domain/repositories/federation-invite.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { canManageFederationInvites } from 'src/modules/federation/domain/services/federation-rbac.policy';
import {
  canViewerSeeOnboardingClubBudget,
  resolveSeasonBalanceVisibility,
} from 'src/modules/federation/domain/services/onboarding-club-visibility.policy';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import {
  FederationInviteResponseDto,
  INVITE_AUDIT_ACTION_NAMES,
  InviteAuditEntryResponseDto,
  InviteClubLookupItem,
  mapAuditLogsToInviteAuditEntries,
  mapInviteWithDetailsToResponse,
} from './invite-projection.helper';

export interface ListFederationInvitesRequest {
  federationId: string;
  actorRole: FederationMemberRole;
  actorClubId?: string | null;
}

export interface ListFederationInvitesClubDto {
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

export interface ListFederationInvitesResponse {
  actorRole: FederationMemberRole;
  canManageInvites: boolean;
  federation: {
    id: string;
    name: string;
    slug: string;
    logo?: string;
    patchLabel: string;
    seasonLabel: string;
    timezone: string;
    policy: ClubAssignmentPolicy;
  };
  clubs: ListFederationInvitesClubDto[];
  invites: FederationInviteResponseDto[];
  auditLog: InviteAuditEntryResponseDto[];
  nowIso: string;
}

// Regra: FED-INV-03, PLT-TEN-01, T05-05, A12-01, A12-03, A12-09
@Injectable()
export class ListFederationInvitesUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationInviteRepository: FederationInviteRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: ListFederationInvitesRequest,
  ): Promise<ListFederationInvitesResponse> {
    // Regra: FED-INV-03, T05-05 — listagem de convites é exclusiva de OWNER e ADMIN
    assertFederationAdminRole(request.actorRole);

    const record = await this.federationRepository.findByIdWithOwner(
      request.federationId,
    );
    if (!record) {
      throw new FederationNotFoundError();
    }

    const { federation } = record;
    const now = this.clock.now();

    const [members, season, inviteRecords, clubAccountsById, auditLogs] =
      await Promise.all([
        this.federationMemberRepository.findManyByFederation(federation.id),
        this.findActiveSeasonByFederationUseCase.execute(federation.id, {
          includeFinished: true,
        }),
        this.federationInviteRepository.listByFederationWithDetails(
          federation.id,
        ),
        this.listFederationClubAccountsUseCase.execute(federation.id),
        // Regra: A12-03 — filtra ações de convites direto no SQL antes do LIMIT
        this.listFederationAuditLogsUseCase.execute({
          federationId: federation.id,
          actions: INVITE_AUDIT_ACTION_NAMES,
          limit: 50,
        }),
      ]);

    const [competitions, seasonClubs] = season
      ? await Promise.all([
          this.listSeasonCompetitionsUseCase.execute(federation.id, season.id),
          this.listSeasonClubsUseCase.execute(federation.id, season.id),
        ])
      : [[], []];

    const rosterStatsByClub = await this.getClubsRosterStatsUseCase.execute(
      [federation.id],
      seasonClubs.map((club) => club.id),
      season ? [season.id] : [],
    );

    const divisionById = new Map(
      competitions
        .filter((comp) => comp.kind === 'league')
        .map((comp) => [comp.id, comp]),
    );
    const defaultDivision = competitions.find((comp) => comp.kind === 'league');

    const memberByClubId = new Map(
      members
        .filter((item) => item.member.clubId !== null)
        .map((item) => [item.member.clubId!, item]),
    );
    const userNameByUserId = new Map(
      members.map((item) => [item.member.userId, item.userName]),
    );

    const reservedClubIds = new Set(
      inviteRecords
        .filter(
          (item) =>
            item.invite.kind === 'club_locked' &&
            item.invite.targetClubId !== null &&
            item.invite.getEffectiveStatus({
              now,
              targetClubOccupied: memberByClubId.has(item.invite.targetClubId),
            }) === 'active',
        )
        .map((item) => item.invite.targetClubId!),
    );

    const isPreDrawnRoster = deriveIsPreDrawnRoster(season);
    const balanceVisibility = resolveSeasonBalanceVisibility(season);

    const clubLookup = new Map<string, InviteClubLookupItem>();
    const clubs: ListFederationInvitesClubDto[] = seasonClubs.map((club) => {
      const division = club.divisionCompetitionId
        ? (divisionById.get(club.divisionCompetitionId) ?? defaultDivision)
        : defaultDivision;
      const manager = memberByClubId.get(club.id) ?? null;
      const isOccupied = manager !== null;
      const rosterStats = rosterStatsByClub.get(club.id);
      const divisionName = division?.name ?? 'Divisão Principal';
      const maskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: federation.clubAssignmentPolicy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: federation.clubAssignmentPolicy.mode,
        viewerRole: request.actorRole,
        viewerClubId: request.actorClubId ?? null,
        clubId: club.id,
        isOccupied,
      });

      // Regra: FIN-AUT-01, A12-09 — saldo vivo do ledger com fallback seguro
      const financialAccount = clubAccountsById.get(club.id) ?? null;
      const liveBalance =
        financialAccount?.accountingBalance ?? club.initialBudget;
      const canSeeBalance = canViewerSeeOnboardingClubBudget({
        balanceVisibility,
        viewerRole: request.actorRole,
        viewerClubId: request.actorClubId ?? null,
        targetClubId: club.id,
        isOccupied,
      });

      clubLookup.set(club.id, {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        divisionName,
        isOccupied,
      });

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? 'unassigned',
        divisionName,
        divisionLevel: division?.divisionLevel ?? 1,
        budget: canSeeBalance ? bigIntToSafeMonetaryNumber(liveBalance) : 0,
        isBudgetMasked: !canSeeBalance,
        currencySymbol: federation.currencySymbol,
        averageOvr: maskRoster ? null : (rosterStats?.averageOvr ?? null),
        squadCount: rosterStats?.squadCount ?? 0,
        highlightPlayers: maskRoster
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

    const invites = inviteRecords.map((item) =>
      mapInviteWithDetailsToResponse({
        record: item,
        clubLookup,
        now,
      }),
    );

    const auditLog = mapAuditLogsToInviteAuditEntries({
      auditLogs,
      userNameByUserId,
    });

    return {
      actorRole: request.actorRole,
      canManageInvites: canManageFederationInvites(request.actorRole),
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        logo: federation.logoUrl ?? undefined,
        patchLabel: federation.patchUsed,
        seasonLabel: season?.name ?? 'Temporada 01',
        timezone: federation.timezone,
        policy: federation.clubAssignmentPolicy,
      },
      clubs,
      invites,
      auditLog,
      nowIso: now.toISOString(),
    };
  }
}
