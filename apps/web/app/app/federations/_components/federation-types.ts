import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../../lib/formatters";
import type {
  Federation,
  FederationBanner,
  FederationBannerAccent,
  FederationBannerAction,
  FederationBannerBadgeKind,
  FederationBannerStat,
  FederationCompetitionPreview,
  FederationDetails,
  FederationEffectiveStatus,
  FederationMatchReportingSummary,
  FederationParticipants,
  FederationStatus,
} from "../../../../types/federation-catalog";
import { CLUB_ASSIGNMENT_MODE_SHORT_LABELS } from "../_shared/club-assignment";

export { getFederationInitials, getSafeImageUrl };

export type {
  Federation,
  FederationBanner,
  FederationBannerAccent,
  FederationBannerAction,
  FederationBannerBadgeKind,
  FederationBannerStat,
  FederationCompetitionPreview,
  FederationDetails,
  FederationEffectiveStatus,
  FederationMatchReportingSummary,
  FederationParticipants,
  FederationStatus,
};

export type FederationSpecKind =
  | "patch"
  | "format"
  | "assignment"
  | "connection"
  | "economy"
  | "cadence"
  | "established";

export interface FederationSpecItem {
  kind: FederationSpecKind;
  label: string;
  value: string;
}

export interface FederationOccupancy {
  current: number;
  max: number;
  remaining: number;
  percentage: number;
  isFull: boolean;
  isAlmostFull: boolean;
}

const ALMOST_FULL_THRESHOLD_PCT = 85;

function normalizeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.floor(value));
}

export function getFederationOccupancy(
  participants: FederationParticipants,
): FederationOccupancy {
  const max = normalizeNonNegativeInt(participants.max);
  const current = normalizeNonNegativeInt(participants.current);
  const remaining = Math.max(0, max - current);
  const percentage =
    max > 0 ? Math.min(100, Math.round((current / max) * 100)) : 0;
  const isFull = max > 0 && current >= max;
  const isAlmostFull = !isFull && percentage >= ALMOST_FULL_THRESHOLD_PCT;

  return {
    current,
    max,
    remaining,
    percentage,
    isFull,
    isAlmostFull,
  };
}

export function getEffectiveFederationStatus(
  federation: Pick<Federation, "status" | "participants">,
): FederationEffectiveStatus {
  if (federation.status === "closed") {
    return "closed";
  }

  const { isFull } = getFederationOccupancy(federation.participants);
  if (isFull) {
    return "full";
  }

  return federation.status;
}

export function getFederationSpecs(
  federation: Pick<
    Federation,
    "patch" | "format" | "established" | "details" | "clubAssignment"
  >,
): FederationSpecItem[] {
  const specs: FederationSpecItem[] = [];

  if (federation.patch?.trim()) {
    specs.push({
      kind: "patch",
      label: "Patch / Base",
      value: federation.patch.trim(),
    });
  }

  if (federation.format?.trim()) {
    specs.push({
      kind: "format",
      label: "Formato",
      value: federation.format.trim(),
    });
  }

  if (federation.clubAssignment) {
    specs.push({
      kind: "assignment",
      label: "Vínculo de Clube",
      value: CLUB_ASSIGNMENT_MODE_SHORT_LABELS[federation.clubAssignment.mode],
    });
  }

  if (federation.details?.connectionType?.trim()) {
    specs.push({
      kind: "connection",
      label: "Conexão",
      value: federation.details.connectionType.trim(),
    });
  }

  if (federation.details?.economyModel?.trim()) {
    specs.push({
      kind: "economy",
      label: "Economia",
      value: federation.details.economyModel.trim(),
    });
  }

  if (federation.details?.scheduleCadence?.trim()) {
    specs.push({
      kind: "cadence",
      label: "Ritmo",
      value: federation.details.scheduleCadence.trim(),
    });
  }

  if (federation.established.trim()) {
    specs.push({
      kind: "established",
      label: "Fundação",
      value: `Desde ${federation.established.trim()}`,
    });
  }

  return specs;
}
