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
const IGNORED_INITIAL_WORDS = new Set([
  "a",
  "as",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "na",
  "nas",
  "no",
  "nos",
  "o",
  "os",
  "para",
]);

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

export function getFederationInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return "FD";
  }

  const acronymMatch = trimmed.match(/\(([A-Za-z0-9]{2,4})\)/);
  if (acronymMatch?.[1]) {
    return acronymMatch[1].toUpperCase();
  }

  const words = trimmed
    .replace(/\([^)]*\)/g, " ")
    .split(/[\s-]+/)
    .map((word) => word.replace(/[^A-Za-zÀ-ÿ0-9]/g, ""))
    .filter(Boolean);

  const significantWords = words.filter(
    (word) => !IGNORED_INITIAL_WORDS.has(word.toLowerCase()),
  );
  const sourceWords = significantWords.length > 0 ? significantWords : words;

  if (sourceWords.length === 0) {
    return "FD";
  }

  if (sourceWords.length === 1) {
    return sourceWords[0]!.slice(0, 3).toUpperCase();
  }

  return sourceWords
    .slice(0, 3)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

const LOCAL_DEV_HTTP_URL_PATTERN =
  /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?(?:\/|$)/i;

function isLocalDevApiEnvironment(): boolean {
  const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configuredApiUrl) {
    return true;
  }
  return LOCAL_DEV_HTTP_URL_PATTERN.test(configuredApiUrl);
}

// Regra: seguranca-de-aplicacao, A02-19 — bloqueia javascript:, //, aspas/espaços e libera http://localhost apenas em ambiente local
export function getSafeImageUrl(url?: string): string | null {
  if (!url) {
    return null;
  }

  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  if (/['"()\s\\]/.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (isLocalDevApiEnvironment() && LOCAL_DEV_HTTP_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  return null;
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
