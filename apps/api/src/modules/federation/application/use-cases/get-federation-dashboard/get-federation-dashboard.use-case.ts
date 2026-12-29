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
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import {
  canViewerSeeClubFinance,
  canViewerSeeFinanceAuditLog,
} from 'src/modules/finance/domain/services/finance-policy.service';
import { FindActiveSeasonByFederationUseCase } from 'src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';
import {
  MarketWindowStatus,
  deriveMarketWindowStatus,
} from '../list-user-federations/list-user-federations.use-case';

export interface GetFederationDashboardRequest {
  federationId: string;
  userId: string;
}

export interface FederationDashboardClubItem {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string;
  divisionName: string;
  divisionLevel: number;
  budget: number;
  isBudgetMasked: boolean;
  availableBalance: number | null;
  escrowReserved: number | null;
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

export interface FederationDashboardResponse {
  federation: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo?: string;
    coverImage?: string;
    established: string;
    status: FederationStatus;
    verified: boolean;
    formatLabel: string;
    connectionType: string | null;
    economyModel: string | null;
    scheduleCadence: string | null;
    organizerName: string;
    policy: ClubAssignmentPolicy;
  };
  season: {
    id: string;
    number: number;
    name: string;
    status: string;
    patchLabel: string;
    currencySymbol: string;
    isLiveDraftPending: boolean;
    marketStatus: MarketWindowStatus;
    draftSeed: string;
  } | null;
  membership: {
    memberId: string;
    role: FederationMemberRole;
    status: string;
    clubId: string | null;
    bindingOrigin: string | null;
    waitlistPosition: number | null;
  };
  divisions: Array<{
    id: string;
    name: string;
    acronym: string;
    divisionLevel: number;
    color: string;
    clubsCount: number;
  }>;
  cups: Array<{
    id: string;
    name: string;
    acronym: string;
    category: string;
    format: string;
    clubsCount: number;
  }>;
  clubs: FederationDashboardClubItem[];
  occupancy: {
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
    occupancyPercent: number;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    actorName: string;
    summary: string;
    timestampIso: string;
  }>;
}

function formatAuditSummary(action: string, entityType: string): string {
  switch (action) {
    case 'FEDERATION_DEPLOYED':
      return 'Federação provisionada e temporada inicial criada.';
    case 'CLUB_BOUND':
      return 'Técnico vinculado a um clube na temporada.';
    case 'INVITE_CREATED':
      return 'Novo código de convite emitido pela administração.';
    default:
      return `${action} em ${entityType}.`;
  }
}

