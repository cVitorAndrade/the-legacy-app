import { Injectable } from '@nestjs/common';
import {
  FindClubsByIdsUseCase,
  GetClubsRosterStatsUseCase,
} from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import {
  ClubAssignmentMode,
  ClubBindingOrigin,
  FederationMemberStatus,
} from 'src/modules/federation/domain/enums/federation.enum';
import { ClubChangeRequestRepository } from 'src/modules/federation/domain/repositories/club-change-request.repository';
import { ClubPreferenceRequestRepository } from 'src/modules/federation/domain/repositories/club-preference-request.repository';
import { FederationJoinRequestRepository } from 'src/modules/federation/domain/repositories/federation-join-request.repository';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { isFederationAdminRole } from 'src/modules/federation/domain/services/federation-rbac.policy';
import { ListFederationClubAccountsUseCase } from 'src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { deriveIsLiveDraftPending } from 'src/shared/domain/federation/federation-visibility.policy';
import { bigIntToSafeMonetaryNumber } from 'src/shared/domain/money/to-safe-monetary-number';

export { deriveIsLiveDraftPending };

export type MarketWindowStatus = 'open' | 'closing_soon' | 'closed';

export interface UserFederationClubSummary {
  id: string;
  name: string;
  abbreviation: string;
  logoUrl: string;
  divisionId: string | null;
  divisionName: string | null;
  divisionLevel: number | null;
  budget: number;
  availableBalance: number;
  escrowReserved: number;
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
  managerId: string;
  managerName: string;
  managerUsername: string;
  version: number;
}

export interface UserFederationMembershipItem {
  memberId: string;
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  federationCoverImage?: string;
  timezone: string;
  formatLabel: string;
  seasonLabel: string | null;
  seasonStatus: string | null;
  patchLabel: string;
  organizerName: string;
  policyMode: ClubAssignmentMode;
  status: FederationMemberStatus;
  role: FederationMemberRole;
  club: UserFederationClubSummary | null;
  bindingOrigin: ClubBindingOrigin | null;
  waitlistPosition: number | null;
  hasPendingClubPreference: boolean;
  pendingPreferencesCount: number;
  adminPendingActionsCount: number;
  marketStatus: MarketWindowStatus;
  nextMatch: null;
  isLiveDraftPending: boolean;
}

export interface UserPendingJoinRequestItem {
  requestId: string;
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  patchLabel: string;
  organizerName: string;
  message: string | null;
  createdAtIso: string;
}

export interface ListUserFederationsResponse {
  memberships: UserFederationMembershipItem[];
  pendingJoinRequests: UserPendingJoinRequestItem[];
}

const STATUS_PRIORITY: Record<FederationMemberStatus, number> = {
  bound: 0,
  staff: 1,
  spectator: 2,
  waitlist: 3,
  unassigned: 4,
};

export function deriveMarketWindowStatus(
  season: Pick<SeasonSummaryDto, 'operationsConfig'> | null,
  isLiveDraftPending: boolean,
  isEconomyFrozen: boolean,
): MarketWindowStatus {
  if (isEconomyFrozen || isLiveDraftPending || !season) {
    return 'closed';
  }
  const windowRegime = season.operationsConfig['windowRegime'];
  if (windowRegime === 'closed') {
    return 'closed';
  }
  return 'open';
}

export interface ListUserFederationsRequest {
  userId: string;
  userName: string;
  username: string;
}

// Regra: FIN-LED-05, FED-MEM-04, FED-MEM-12, PLT-TEN-01 (A02-01, A02-07, A02-09, A02-10, A02-16, T05-08)
@Injectable()
export class ListUserFederationsUseCase {
  constructor(
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly federationJoinRequestRepository: FederationJoinRequestRepository,
    private readonly clubPreferenceRequestRepository: ClubPreferenceRequestRepository,
    private readonly clubChangeRequestRepository: ClubChangeRequestRepository,
    private readonly findActiveSeasonsByFederationsUseCase: FindActiveSeasonsByFederationsUseCase,
    private readonly listSeasonsCompetitionsUseCase: ListSeasonsCompetitionsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
    private readonly listFederationClubAccountsUseCase: ListFederationClubAccountsUseCase,
  ) {}

