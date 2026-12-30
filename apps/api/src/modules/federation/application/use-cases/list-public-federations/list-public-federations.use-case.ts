import {
  DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE,
  MAX_PUBLIC_FEDERATIONS_PAGE_SIZE,
  extractMatchReportingPublicSummary,
  normalizeCatalogSearchText,
  type FederationCatalogSortOption,
  type FederationCatalogStatusFilter,
  type MatchReportingPublicSummary,
} from '@repo/contracts';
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
import { deriveIsLiveDraftPending } from 'src/shared/domain/federation/federation-visibility.policy';

export interface ListPublicFederationsRequest {
  search?: string;
  status?: FederationCatalogStatusFilter;
  patch?: string;
  format?: string;
  onlyWithSlots?: boolean;
  onlyVerified?: boolean;
  sortBy?: FederationCatalogSortOption;
  page?: number;
  limit?: number;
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
  seasonStatus: string | null;
  isLiveDraftPending: boolean;
  matchReporting: MatchReportingPublicSummary | null;
  clubAssignment: ClubAssignmentPolicy;
  details: {
    seasonLabel?: string;
    organizer: string;
    connectionType?: string;
    economyModel?: string;
    scheduleCadence?: string;
    competitions: Array<{
      id: string;
      name: string;
      type: 'league' | 'cup';
      clubsCount: number;
    }>;
  };
}

export interface PublicFederationsPaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ListPublicFederationsResult {
  items: PublicFederationCatalogItem[];
  pagination: PublicFederationsPaginationMeta;
  totalCatalogCount: number;
  filterOptions: {
    formats: string[];
    patches: string[];
  };
}

type EffectiveCatalogStatus = 'open' | 'request' | 'full' | 'closed';

function resolveEffectiveCatalogStatus(
  item: Pick<PublicFederationCatalogItem, 'status' | 'participants'>,
): EffectiveCatalogStatus {
  if (item.status === 'closed') {
    return 'closed';
  }
  if (
    item.participants.max > 0 &&
    item.participants.current >= item.participants.max
  ) {
    return 'full';
  }
  return item.status;
}

function getAvailableSlotsScore(item: PublicFederationCatalogItem): number {
  const effectiveStatus = resolveEffectiveCatalogStatus(item);
  if (effectiveStatus === 'closed') {
    return -1;
  }
  if (item.participants.max <= 0) {
    return 0;
  }
  return Math.max(0, item.participants.max - item.participants.current);
}