@Injectable()
export class GetFederationDashboardUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonByFederationUseCase: FindActiveSeasonByFederationUseCase,
    private readonly listSeasonCompetitionsUseCase: ListSeasonCompetitionsUseCase,
    private readonly listSeasonClubsUseCase: ListSeasonClubsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationAuditLogsUseCase: ListFederationAuditLogsUseCase,
  ) {}

  async execute(
    request: GetFederationDashboardRequest,
  ): Promise<FederationDashboardResponse> {
    const record = await this.federationRepository.findByIdWithOwner(
      request.federationId,
    );
    if (!record) {
      throw new FederationNotFoundError();
    }

    const { federation, ownerName } = record;
    const members = await this.federationMemberRepository.findManyByFederation(
      federation.id,
    );

    const currentMember = members.find(
      (item) => item.member.userId === request.userId,
    );
    if (!currentMember) {
      throw new FederationNotFoundError();
    }

    const [season, auditLogs, clubAccountsById] = await Promise.all([
      this.findActiveSeasonByFederationUseCase.execute(federation.id, {
        includeFinished: true,
      }),
      this.listFederationAuditLogsUseCase.execute({
        federationId: federation.id,
        limit: 15,
      }),
      this.listFederationClubAccountsUseCase.execute(federation.id),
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

    const memberByClubId = new Map(
      members
        .filter((m) => m.member.clubId !== null)
        .map((m) => [m.member.clubId!, m]),
    );
    const memberByUserId = new Map(members.map((m) => [m.member.userId, m]));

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

    const cups = competitions
      .filter((comp) => comp.kind === 'cup')
      .map((comp) => ({
        id: comp.id,
        name: comp.name,
        acronym: comp.acronym,
        category: comp.category ?? 'secondary',
        format: comp.format,
        clubsCount: comp.clubsCount,
      }));

    const isPreDrawnRoster = deriveIsPreDrawnRoster(season);
    const currencySymbol = federation.currencySymbol;
    const balanceVisibility =
      season?.financesConfig?.['balanceVisibility'] === 'club_and_admins'
        ? 'club_and_admins'
        : 'public';
    const clubs: FederationDashboardClubItem[] = seasonClubs.map((club) => {
      const division = club.divisionCompetitionId
        ? (divisionById.get(club.divisionCompetitionId) ?? null)
        : null;
      const manager = memberByClubId.get(club.id) ?? null;
      const rosterStats = rosterStatsByClub.get(club.id);
      const financialAccount = clubAccountsById.get(club.id) ?? null;
      // Regra: PLT-TEN-02 / balanceVisibility — mascara saldo real de rivais quando política for club_and_admins
      const canSeeBalance = canViewerSeeClubFinance({
        balanceVisibility,
        viewerRole: currentMember.member.role,
        viewerClubId: currentMember.member.clubId,
        targetClubId: club.id,
      });
      const liveAccountingBalance =
        financialAccount?.accountingBalance ?? club.initialBudget;
      const liveAvailableBalance =
        financialAccount?.availableBalance ?? club.initialBudget;
      const liveEscrowReserved = financialAccount?.escrowReserved ?? 0n;
      // Regra: FED-MEM-02 — garante que GET /dashboard respeita hidePreDrawnRoster server-side
      const maskRoster = shouldMaskClubRoster({
        hidePreDrawnRoster: federation.clubAssignmentPolicy.hidePreDrawnRoster,
        isPreDrawnRoster,
        assignmentMode: federation.clubAssignmentPolicy.mode,
        viewerRole: currentMember.member.role,
        viewerClubId: currentMember.member.clubId,
        clubId: club.id,
        isOccupied: manager !== null,
      });

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? '',
        divisionId: division?.id ?? divisions[0]?.id ?? 'unassigned',
        divisionName:
          division?.name ?? divisions[0]?.name ?? 'Divisão Principal',
        divisionLevel: division?.divisionLevel ?? 1,
        budget: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveAccountingBalance)
          : 0,
        isBudgetMasked: !canSeeBalance,
        availableBalance: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveAvailableBalance)
          : null,
        escrowReserved: canSeeBalance
          ? bigIntToSafeMonetaryNumber(liveEscrowReserved)
          : null,
        currencySymbol,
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
        managerId: manager?.member.userId ?? null,
        managerName: manager?.userName ?? null,
        managerUsername: manager?.username ?? null,
        version: club.version,
      };
    });

    const totalClubs = clubs.length;
    const occupiedClubs = clubs.filter((c) => c.managerId !== null).length;
    const vacantClubs = Math.max(0, totalClubs - occupiedClubs);
    const occupancyPercent =
      totalClubs > 0 ? Math.round((occupiedClubs / totalClubs) * 100) : 0;

    const isLiveDraftPending = deriveIsLiveDraftPending(season);
    const currentClub = currentMember.member.clubId
      ? (clubs.find((c) => c.id === currentMember.member.clubId) ?? null)
      : null;
    const marketStatus = deriveMarketWindowStatus(
      season,
      isLiveDraftPending,
      currentClub?.isEconomyFrozen ?? false,
    );

    const draftSeedValue = season?.draftConfig['seed'];
    const draftSeed =
      typeof draftSeedValue === 'string' && draftSeedValue.trim().length > 0
        ? draftSeedValue
        : 'LEGACY-2026';

    return {
      federation: {
        id: federation.id,
        name: federation.name,
        slug: federation.slug,
        description: federation.description,
        logo: federation.logoUrl ?? undefined,
        coverImage: federation.coverImageUrl ?? undefined,
        established: String(federation.createdAt.getUTCFullYear()),
        status: federation.status,
        verified: federation.verified,
        formatLabel: federation.formatLabel ?? 'Master Liga',
        connectionType: federation.connectionType,
        economyModel: federation.economyModel,
        scheduleCadence: federation.scheduleCadence,
        organizerName: ownerName,
        policy: federation.clubAssignmentPolicy,
      },
      season: season
        ? {
            id: season.id,
            number: season.number,
            name: season.name,
            status: season.status,
            patchLabel: federation.patchUsed,
            currencySymbol,
            isLiveDraftPending,
            marketStatus,
            draftSeed,
          }
        : null,
      membership: {
        memberId: currentMember.member.id,
        role: currentMember.member.role,
        status: currentMember.member.status,
        clubId: currentMember.member.clubId,
        bindingOrigin: currentMember.member.bindingOrigin,
        waitlistPosition: currentMember.member.waitlistPosition,
      },
      divisions,
      cups,
      clubs,
      occupancy: {
        totalClubs,
        occupiedClubs,
        vacantClubs,
        occupancyPercent,
      },
      recentAuditLogs: auditLogs
        .filter((log) =>
          canViewerSeeFinanceAuditLog({
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            metadata: log.metadata,
            balanceVisibility,
            viewerRole: currentMember.member.role,
            viewerClubId: currentMember.member.clubId,
          }),
        )
        .map((log) => {
          const metadata = log.metadata ?? {};
          const actor =
            (log.actorUserId
              ? memberByUserId.get(log.actorUserId)?.userName
              : undefined) ??
            (typeof metadata['actorName'] === 'string'
              ? metadata['actorName']
              : 'Sistema');
          const summary =
            typeof metadata['summary'] === 'string'
              ? metadata['summary']
              : formatAuditSummary(log.action, log.entityType);
          return {
            id: log.id,
            action: log.action,
            actorName: actor,
            summary,
            timestampIso: log.createdAt.toISOString(),
          };
        }),
    };
  }
}
