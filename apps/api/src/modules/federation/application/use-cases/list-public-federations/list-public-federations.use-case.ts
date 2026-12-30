import { Injectable } from '@nestjs/common';
import { CountClubsBySeasonsUseCase } from 'src/modules/club/application/use-cases/club-queries/club-queries.use-case';
import { ListSeasonsCompetitionsUseCase } from 'src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case';
import {
  ClubAssignmentPolicy,
  FederationStatus,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRepository } from 'src/modules/federation/domain/repositories/federation-member.repository';
import { FederationRepository } from 'src/modules/federation/domain/repositories/federation.repository';
import { FindActiveSeasonsByFederationsUseCase } from 'src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case';

export interface ListPublicFederationsRequest {
  search?: string;
  status?: string;
  patch?: string;
  format?: string;
}

export interface PublicFederationCatalogItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  logo?: string;
  coverImage?: string;
  established: string;
  participants: {
    current: number;
    max: number;
  };
  status: FederationStatus;
  verified: boolean;
  format?: string;
  patch?: string;
  clubAssignment: ClubAssignmentPolicy;
  details: {
    seasonLabel?: string;
    organizer: string;
    connectionType?: string;
    economyModel?: string;
    scheduleCadence?: string;
    competitions: Array<{
      name: string;
      type: 'league' | 'cup';
      clubsCount: number;
    }>;
  };
}

@Injectable()
export class ListPublicFederationsUseCase {
  constructor(
    private readonly federationRepository: FederationRepository,
    private readonly federationMemberRepository: FederationMemberRepository,
    private readonly findActiveSeasonsByFederationsUseCase: FindActiveSeasonsByFederationsUseCase,
    private readonly listSeasonsCompetitionsUseCase: ListSeasonsCompetitionsUseCase,
    private readonly countClubsBySeasonsUseCase: CountClubsBySeasonsUseCase,
  ) {}

  async execute(
    request: ListPublicFederationsRequest = {},
  ): Promise<PublicFederationCatalogItem[]> {
    const records = await this.federationRepository.findPublicFederations();
    if (records.length === 0) {
      return [];
    }

    const federationIds = records.map((item) => item.federation.id);
    const [seasonsByFederation, occupiedByFederation] = await Promise.all([
      this.findActiveSeasonsByFederationsUseCase.execute(federationIds, {
        includeFinished: true,
      }),
      this.federationMemberRepository.countOccupiedClubsByFederationIds(
        federationIds,
      ),
    ]);

    const seasonIds = Array.from(seasonsByFederation.values()).map((s) => s.id);
    const [competitionsBySeason, clubCountBySeason] = await Promise.all([
      this.listSeasonsCompetitionsUseCase.execute(federationIds, seasonIds),
      this.countClubsBySeasonsUseCase.execute(federationIds, seasonIds),
    ]);

    const items: PublicFederationCatalogItem[] = records.map(
      ({ federation, ownerName }) => {
        const season = seasonsByFederation.get(federation.id) ?? null;
        const competitions = season
          ? (competitionsBySeason.get(season.id) ?? [])
          : [];
        const maxClubs = season ? (clubCountBySeason.get(season.id) ?? 0) : 0;
        const currentOccupied = occupiedByFederation.get(federation.id) ?? 0;

        return {
          id: federation.id,
          slug: federation.slug,
          name: federation.name,
          description:
            federation.description ??
            `Liga de PES 6 organizada por ${ownerName}.`,
          logo: federation.logoUrl ?? undefined,
          coverImage: federation.coverImageUrl ?? undefined,
          established: String(federation.createdAt.getUTCFullYear()),
          participants: {
            current: currentOccupied,
            max: maxClubs,
          },
          status: federation.status,
          verified: federation.verified,
          format: federation.formatLabel ?? 'Master Liga',
          patch: federation.patchUsed,
          clubAssignment: federation.clubAssignmentPolicy,
          details: {
            seasonLabel: season?.name,
            organizer: ownerName,
            connectionType: federation.connectionType ?? undefined,
            economyModel: federation.economyModel ?? undefined,
            scheduleCadence: federation.scheduleCadence ?? undefined,
            competitions: competitions.map((comp) => ({
              name: comp.name,
              type: comp.kind,
              clubsCount: comp.clubsCount,
            })),
          },
        };
      },
    );

    const search = request.search?.trim().toLowerCase() ?? '';
    const statusFilter = request.status?.trim().toLowerCase() ?? '';
    const patchFilter = request.patch?.trim().toLowerCase() ?? '';
    const formatFilter = request.format?.trim().toLowerCase() ?? '';

    return items.filter((item) => {
      if (search) {
        const haystack = [
          item.name,
          item.description,
          item.details.organizer,
          item.patch ?? '',
          ...item.details.competitions.map((c) => c.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      if (statusFilter && statusFilter !== 'all') {
        if (item.status !== statusFilter) return false;
      }
      if (patchFilter && patchFilter !== 'all') {
        if ((item.patch ?? '').toLowerCase() !== patchFilter) return false;
      }
      if (formatFilter && formatFilter !== 'all') {
        if ((item.format ?? '').toLowerCase() !== formatFilter) return false;
      }
      return true;
    });
  }
}