  async execute(
    request: ListUserFederationsRequest,
  ): Promise<ListUserFederationsResponse> {
    const [records, pendingJoinRecords] = await Promise.all([
      this.federationMemberRepository.findManyByUser(request.userId),
      this.federationJoinRequestRepository.findPendingByUserAcrossFederations(
        request.userId,
      ),
    ]);

    const memberFederationIds = new Set(records.map((r) => r.federation.id));
    const pendingJoinRequests: UserPendingJoinRequestItem[] = pendingJoinRecords
      .filter((entry) => !memberFederationIds.has(entry.federation.id))
      .map((entry) => ({
        requestId: entry.request.id,
        federationId: entry.federation.id,
        federationName: entry.federation.name,
        federationSlug: entry.federation.slug,
        federationLogo: entry.federation.logoUrl ?? undefined,
        patchLabel: entry.federation.patchUsed,
        organizerName: entry.ownerName,
        message: entry.request.message,
        createdAtIso: entry.request.createdAt.toISOString(),
      }));

    if (records.length === 0) {
      return {
        memberships: [],
        pendingJoinRequests,
      };
    }

    const federationIds = records.map((r) => r.federation.id);
    const boundClubPairs = records
      .filter(
        (r): r is typeof r & { member: { clubId: string } } =>
          r.member.clubId !== null,
      )
      .map((r) => ({
        federationId: r.federation.id,
        clubId: r.member.clubId,
      }));
    const boundClubIds = boundClubPairs.map((pair) => pair.clubId);

    const seasonsByFederation =
      await this.findActiveSeasonsByFederationsUseCase.execute(federationIds, {
        includeFinished: true,
      });
    const seasonIds = Array.from(seasonsByFederation.values()).map((s) => s.id);

    const memberSeasonPairs = records
      .map((r) => {
        const season = seasonsByFederation.get(r.federation.id);
        if (!season || season.status === 'finished') return null;
        return {
          federationId: r.federation.id,
          seasonId: season.id,
          memberId: r.member.id,
        };
      })
      .filter(
        (
          item,
        ): item is {
          federationId: string;
          seasonId: string;
          memberId: string;
        } => item !== null,
      );

    // Regra: A02-07 / FED-INV-03 — contagem de pendências administrativas exclusiva para OWNER e ADMIN (temporadas não encerradas para prefs/trocas)
    const adminFederationIds = records
      .filter((r) => isFederationAdminRole(r.member.role))
      .map((r) => r.federation.id);
    const adminFederationSeasonPairs = records
      .filter((r) => isFederationAdminRole(r.member.role))
      .map((r) => {
        const season = seasonsByFederation.get(r.federation.id);
        if (!season || season.status === 'finished') return null;
        return {
          federationId: r.federation.id,
          seasonId: season.id,
        };
      })
      .filter(
        (item): item is { federationId: string; seasonId: string } =>
          item !== null,
      );

    const [
      boundClubs,
      rosterStatsByClub,
      competitionsBySeason,
      clubAccountsByPairKey,
      pendingPreferencesByMember,
      pendingJoinCountsByFed,
      pendingPrefCountsByFed,
      pendingChangeCountsByFed,
    ] = await Promise.all([
      this.findClubsByIdsUseCase.execute(
        federationIds,
        boundClubIds,
        seasonIds,
      ),
      this.getClubsRosterStatsUseCase.execute(
        federationIds,
        boundClubIds,
        seasonIds,
      ),
      this.listSeasonsCompetitionsUseCase.execute(federationIds, seasonIds),
      this.listFederationClubAccountsUseCase.executeForClubPairs(
        boundClubPairs,
      ),
      this.clubPreferenceRequestRepository.findPendingByMemberSeasonPairs(
        memberSeasonPairs,
      ),
      this.federationJoinRequestRepository.countPendingByFederationIds(
        adminFederationIds,
      ),
      this.clubPreferenceRequestRepository.countPendingByFederationSeasons(
        adminFederationSeasonPairs,
      ),
      this.clubChangeRequestRepository.countPendingByFederationSeasons(
        adminFederationSeasonPairs,
      ),
    ]);

    const clubByPairKey = new Map(
      boundClubs.map((club) => [`${club.federationId}:${club.id}`, club]),
    );

    const memberships: UserFederationMembershipItem[] = records.map(
      ({ member, federation, ownerName }) => {
        const season = seasonsByFederation.get(federation.id) ?? null;
        const competitions = season
          ? (competitionsBySeason.get(season.id) ?? [])
          : [];
        const compById = new Map(competitions.map((c) => [c.id, c]));

        const isLiveDraftPending = deriveIsLiveDraftPending(season);
        const boundClub = member.clubId
          ? (clubByPairKey.get(`${federation.id}:${member.clubId}`) ?? null)
          : null;

        let clubSummary: UserFederationClubSummary | null = null;
        if (boundClub) {
          const division = boundClub.divisionCompetitionId
            ? (compById.get(boundClub.divisionCompetitionId) ?? null)
            : null;
          const rosterStats = rosterStatsByClub.get(boundClub.id);
          const financialAccount =
            clubAccountsByPairKey.get(`${federation.id}:${boundClub.id}`) ??
            null;

          // Regra: FIN-LED-05 (A02-01) — saldo vivo de ClubFinancialAccount (nunca initialBudget congelado)
          const liveAccountingBalance =
            financialAccount?.accountingBalance ?? boundClub.initialBudget;
          const liveAvailableBalance =
            financialAccount?.availableBalance ?? boundClub.initialBudget;
          const liveEscrowReserved = financialAccount?.escrowReserved ?? 0n;

          clubSummary = {
            id: boundClub.id,
            name: boundClub.name,
            abbreviation: boundClub.abbreviation,
            logoUrl: boundClub.logoUrl ?? '',
            // Regra: A02-16 — mantém null para clubes sem divisão vinculada
            divisionId: division?.id ?? null,
            divisionName: division?.name ?? null,
            divisionLevel: division?.divisionLevel ?? null,
            budget: bigIntToSafeMonetaryNumber(liveAccountingBalance),
            availableBalance: bigIntToSafeMonetaryNumber(liveAvailableBalance),
            escrowReserved: bigIntToSafeMonetaryNumber(liveEscrowReserved),
            currencySymbol: federation.currencySymbol,
            averageOvr: rosterStats?.averageOvr ?? null,
            squadCount: rosterStats?.squadCount ?? 0,
            highlightPlayers: (rosterStats?.highlightPlayers ?? []).map(
              (hp) => ({
                id: hp.playerId,
                name: hp.name,
                position: hp.position,
                overall: hp.overall,
                isPreAllocated: hp.isPreAllocated,
              }),
            ),
            standing: null,
            isEconomyFrozen: boundClub.isEconomyFrozen,
            // Regra: A02-09, T05-08 — managerId padronizado como memberId em todos os endpoints
            managerId: member.id,
            managerName: request.userName,
            managerUsername: request.username,
            version: boundClub.version,
          };
        }

        const marketStatus = deriveMarketWindowStatus(
          season,
          isLiveDraftPending,
          boundClub?.isEconomyFrozen ?? false,
        );

        const pendingPreference = pendingPreferencesByMember.get(member.id);
        const hasPendingClubPreference = Boolean(pendingPreference);
        const pendingPreferencesCount = pendingPreference
          ? pendingPreference.anyAvailableClub
            ? Math.max(1, pendingPreference.preferredClubIds.length)
            : pendingPreference.preferredClubIds.length
          : 0;

        const adminPendingActionsCount = isFederationAdminRole(member.role)
          ? (pendingJoinCountsByFed.get(federation.id) ?? 0) +
            (pendingPrefCountsByFed.get(federation.id) ?? 0) +
            (pendingChangeCountsByFed.get(federation.id) ?? 0)
          : 0;

        return {
          memberId: member.id,
          federationId: federation.id,
          federationName: federation.name,
          federationSlug: federation.slug,
          federationLogo: federation.logoUrl ?? undefined,
          federationCoverImage: federation.coverImageUrl ?? undefined,
          timezone: federation.timezone,
          formatLabel: federation.formatLabel ?? 'Master Liga',
          seasonLabel: season?.name ?? null,
          seasonStatus: season?.status ?? null,
          patchLabel: federation.patchUsed,
          organizerName: ownerName,
          policyMode: federation.clubAssignmentMode,
          status: member.status,
          role: member.role,
          club: clubSummary,
          bindingOrigin: member.bindingOrigin,
          waitlistPosition: member.waitlistPosition,
          hasPendingClubPreference,
          pendingPreferencesCount,
          adminPendingActionsCount,
          marketStatus,
          nextMatch: null,
          isLiveDraftPending,
        };
      },
    );

    memberships.sort((a, b) => {
      const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (statusDiff !== 0) return statusDiff;
      const nameDiff = a.federationName.localeCompare(
        b.federationName,
        'pt-BR',
      );
      if (nameDiff !== 0) return nameDiff;
      return a.federationId.localeCompare(b.federationId);
    });

    return {
      memberships,
      pendingJoinRequests,
    };
  }
}
