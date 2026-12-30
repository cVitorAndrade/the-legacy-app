import type {
  DashboardClubFinanceState,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOccupancySummary,
} from "../../../types/federation-dashboard";
import type { ClubStandingSnapshot } from "../federations/_shared/club-assignment";
import type { UserFederationClubSummary } from "../federations/_shared/user-memberships";

export type {
  DashboardClubFinanceState,
  DashboardDivisionSummary,
  FederationCatalogMetadata,
  FederationOccupancySummary,
};

export type DashboardStandingRowZone =
  | "knockout"
  | "promotion"
  | "relegation"
  | "neutral";

export function buildDivisionStandings<
  T extends Pick<
    UserFederationClubSummary,
    "divisionId" | "standing" | "averageOvr" | "name"
  >,
>(clubs: readonly T[], divisionId: string | null): T[] {
  const filtered = divisionId
    ? clubs.filter((club) => club.divisionId === divisionId)
    : [...clubs];

  return [...filtered].sort((a, b) => {
    const posA = a.standing?.position ?? Number.POSITIVE_INFINITY;
    const posB = b.standing?.position ?? Number.POSITIVE_INFINITY;
    if (posA !== posB) return posA - posB;

    const ptsA = a.standing?.points ?? -1;
    const ptsB = b.standing?.points ?? -1;
    if (ptsA !== ptsB) return ptsB - ptsA;

    const winsA = a.standing?.wins ?? -1;
    const winsB = b.standing?.wins ?? -1;
    if (winsA !== winsB) return winsB - winsA;

    const ovrA = a.averageOvr ?? -1;
    const ovrB = b.averageOvr ?? -1;
    if (ovrA !== ovrB) return ovrB - ovrA;

    return a.name.localeCompare(b.name, "pt-BR");
  });
}

// Regra: CMP-FMT-01, CMP-ZON-01 (A02-12) — destaca posições exclusivamente com base nas zonas reais da divisão
export function resolveDashboardStandingRowZone(params: {
  rankNumber: number;
  totalClubs: number;
  division: Pick<
    DashboardDivisionSummary,
    "format" | "promotionSlots" | "relegationSlots" | "knockoutQualifiers"
  > | null;
}): DashboardStandingRowZone {
  const { rankNumber, totalClubs, division } = params;
  if (!division || rankNumber < 1 || totalClubs <= 0) {
    return "neutral";
  }

  const knockoutQualifiers =
    division.format === "points_knockout" &&
    typeof division.knockoutQualifiers === "number" &&
    division.knockoutQualifiers > 0
      ? division.knockoutQualifiers
      : 0;
  if (knockoutQualifiers > 0 && rankNumber <= knockoutQualifiers) {
    return "knockout";
  }

  const promotionSlots =
    typeof division.promotionSlots === "number" && division.promotionSlots > 0
      ? division.promotionSlots
      : 0;
  if (promotionSlots > 0 && rankNumber <= promotionSlots) {
    return "promotion";
  }

  const relegationSlots =
    typeof division.relegationSlots === "number" && division.relegationSlots > 0
      ? division.relegationSlots
      : 0;
  if (
    relegationSlots > 0 &&
    rankNumber > Math.max(0, totalClubs - relegationSlots)
  ) {
    return "relegation";
  }

  return "neutral";
}

export function computeFederationOccupancy(
  clubs: readonly Pick<UserFederationClubSummary, "managerId">[],
): FederationOccupancySummary {
  const totalClubs = clubs.length;
  const occupiedClubs = clubs.filter((club) => club.managerId !== null).length;
  const vacantClubs = Math.max(0, totalClubs - occupiedClubs);
  const occupancyPercent =
    totalClubs > 0 ? Math.round((occupiedClubs / totalClubs) * 100) : 0;

  return {
    totalClubs,
    occupiedClubs,
    vacantClubs,
    occupancyPercent,
  };
}

export function computeDivisionOccupancy(
  division: Pick<DashboardDivisionSummary, "id">,
  clubs: readonly Pick<UserFederationClubSummary, "divisionId" | "managerId">[],
): FederationOccupancySummary {
  const divisionClubs = clubs.filter((club) => club.divisionId === division.id);
  return computeFederationOccupancy(divisionClubs);
}

export function computeClubWinRate(
  standing: ClubStandingSnapshot | null,
): number | null {
  if (!standing || standing.played <= 0) return null;
  const maxPoints = standing.played * 3;
  return Math.round((standing.points / maxPoints) * 100);
}

// Regra: PLT-TIM-01 (A02-19) — formata timestamp no fuso da federação (ou fuso local se omitido/inválido)
export function formatAuditTimestamp(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";

  const formatOptions: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };

  let formatter: Intl.DateTimeFormat;
  if (timeZone?.trim()) {
    try {
      formatter = new Intl.DateTimeFormat("pt-BR", {
        ...formatOptions,
        timeZone: timeZone.trim(),
      });
    } catch {
      formatter = new Intl.DateTimeFormat("pt-BR", formatOptions);
    }
  } else {
    formatter = new Intl.DateTimeFormat("pt-BR", formatOptions);
  }

  const parts = formatter.formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${day}/${month} ${hour}:${minute}`;
}
