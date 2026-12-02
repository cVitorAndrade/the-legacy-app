import type {
  ClubStandingSnapshot,
  OnboardingClub,
  OnboardingDivision,
} from "../federations/_shared/club-assignment";
import { FEDERATIONS_MOCK_DATA } from "../federations/_components/federation-mock-data";
import type { FederationCompetitionPreview } from "../federations/_components/federation-types";

export interface UpcomingFixtureItem {
  id: string;
  roundLabel: string;
  competitionName: string;
  opponent: OnboardingClub;
  isHome: boolean;
  kickoffLabel: string;
  isNext: boolean;
}

export interface ClubFinanceBreakdown {
  totalBudget: number;
  estimatedPayroll: number;
  transferMargin: number;
  payrollPercent: number;
  marginPercent: number;
}

export interface FederationOccupancySummary {
  totalClubs: number;
  occupiedClubs: number;
  vacantClubs: number;
  occupancyPercent: number;
}

export interface FederationCatalogMetadata {
  description: string | null;
  established: string | null;
  verified: boolean;
  connectionType: string | null;
  economyModel: string | null;
  scheduleCadence: string | null;
  competitions: FederationCompetitionPreview[];
  rules: string[];
}

const DEFAULT_PAYROLL_RATIO = 0.18;

const FIXTURE_KICKOFF_SLOTS = [
  "Hoje • 21:00",
  "Qui • 20:30",
  "Sáb • 19:00",
  "Dom • 21:30",
  "Ter • 22:00",
] as const;

export function buildDivisionStandings(
  clubs: readonly OnboardingClub[],
  divisionId: string | null,
): OnboardingClub[] {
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

export function buildUpcomingFixtures(
  club: OnboardingClub,
  allClubs: readonly OnboardingClub[],
  limit = 4,
): UpcomingFixtureItem[] {
  if (limit <= 0) return [];

  const sameDivisionRivals = allClubs.filter(
    (candidate) =>
      candidate.id !== club.id && candidate.divisionId === club.divisionId,
  );
  const pool =
    sameDivisionRivals.length > 0
      ? sameDivisionRivals
      : allClubs.filter((candidate) => candidate.id !== club.id);

  const baseRound = (club.standing?.played ?? 0) + 1;

  return pool.slice(0, limit).map((opponent, index) => {
    const seedNum = club.name.length + opponent.name.length + index;
    return {
      id: `upcoming-${club.id}-${opponent.id}`,
      roundLabel: `Rodada ${String(baseRound + index).padStart(2, "0")}`,
      competitionName: club.divisionName,
      opponent,
      isHome: index === 0 ? (club.name.length + opponent.name.length) % 2 === 0 : seedNum % 2 === 0,
      kickoffLabel: FIXTURE_KICKOFF_SLOTS[index % FIXTURE_KICKOFF_SLOTS.length] ?? "Em breve",
      isNext: index === 0,
    };
  });
}

export function computeClubFinanceBreakdown(
  budget: number,
): ClubFinanceBreakdown {
  const safeBudget = Number.isFinite(budget) && budget > 0 ? Math.round(budget) : 0;
  if (safeBudget === 0) {
    return {
      totalBudget: 0,
      estimatedPayroll: 0,
      transferMargin: 0,
      payrollPercent: 0,
      marginPercent: 0,
    };
  }

  const estimatedPayroll = Math.round(safeBudget * DEFAULT_PAYROLL_RATIO);
  const transferMargin = Math.max(0, safeBudget - estimatedPayroll);
  const payrollPercent = Math.round((estimatedPayroll / safeBudget) * 100);
  const marginPercent = Math.max(0, 100 - payrollPercent);

  return {
    totalBudget: safeBudget,
    estimatedPayroll,
    transferMargin,
    payrollPercent,
    marginPercent,
  };
}

export function computeFederationOccupancy(
  clubs: readonly Pick<OnboardingClub, "managerId">[],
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
  division: Pick<OnboardingDivision, "id">,
  clubs: readonly Pick<OnboardingClub, "divisionId" | "managerId">[],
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

export function formatAuditTimestampBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Sao_Paulo",
  }).formatToParts(date);

  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${day}/${month} ${hour}:${minute}`;
}

export function getFederationCatalogMetadata(
  federationId: string,
): FederationCatalogMetadata {
  const catalogItem = FEDERATIONS_MOCK_DATA.find(
    (item) => item.id === federationId,
  );
  if (!catalogItem) {
    return {
      description: null,
      established: null,
      verified: false,
      connectionType: null,
      economyModel: null,
      scheduleCadence: null,
      competitions: [],
      rules: [],
    };
  }

  return {
    description: catalogItem.description,
    established: catalogItem.established,
    verified: catalogItem.verified,
    connectionType: catalogItem.details?.connectionType ?? null,
    economyModel: catalogItem.details?.economyModel ?? null,
    scheduleCadence: catalogItem.details?.scheduleCadence ?? null,
    competitions: catalogItem.details?.competitions ?? [],
    rules: catalogItem.details?.rules ?? [],
  };
}