function parseEstablishedYear(established: string): number {
  const parsed = Number.parseInt(established.trim(), 10);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

function compareByNameAndId(
  a: PublicFederationCatalogItem,
  b: PublicFederationCatalogItem,
): number {
  const byName = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  if (byName !== 0) return byName;
  return a.id.localeCompare(b.id);
}

// Regra: FED-MEM-01, MAT-RPT-01, A02-02, A02-10, A02-16, A02-19, Adendo A02/A18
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
  ): Promise<ListPublicFederationsResult> {
    const rawLimit =
      typeof request.limit === 'number' && Number.isFinite(request.limit)
        ? Math.floor(request.limit)
        : DEFAULT_PUBLIC_FEDERATIONS_PAGE_SIZE;
    const safeLimit = Math.min(
      MAX_PUBLIC_FEDERATIONS_PAGE_SIZE,
      Math.max(1, rawLimit),
    );
    const rawPage =
      typeof request.page === 'number' && Number.isFinite(request.page)
        ? Math.floor(request.page)
        : 1;
    const requestedPage = Math.max(1, rawPage);

    const records = await this.federationRepository.findPublicFederations();
    if (records.length === 0) {
      return {
        items: [],
        pagination: {
          page: 1,
          limit: safeLimit,
          totalItems: 0,
          totalPages: 1,
          startItem: 0,
          endItem: 0,
          hasPreviousPage: false,
          hasNextPage: false,
        },
        totalCatalogCount: 0,
        filterOptions: { formats: [], patches: [] },
      };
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

    const allItems: PublicFederationCatalogItem[] = records.map(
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
          seasonStatus: season?.status ?? null,
          isLiveDraftPending: deriveIsLiveDraftPending(season),
          matchReporting: season
            ? extractMatchReportingPublicSummary(season.operationsConfig)
            : null,
          clubAssignment: federation.clubAssignmentPolicy,
          details: {
            seasonLabel: season?.name,
            organizer: ownerName,
            connectionType: federation.connectionType ?? undefined,
            economyModel: federation.economyModel ?? undefined,
            scheduleCadence: federation.scheduleCadence ?? undefined,
            competitions: competitions.map((comp) => ({
              id: comp.id,
              name: comp.name,
              type: comp.kind,
              clubsCount: comp.clubsCount,
            })),
          },
        };
      },
    );

    const formatSet = new Set<string>();
    const patchSet = new Set<string>();
    for (const item of allItems) {
      if (item.format?.trim()) formatSet.add(item.format.trim());
      if (item.patch?.trim()) patchSet.add(item.patch.trim());
    }
    const localeCompare = (a: string, b: string) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
    const filterOptions = {
      formats: Array.from(formatSet).sort(localeCompare),
      patches: Array.from(patchSet).sort(localeCompare),
    };

    const normalizedSearch = normalizeCatalogSearchText(request.search ?? '');
    const statusFilter = request.status ?? 'all';
    const patchFilter = normalizeCatalogSearchText(request.patch ?? '');
    const formatFilter = normalizeCatalogSearchText(request.format ?? '');
    const onlyWithSlots = request.onlyWithSlots === true;
    const onlyVerified = request.onlyVerified === true;

    const filtered = allItems.filter((item) => {
      const effectiveStatus = resolveEffectiveCatalogStatus(item);

      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) {
        return false;
      }

      if (patchFilter && patchFilter !== 'all') {
        if (normalizeCatalogSearchText(item.patch ?? '') !== patchFilter) {
          return false;
        }
      }

      if (formatFilter && formatFilter !== 'all') {
        if (normalizeCatalogSearchText(item.format ?? '') !== formatFilter) {
          return false;
        }
      }

      if (onlyWithSlots) {
        const remaining = Math.max(
          0,
          item.participants.max - item.participants.current,
        );
        if (effectiveStatus === 'closed' || remaining <= 0) {
          return false;
        }
      }

      if (onlyVerified && !item.verified) {
        return false;
      }

      if (normalizedSearch) {
        const haystack = [
          item.name,
          item.description,
          item.format ?? '',
          item.patch ?? '',
          item.details.organizer,
          item.details.seasonLabel ?? '',
          item.details.economyModel ?? '',
          ...item.details.competitions.map((c) => c.name),
        ]
          .map(normalizeCatalogSearchText)
          .join(' ');
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });

    const sortBy = request.sortBy ?? 'featured';
    const sorted =
      sortBy === 'featured'
        ? filtered
        : [...filtered].sort((a, b) => {
            switch (sortBy) {
              case 'most_slots': {
                const diff =
                  getAvailableSlotsScore(b) - getAvailableSlotsScore(a);
                return diff !== 0 ? diff : compareByNameAndId(a, b);
              }
              case 'most_participants': {
                const diff = b.participants.current - a.participants.current;
                return diff !== 0 ? diff : compareByNameAndId(a, b);
              }
              case 'oldest': {
                const diff =
                  parseEstablishedYear(a.established) -
                  parseEstablishedYear(b.established);
                return diff !== 0 ? diff : compareByNameAndId(a, b);
              }
              case 'name_asc':
                return compareByNameAndId(a, b);
            }
          });

    const totalItems = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / safeLimit));
    const currentPage = Math.min(requestedPage, totalPages);
    const startIndex = (currentPage - 1) * safeLimit;
    const pageItems = sorted.slice(startIndex, startIndex + safeLimit);

    return {
      items: pageItems,
      pagination: {
        page: currentPage,
        limit: safeLimit,
        totalItems,
        totalPages,
        startItem: totalItems === 0 ? 0 : startIndex + 1,
        endItem: totalItems === 0 ? 0 : startIndex + pageItems.length,
        hasPreviousPage: currentPage > 1,
        hasNextPage: currentPage < totalPages,
      },
      totalCatalogCount: allItems.length,
      filterOptions,
    };
  }
}
