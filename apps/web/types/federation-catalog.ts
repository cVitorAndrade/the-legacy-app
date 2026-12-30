import type {
  FederationCatalogSortOption,
  FederationCatalogStatusFilter,
  FederationStatus as CanonicalFederationStatus,
  MatchReportingPublicSummary,
} from "@repo/contracts";
import type { ClubAssignmentPolicy } from "../app/app/federations/_shared/club-assignment";

export type FederationStatus = CanonicalFederationStatus;

export type FederationEffectiveStatus =
  | "open"
  | "request"
  | "full"
  | "closed";

export type FederationMatchReportingSummary = MatchReportingPublicSummary;

export interface FederationParticipants {
  current: number;
  max: number;
}

export interface FederationCompetitionPreview {
  id?: string;
  name: string;
  type: "league" | "cup";
  clubsCount?: number;
}

export interface FederationDetails {
  seasonLabel?: string;
  organizer?: string;
  connectionType?: string;
  economyModel?: string;
  scheduleCadence?: string;
  competitions?: FederationCompetitionPreview[];
  rules?: string[];
}

export interface Federation {
  id: string;
  slug?: string;
  name: string;
  description: string;
  logo?: string;
  coverImage?: string;
  established: string;
  participants: FederationParticipants;
  status: FederationStatus;
  verified: boolean;
  format?: string;
  patch?: string;
  reopensAt?: string;
  seasonStatus?: string | null;
  isLiveDraftPending?: boolean;
  matchReporting?: FederationMatchReportingSummary | null;
  clubAssignment?: ClubAssignmentPolicy;
  details?: FederationDetails;
}

export type FederationBannerAccent =
  | "primary"
  | "secondary"
  | "quaternary"
  | "tertiary";

export type FederationBannerBadgeKind =
  | "live"
  | "event"
  | "highlight"
  | "announcement";

export interface FederationBannerStat {
  label: string;
  value: string;
}

export interface FederationCatalogBannerFilterPreset {
  search?: string;
  status?: FederationCatalogStatusFilter;
  format?: string;
  patch?: string;
  onlyWithSlots?: boolean;
  onlyVerified?: boolean;
  sortBy?: FederationCatalogSortOption;
}

export type FederationBannerAction =
  | {
      type: "federation";
      label: string;
      federationId: string;
    }
  | {
      type: "link";
      label: string;
      href: string;
    }
  | {
      type: "filter";
      label: string;
      filters: FederationCatalogBannerFilterPreset;
    };

export interface FederationBanner {
  id: string;
  badgeKind: FederationBannerBadgeKind;
  badgeLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  accent: FederationBannerAccent;
  coverImage?: string;
  stats: FederationBannerStat[];
  primaryAction: FederationBannerAction;
  secondaryAction?: FederationBannerAction;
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

export interface PublicFederationsFilterOptions {
  formats: string[];
  patches: string[];
}

export interface PublicFederationsCatalogApiResponse {
  federations: Federation[];
  pagination: PublicFederationsPaginationMeta;
  totalCatalogCount: number;
  filterOptions: PublicFederationsFilterOptions;
}
