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
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { SeasonSummaryDto } from 'src/modules/season/application/dtos/season-summary.dto';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export type MarketWindowStatus = 'open' | 'closing_soon' | 'closed';

export interface UserFederationClubSummary {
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
  managerId: string;
  managerName: string;
  managerUsername: string;
  version: number;
}

export interface UserFederationMembershipItem {
  federationId: string;
  federationName: string;
  federationSlug: string;
  federationLogo?: string;
  federationCoverImage?: string;
  formatLabel: string;
  seasonLabel: string;
  patchLabel: string;
  organizerName: string;
  policyMode: ClubAssignmentMode;
  status: FederationMemberStatus;
  role: FederationMemberRole;
  club: UserFederationClubSummary | null;
  bindingOrigin: ClubBindingOrigin | null;
  waitlistPosition: number | null;
  pendingPreferencesCount: number;
  marketStatus: MarketWindowStatus;
  nextMatch: null;
  isLiveDraftPending: boolean;
  isDeployedFromWizard: boolean;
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

const STATUS_PRIORITY: Record<FederationMemberStatus, number> = {
  bound: 0,
  staff: 1,
  pending_request: 2,
  waitlist: 3,
  unassigned: 4,
};

export function deriveIsLiveDraftPending(
  season: Pick<SeasonSummaryDto, 'status' | 'draftConfig'> | null,
): boolean {
  if (!season || season.status === 'finished') {
    return false;
  }
  const draftMode = season.draftConfig['draftMode'];
  const executionTiming = season.draftConfig['executionTiming'];
  return (
    season.status === 'draft' &&
    (executionTiming === 'post_deploy' || draftMode !== 'balanced_auto')
  );
}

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

@Injectable()
export class ListUserFederationsUseCase {
  constructor(
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonsByFederationsUseCase: FindActiveSeasonsByFederationsUseCase,
    private readonly listSeasonsCompetitionsUseCase: ListSeasonsCompetitionsUseCase,
    private readonly findClubsByIdsUseCase: FindClubsByIdsUseCase,
    private readonly getClubsRosterStatsUseCase: GetClubsRosterStatsUseCase,
  ) {}

  async execute(
    request: ListUserFederationsRequest,
  ): Promise<UserFederationMembershipItem[]> {
    const records = await this.federationMemberRepository.findManyByUser(
      request.userId,
    );
    if (records.length === 0) {
      return [];
    }

    const federationIds = records.map((r) => r.federation.id);
    const boundClubIds = records
      .map((r) => r.member.clubId)
      .filter((id): id is string => id !== null);

    const seasonsByFederation =
      await this.findActiveSeasonsByFederationsUseCase.execute(federationIds);
    const seasonIds = Array.from(seasonsByFederation.values()).map((s) => s.id);

    const [boundClubs, rosterStatsByClub, competitionsBySeason] =
      await Promise.all([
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
      ]);

    const clubById = new Map(boundClubs.map((club) => [club.id, club]));

    const items: UserFederationMembershipItem[] = records.map(
      ({ member, federation, ownerName }) => {
        const season = seasonsByFederation.get(federation.id) ?? null;
        const competitions = season
          ? (competitionsBySeason.get(season.id) ?? [])
          : [];
        const compById = new Map(competitions.map((c) => [c.id, c]));

        const isLiveDraftPending = deriveIsLiveDraftPending(season);
        const boundClub = member.clubId
          ? (clubById.get(member.clubId) ?? null)
          : null;

        let clubSummary: UserFederationClubSummary | null = null;
        if (boundClub) {
          const division = boundClub.divisionCompetitionId
            ? (compById.get(boundClub.divisionCompetitionId) ?? null)
            : null;
          const rosterStats = rosterStatsByClub.get(boundClub.id);

          clubSummary = {
            id: boundClub.id,
            name: boundClub.name,
            abbreviation: boundClub.abbreviation,
            logoUrl: boundClub.logoUrl ?? '',
            divisionId: division?.id ?? 'unassigned',
            divisionName: division?.name ?? 'Divisão Principal',
            divisionLevel: division?.divisionLevel ?? 1,
            budget: toSafeMonetaryNumber(boundClub.initialBudget),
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
            managerId: request.userId,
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

        return {
          federationId: federation.id,
          federationName: federation.name,
          federationSlug: federation.slug,
          federationLogo: federation.logoUrl ?? undefined,
          federationCoverImage: federation.coverImageUrl ?? undefined,
          formatLabel: federation.formatLabel ?? 'Master Liga',
          seasonLabel: season?.name ?? 'Temporada 01',
          patchLabel: federation.patchUsed,
          organizerName: ownerName,
          policyMode: federation.clubAssignmentMode,
          status: member.status,
          role: member.role,
          club: clubSummary,
          bindingOrigin: member.bindingOrigin,
          waitlistPosition: member.waitlistPosition,
          pendingPreferencesCount: 0,
          marketStatus,
          nextMatch: null,
          isLiveDraftPending,
          isDeployedFromWizard: member.role === FederationMemberRole.OWNER,
        };
      },
    );

    return items.sort((a, b) => {
      const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (statusDiff !== 0) return statusDiff;
      return a.federationName.localeCompare(b.federationName, 'pt-BR');
    });
  }
}
