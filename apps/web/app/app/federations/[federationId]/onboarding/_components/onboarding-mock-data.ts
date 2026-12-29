import {
  DEFAULT_CLUB_DRAW_SEED,
  createDefaultClubAssignmentPolicy,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type ClubDrawParticipant,
  type ClubPreferenceRequest,
  type ClubRosterStar,
  type OnboardingClub,
  type OnboardingDivision,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";
import { FEDERATIONS_MOCK_DATA } from "../../../_components/federation-mock-data";
import {
  getEffectiveFederationStatus,
  type Federation,
  type FederationEffectiveStatus,
} from "../../../_components/federation-types";
import type { FederationClub } from "../../../new/setup/_components/draft-setup-types";

/**
 * Fixture local temporária usada exclusivamente pelos protótipos legados de onboarding/standings/matches
 * (será removida nas Ondas 4C e 7C; mantida isolada fora do bundle do Wizard — A04-13).
 */
const AVAILABLE_CLUBS: FederationClub[] = [
  { id: "pal", name: "Palmeiras", abbreviation: "PAL" },
  { id: "rma", name: "Real Madrid", abbreviation: "RMA" },
  { id: "bar", name: "Barcelona", abbreviation: "BAR" },
  { id: "atm", name: "Atlético de Madrid", abbreviation: "ATM" },
  { id: "mci", name: "Manchester City", abbreviation: "MCI" },
  { id: "mun", name: "Manchester United", abbreviation: "MUN" },
  { id: "liv", name: "Liverpool", abbreviation: "LIV" },
  { id: "che", name: "Chelsea", abbreviation: "CHE" },
  { id: "ars", name: "Arsenal", abbreviation: "ARS" },
  { id: "tot", name: "Tottenham", abbreviation: "TOT" },
  { id: "bay", name: "Bayern Munich", abbreviation: "BAY" },
  { id: "bvb", name: "Borussia Dortmund", abbreviation: "BVB" },
  { id: "juv", name: "Juventus", abbreviation: "JUV" },
  { id: "int", name: "Inter Milan", abbreviation: "INT" },
  { id: "mil", name: "AC Milan", abbreviation: "MIL" },
  { id: "psg", name: "Paris Saint-Germain", abbreviation: "PSG" },
];
import type {
  CupCategory,
  CupFormat,
  KnockoutLegs,
  KnockoutTiebreak,
} from "../../../new/competitions/_components/types";
import type { FederationDeployManifest } from "../../../new/review/_components/review-types";

export interface CurrentOnboardingUser {
  id: string;
  name: string;
  username: string;
}

export interface OnboardingCup {
  id: string;
  name: string;
  acronym: string;
  category: CupCategory;
  cupFormat: CupFormat;
  totalSlots: number;
  groupsCount: number;
  advancePerGroup: number;
  knockoutLegs: KnockoutLegs;
  finalLegs: KnockoutLegs;
  knockoutTiebreak: KnockoutTiebreak;
  awayGoalsRule: boolean;
  thirdPlaceMatch: boolean;
  qualificationSummary: string;
}

export interface FederationOnboardingScenario {
  federationId: string;
  federationName: string;
  slug: string;
  logo?: string;
  coverImage?: string;
  formatLabel?: string;
  seasonLabel: string;
  patchLabel: string;
  organizerName: string;
  admissionStatus: FederationEffectiveStatus;
  isMidSeason: boolean;
  isPreDrawnRoster: boolean;
  isLiveDraftPending: boolean;
  hasActiveDraftSession?: boolean;
  currencySymbol: string;
  timezone?: string;
  policy: ClubAssignmentPolicy;
  divisions: OnboardingDivision[];
  cups?: OnboardingCup[];
  clubs: OnboardingClub[];
  drawSeed: string;
  drawParticipants: ClubDrawParticipant[];
  preferenceRequests: ClubPreferenceRequest[];
  waitlist: WaitlistEntry[];
  auditLog: ClubBindingAuditEntry[];
  currentUser: CurrentOnboardingUser;
  initialMemberClubId: string | null;
  initialBindingOrigin?:
    | "self_pick"
    | "admin_assign"
    | "club_draw"
    | "club_invite"
    | null;
  initialUserRole?: "owner" | "admin" | "commissioner" | "member";
  initialEnteredWithoutClub: boolean;
}

const DIVISION_COLOR_PALETTE = [
  "#9cff93",
  "#00e3fd",
  "#ffe333",
  "#ff6e81",
] as const;

const MOCK_MANAGERS: ReadonlyArray<{
  id: string;
  name: string;
  username: string;
}> = [
  { id: "mgr-01", name: "Lucas Ferreira", username: "lucas_pes6" },
  { id: "mgr-02", name: "Mateus Rocha", username: "mrocha_ml" },
  { id: "mgr-03", name: "Thiago Mendes", username: "tmendes99" },
  { id: "mgr-04", name: "Gabriel Alves", username: "galves_x1" },
  { id: "mgr-05", name: "Bruno Oliveira", username: "brunooliv" },
  { id: "mgr-06", name: "Felipe Cardoso", username: "fcardoso" },
  { id: "mgr-07", name: "Diego Santos", username: "diegosfc" },
  { id: "mgr-08", name: "Rodrigo Lima", username: "rlima_pro" },
  { id: "mgr-09", name: "André Martins", username: "amartins" },
  { id: "mgr-10", name: "Caio Ribeiro", username: "caiorib" },
  { id: "mgr-11", name: "Vinícius Prado", username: "vprado" },
  { id: "mgr-12", name: "Rafael Nogueira", username: "rnogueira" },
];

const CLUB_STARS_BY_ID: Record<string, ClubRosterStar[]> = {
  rma: [
    { id: "s-rma-1", name: "Zidane", position: "AMF", overall: 95, isPreAllocated: true },
    { id: "s-rma-2", name: "Casillas", position: "GK", overall: 92 },
    { id: "s-rma-3", name: "Sergio Ramos", position: "RB", overall: 86 },
  ],
  bar: [
    { id: "s-bar-1", name: "Ronaldinho", position: "SS", overall: 98, isPreAllocated: true },
    { id: "s-bar-2", name: "Eto'o", position: "CF", overall: 93 },
    { id: "s-bar-3", name: "Puyol", position: "CB", overall: 91 },
  ],
  mil: [
    { id: "s-mil-1", name: "Nesta", position: "CB", overall: 94, isPreAllocated: true },
    { id: "s-mil-2", name: "Kaká", position: "AMF", overall: 93 },
    { id: "s-mil-3", name: "Pirlo", position: "DMF", overall: 90 },
  ],
  juv: [
    { id: "s-juv-1", name: "Buffon", position: "GK", overall: 96, isPreAllocated: true },
    { id: "s-juv-2", name: "Del Piero", position: "SS", overall: 91 },
    { id: "s-juv-3", name: "Zambrotta", position: "RB", overall: 89 },
  ],
  int: [
    { id: "s-int-1", name: "Adriano", position: "CF", overall: 96 },
    { id: "s-int-2", name: "Zanetti", position: "RB", overall: 90 },
    { id: "s-int-3", name: "Samuel", position: "CB", overall: 89 },
  ],
  mun: [
    { id: "s-mun-1", name: "Rooney", position: "CF", overall: 91 },
    { id: "s-mun-2", name: "Van der Sar", position: "GK", overall: 90 },
    { id: "s-mun-3", name: "Ferdinand", position: "CB", overall: 89 },
  ],
  che: [
    { id: "s-che-1", name: "Lampard", position: "CMF", overall: 92 },
    { id: "s-che-2", name: "Drogba", position: "CF", overall: 91 },
    { id: "s-che-3", name: "Carvalho", position: "CB", overall: 88 },
  ],
  ars: [
    { id: "s-ars-1", name: "Henry", position: "CF", overall: 97 },
    { id: "s-ars-2", name: "Fàbregas", position: "CMF", overall: 87 },
    { id: "s-ars-3", name: "Kolo Touré", position: "CB", overall: 86 },
  ],
  liv: [
    { id: "s-liv-1", name: "Gerrard", position: "CMF", overall: 92 },
    { id: "s-liv-2", name: "Xabi Alonso", position: "DMF", overall: 88 },
    { id: "s-liv-3", name: "Hyypiä", position: "CB", overall: 84 },
  ],
  bay: [
    { id: "s-bay-1", name: "Oliver Kahn", position: "GK", overall: 91 },
    { id: "s-bay-2", name: "Ballack", position: "AMF", overall: 90 },
    { id: "s-bay-3", name: "Makaay", position: "CF", overall: 88 },
  ],
  pal: [
    { id: "s-pal-1", name: "Marcos", position: "GK", overall: 84 },
    { id: "s-pal-2", name: "Edmundo", position: "CF", overall: 85 },
    { id: "s-pal-3", name: "Juninho Paulista", position: "AMF", overall: 83 },
  ],
  atm: [
    { id: "s-atm-1", name: "Fernando Torres", position: "CF", overall: 89 },
    { id: "s-atm-2", name: "Maxi Rodríguez", position: "RMF", overall: 85 },
    { id: "s-atm-3", name: "Perea", position: "CB", overall: 83 },
  ],
};

const DEFAULT_CURRENT_USER: CurrentOnboardingUser = {
  id: "current-user",
  name: "Você (Técnico)",
  username: "tecnico_legacy",
};

function buildDivisionsFromFederation(
  federation: Federation,
): OnboardingDivision[] {
  const leagues = (federation.details?.competitions ?? []).filter(
    (comp) => comp.type === "league",
  );

  if (leagues.length === 0) {
    return [
      {
        id: "div-main",
        name: "Divisão Única",
        acronym: "DIV",
        divisionLevel: 1,
        color: DIVISION_COLOR_PALETTE[0],
        clubsCount: Math.min(AVAILABLE_CLUBS.length, 12),
      },
    ];
  }

  return leagues.slice(0, 3).map((league, index) => ({
    id: `div-${index + 1}`,
    name: league.name,
    acronym: `D${index + 1}`,
    divisionLevel: index + 1,
    color:
      DIVISION_COLOR_PALETTE[index % DIVISION_COLOR_PALETTE.length] ?? "#9cff93",
    clubsCount: league.clubsCount ?? 12,
  }));
}

function deriveCupAcronym(name: string, index: number): string {
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (word) =>
        word.length > 1 &&
        !["de", "da", "do", "das", "dos"].includes(word.toLowerCase()),
    );

  if (words.length === 0) return `CP${index + 1}`;
  if (words.length === 1) return words[0]!.slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

function inferCatalogCupFormat(cupName: string, index: number): CupFormat {
  const normalized = cupName.toLowerCase();
  if (
    normalized.includes("champions") ||
    normalized.includes("libertadores") ||
    normalized.includes("world") ||
    normalized.includes("mundial") ||
    normalized.includes("inverno")
  ) {
    return "groups_knockout";
  }
  if (normalized.includes("supercopa")) {
    return "knockout";
  }
  return index === 0 && normalized.includes("continental")
    ? "groups_knockout"
    : "knockout";
}

function buildCupsFromFederation(
  federation: Federation,
  divisions: readonly OnboardingDivision[],
): OnboardingCup[] {
  const rawCups = (federation.details?.competitions ?? []).filter(
    (comp) => comp.type === "cup",
  );

  const primaryDivName = divisions[0]?.name ?? "Divisão Principal";

  return rawCups.map((cup, index) => {
    const cupFormat = inferCatalogCupFormat(cup.name, index);
    const totalSlots = cup.clubsCount ?? 16;
    const isSecondary =
      index > 0 || cup.name.toLowerCase().includes("sul-americana");

    return {
      id: `cup-${index + 1}`,
      name: cup.name,
      acronym: deriveCupAcronym(cup.name, index),
      category:
        cup.name.toLowerCase().includes("supercopa")
          ? "supercup"
          : isSecondary
            ? "secondary"
            : "main",
      cupFormat,
      totalSlots,
      groupsCount: cupFormat === "groups_knockout" ? 4 : 0,
      advancePerGroup: 2,
      knockoutLegs:
        cup.name.toLowerCase().includes("relâmpago") ? "single_leg" : "two_legs",
      finalLegs: "single_leg",
      knockoutTiebreak: "extra_time_penalties",
      awayGoalsRule: false,
      thirdPlaceMatch: cupFormat === "groups_knockout",
      qualificationSummary:
        divisions.length > 1
          ? isSecondary
            ? `Clubes de todas as divisões da federação em chave eliminatória oficial.`
            : `Melhores colocados da ${primaryDivName} e classificados das divisões de acesso.`
          : `Disputada pelos clubes da ${primaryDivName} conforme a colocação na liga.`,
    };
  });
}

function getDefaultStarsForClub(clubId: string, baseOvr: number): ClubRosterStar[] {
  const mapped = CLUB_STARS_BY_ID[clubId];
  if (mapped) {
    return mapped;
  }
  return [
    { id: `s-${clubId}-1`, name: "Capitão Titular", position: "CMF", overall: Math.min(95, Math.round(baseOvr + 4)) },
    { id: `s-${clubId}-2`, name: "Camisa 9", position: "CF", overall: Math.min(94, Math.round(baseOvr + 3)) },
    { id: `s-${clubId}-3`, name: "Zagueiro Central", position: "CB", overall: Math.min(91, Math.round(baseOvr + 1)) },
  ];
}

export function buildOnboardingScenarioFromCatalogFederation(
  federation: Federation,
): FederationOnboardingScenario {
  const effectiveStatus = getEffectiveFederationStatus(federation);
  const policy =
    federation.clubAssignment ?? createDefaultClubAssignmentPolicy();
  const divisions = buildDivisionsFromFederation(federation);
  const cups = buildCupsFromFederation(federation, divisions);
  const isFull = effectiveStatus === "full";
  const isMidSeason =
    federation.id === "1" ||
    federation.id === "6" ||
    federation.id === "9" ||
    federation.id === "12";
  const isPreDrawnRoster =
    policy.hidePreDrawnRoster || federation.id === "5" || federation.id === "1";

  const clubsSlice = AVAILABLE_CLUBS;
  const occupiedTargetCount = isFull
    ? clubsSlice.length
    : policy.mode === "club_draw"
      ? 6
      : 10;

  const starterBindingByFederationId: Record<
    string,
    {
      clubId: string;
      origin: "self_pick" | "admin_assign" | "club_draw";
      role: "owner" | "member";
      isLiveDraftPending?: boolean;
      standing: {
        position: number;
        played: number;
        points: number;
        wins: number;
        draws: number;
        losses: number;
      } | null;
    }
  > = {
    "3": {
      clubId: "ars",
      origin: "club_draw",
      role: "member",
      standing: {
        position: 4,
        played: 10,
        points: 21,
        wins: 6,
        draws: 3,
        losses: 1,
      },
    },
    "4": {
      clubId: "mil",
      origin: "club_draw",
      role: "owner",
      isLiveDraftPending: true,
      standing: null,
    },
    "5": {
      clubId: "juv",
      origin: "admin_assign",
      role: "owner",
      standing: {
        position: 2,
        played: 10,
        points: 24,
        wins: 7,
        draws: 3,
        losses: 0,
      },
    },
  };

  const starterBinding = starterBindingByFederationId[federation.id] ?? null;
  const isLiveDraftPending =
    starterBinding?.isLiveDraftPending !== undefined
      ? starterBinding.isLiveDraftPending
      : policy.mode === "club_draw" &&
        !isMidSeason &&
        !isFull &&
        starterBinding === null;

  const clubsWithDivision = clubsSlice.map((club, index) => {
    const isStarterUserClub = starterBinding?.clubId === club.id;
    const divisionIndex = isStarterUserClub
      ? 0
      : Math.min(
          divisions.length - 1,
          Math.floor((index * divisions.length) / clubsSlice.length),
        );
    return {
      club,
      index,
      division: divisions[divisionIndex]!,
    };
  });

  // Distribui posições únicas 1..N dentro de cada divisão, preservando a posição do clube inicial do usuário
  const standingByClubId = new Map<
    string,
    {
      position: number;
      played: number;
      points: number;
      wins: number;
      draws: number;
      losses: number;
    }
  >();

  if (isMidSeason || (starterBinding !== null && !isLiveDraftPending)) {
    for (const division of divisions) {
      const divItems = clubsWithDivision.filter(
        (item) => item.division.id === division.id,
      );
      const userItem = divItems.find(
        (item) => starterBinding?.clubId === item.club.id,
      );
      const reservedPos =
        userItem && starterBinding?.standing
          ? Math.min(divItems.length, Math.max(1, starterBinding.standing.position))
          : null;

      if (userItem && starterBinding?.standing && reservedPos !== null) {
        standingByClubId.set(userItem.club.id, {
          ...starterBinding.standing,
          position: reservedPos,
        });
      }

      let nextPos = 1;
      for (const item of divItems) {
        if (standingByClubId.has(item.club.id)) continue;
        if (nextPos === reservedPos) {
          nextPos += 1;
        }
        const position = nextPos;
        nextPos += 1;

        const maxPos = Math.max(divItems.length, 1);
        const points = Math.max(4, 28 - (position - 1) * 2 - (maxPos > 8 ? 0 : 1));
        const wins = Math.min(9, Math.max(1, Math.floor(points / 3)));
        const draws = Math.max(0, Math.min(10 - wins, points - wins * 3));
        const losses = Math.max(0, 10 - wins - draws);

        standingByClubId.set(item.club.id, {
          position,
          played: 10,
          points: wins * 3 + draws,
          wins,
          draws,
          losses,
        });
      }
    }
  }

  const clubs: OnboardingClub[] = clubsWithDivision.map(
    ({ club, index, division }) => {
      const isStarterUserClub = starterBinding?.clubId === club.id;
      const isOccupied = isStarterUserClub || index < occupiedTargetCount;
      const manager = isStarterUserClub
        ? {
            id: DEFAULT_CURRENT_USER.id,
            name: DEFAULT_CURRENT_USER.name,
            username: DEFAULT_CURRENT_USER.username,
          }
        : isOccupied
          ? MOCK_MANAGERS[index % MOCK_MANAGERS.length]!
          : null;

      const baseOvr = Number((84.8 - index * 0.35).toFixed(1));
      const baseBudget =
        division.divisionLevel === 1
          ? 145_000_000 - index * 3_500_000
          : 105_000_000 - (index % 6) * 2_500_000;

      return {
        id: club.id,
        name: club.name,
        abbreviation: club.abbreviation,
        logoUrl: club.logoUrl ?? "",
        divisionId: division.id,
        divisionName: division.name,
        divisionLevel: division.divisionLevel,
        budget: Math.max(40_000_000, baseBudget),
        currencySymbol: "€",
        averageOvr: baseOvr,
        squadCount: 20,
        highlightPlayers: getDefaultStarsForClub(club.id, baseOvr),
        standing: standingByClubId.get(club.id) ?? null,
        isEconomyFrozen: isMidSeason && !isOccupied,
        managerId: manager?.id ?? null,
        managerName: manager?.name ?? null,
        managerUsername: manager?.username ?? null,
        version: isOccupied ? 2 : 1,
      };
    },
  );

  const vacantClubs = clubs.filter((club) => club.managerId === null);

  const preferenceRequests: ClubPreferenceRequest[] = [];
  if (policy.mode === "admin_assign" && vacantClubs.length >= 2) {
    preferenceRequests.push(
      {
        id: "req-mock-1",
        memberId: "cand-01",
        memberName: "Henrique Duarte",
        memberUsername: "hduarte_pes",
        preferredClubIds: vacantClubs.slice(0, 2).map((c) => c.id),
        anyAvailableClub: false,
        note: "Jogo todos os dias após 20h no PES6J, conexão cabeada 30ms.",
        status: "pending",
        assignedClubId: null,
        submittedAtIso: "2026-11-28T13:15:00.000Z",
        resolvedAtIso: null,
        resolvedBy: null,
      },
      {
        id: "req-mock-2",
        memberId: "cand-02",
        memberName: "Pedro Vasconcelos",
        memberUsername: "pvasco_ml",
        preferredClubIds: [],
        anyAvailableClub: true,
        note: "Veterano de Master Liga, aceito qualquer clube disponível.",
        status: "pending",
        assignedClubId: null,
        submittedAtIso: "2026-11-28T14:05:00.000Z",
        resolvedAtIso: null,
        resolvedBy: null,
      },
    );
  }

  const drawParticipants: ClubDrawParticipant[] = [
    {
      memberId: DEFAULT_CURRENT_USER.id,
      memberName: DEFAULT_CURRENT_USER.name,
      memberUsername: DEFAULT_CURRENT_USER.username,
      checkedIn: false,
      checkedInAtIso: null,
    },
    {
      memberId: "lobby-01",
      memberName: "Henrique Duarte",
      memberUsername: "hduarte_pes",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T12:10:00.000Z",
    },
    {
      memberId: "lobby-02",
      memberName: "Pedro Vasconcelos",
      memberUsername: "pvasco_ml",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T12:18:00.000Z",
    },
    {
      memberId: "lobby-03",
      memberName: "Gustavo Nery",
      memberUsername: "gnery_06",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T12:25:00.000Z",
    },
    {
      memberId: "lobby-04",
      memberName: "Igor Teixeira",
      memberUsername: "igorteixeira",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T12:42:00.000Z",
    },
    {
      memberId: "lobby-05",
      memberName: "Danilo Braga",
      memberUsername: "dbraga_br",
      checkedIn: true,
      checkedInAtIso: "2026-11-28T13:02:00.000Z",
    },
  ];

  const waitlist: WaitlistEntry[] = isFull
    ? [
        {
          memberId: "wl-01",
          memberName: "Eduardo Queiroz",
          memberUsername: "equeiroz",
          joinedAtIso: "2026-11-27T19:00:00.000Z",
          position: 1,
        },
        {
          memberId: "wl-02",
          memberName: "Marcelo Lins",
          memberUsername: "mlins_pes",
          joinedAtIso: "2026-11-28T09:30:00.000Z",
          position: 2,
        },
      ]
    : [];

  return {
    federationId: federation.id,
    federationName: federation.name,
    slug: federation.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, ""),
    logo: federation.logo,
    coverImage: federation.coverImage,
    formatLabel: federation.format,
    seasonLabel: federation.details?.seasonLabel ?? "Temporada 01",
    patchLabel: federation.patch ?? "PES 6 Vanilla",
    organizerName: federation.details?.organizer ?? "Comissão Organizadora",
    admissionStatus: effectiveStatus,
    isMidSeason,
    isPreDrawnRoster,
    isLiveDraftPending,
    currencySymbol: "€",
    policy,
    divisions,
    cups,
    clubs,
    drawSeed: DEFAULT_CLUB_DRAW_SEED,
    drawParticipants,
    preferenceRequests,
    waitlist,
    auditLog: [
      {
        id: `audit-init-${federation.id}`,
        action: "entered_without_club",
        actorName: federation.details?.organizer ?? "Sistema",
        summary: `Lobby de vínculo aberto para ${federation.details?.seasonLabel ?? "Temporada 01"} (${clubs.length - vacantClubs.length}/${clubs.length} clubes ocupados).`,
        timestampIso: "2026-11-28T11:00:00.000Z",
      },
    ],
    currentUser: DEFAULT_CURRENT_USER,
    initialMemberClubId: starterBinding?.clubId ?? null,
    initialBindingOrigin: starterBinding?.origin ?? null,
    initialUserRole: starterBinding?.role ?? "member",
    initialEnteredWithoutClub: false,
  };
}

export function getCatalogOnboardingScenarioById(
  federationId: string,
): FederationOnboardingScenario | null {
  const federation = FEDERATIONS_MOCK_DATA.find(
    (item) => item.id === federationId,
  );
  if (!federation) {
    return null;
  }
  return buildOnboardingScenarioFromCatalogFederation(federation);
}

export function buildOnboardingScenarioFromDeployManifest(
  federationId: string,
  manifest: FederationDeployManifest,
): FederationOnboardingScenario {
  const divisions: OnboardingDivision[] =
    manifest.competitions.leagues.length > 0
      ? manifest.competitions.leagues.map((league, index) => ({
          id: league.id,
          name: league.name || `${league.divisionLevel}ª Divisão`,
          acronym: league.acronym || `D${league.divisionLevel}`,
          divisionLevel: league.divisionLevel,
          color:
            DIVISION_COLOR_PALETTE[index % DIVISION_COLOR_PALETTE.length] ??
            "#9cff93",
          clubsCount: league.clubsCount,
        }))
      : [
          {
            id: "div-1",
            name: "Divisão Principal",
            acronym: "DIV",
            divisionLevel: 1,
            color: "#9cff93",
            clubsCount: manifest.baseSetup.selectedClubIds.length,
          },
        ];

  const cups: OnboardingCup[] = manifest.competitions.cups.map((cup, index) => ({
    id: cup.id || `cup-${index + 1}`,
    name: cup.name || `Copa ${index + 1}`,
    acronym: cup.acronym || deriveCupAcronym(cup.name || `Copa ${index + 1}`, index),
    category: cup.category,
    cupFormat: cup.cupFormat,
    totalSlots: cup.totalSlots,
    groupsCount:
      cup.cupFormat === "groups_knockout"
        ? Math.min(4, Math.max(2, Math.floor(cup.totalSlots / 4)))
        : 0,
    advancePerGroup: 2,
    knockoutLegs: "two_legs",
    finalLegs: "single_leg",
    knockoutTiebreak: "extra_time_penalties",
    awayGoalsRule: false,
    thirdPlaceMatch: cup.cupFormat === "groups_knockout",
    qualificationSummary:
      divisions.length > 1
        ? `Disputada pelos clubes qualificados entre as ${divisions.length} divisões da federação.`
        : "Clubes participantes definidos pela comissão organizadora.",
  }));

  const clubLookup = new Map(AVAILABLE_CLUBS.map((club) => [club.id, club]));
  const rosterByClubId = new Map(
    (manifest.draft.rosterSnapshot?.clubs ?? []).map((entry) => [
      entry.clubId,
      entry,
    ]),
  );

  const selectedIds = manifest.baseSetup.selectedClubIds;
  const clubs: OnboardingClub[] = selectedIds.map((clubId, index) => {
    const baseClub = clubLookup.get(clubId);
    const divisionIndex = Math.min(
      divisions.length - 1,
      Math.floor((index * divisions.length) / Math.max(1, selectedIds.length)),
    );
    const division = divisions[divisionIndex]!;
    const rosterEntry = rosterByClubId.get(clubId);
    const avgOvr =
      rosterEntry?.averageOvr ?? Number((84.2 - index * 0.2).toFixed(1));

    return {
      id: clubId,
      name: baseClub?.name ?? clubId.toUpperCase(),
      abbreviation: baseClub?.abbreviation ?? clubId.slice(0, 3).toUpperCase(),
      logoUrl: baseClub?.logoUrl ?? "",
      divisionId: division.id,
      divisionName: division.name,
      divisionLevel: division.divisionLevel,
      budget: division.divisionLevel === 1 ? 120_000_000 : 90_000_000,
      currencySymbol: manifest.finances.currencySymbol || "€",
      averageOvr: avgOvr,
      squadCount:
        rosterEntry?.playerIds.length ??
        manifest.baseSetup.positionCounts.goalkeepers +
          manifest.baseSetup.positionCounts.defenders +
          manifest.baseSetup.positionCounts.midfielders +
          manifest.baseSetup.positionCounts.forwards,
      highlightPlayers: getDefaultStarsForClub(clubId, avgOvr),
      standing: null,
      isEconomyFrozen: false,
      managerId: null,
      managerName: null,
      managerUsername: null,
      version: 1,
    };
  });

  const isPreDrawnRoster = manifest.draft.rosterSnapshot !== null;
  const isLiveDraftPending =
    manifest.draft.draftMode !== "balanced_auto" ||
    manifest.draft.executionTiming === "post_deploy";

  const drawParticipants: ClubDrawParticipant[] = [
    {
      memberId: DEFAULT_CURRENT_USER.id,
      memberName: DEFAULT_CURRENT_USER.name,
      memberUsername: DEFAULT_CURRENT_USER.username,
      checkedIn: false,
      checkedInAtIso: null,
    },
    ...MOCK_MANAGERS.slice(0, Math.max(0, clubs.length - 1)).map((mgr) => ({
      memberId: mgr.id,
      memberName: mgr.name,
      memberUsername: mgr.username,
      checkedIn: true,
      checkedInAtIso: "2026-11-28T14:00:00.000Z",
    })),
  ];

  return {
    federationId,
    federationName: manifest.identity.name,
    slug: manifest.identity.slug,
    seasonLabel: manifest.identity.seasonName,
    patchLabel: manifest.identity.patchLabel,
    organizerName: "Você (Organizador)",
    admissionStatus:
      manifest.identity.visibility === "public" ? "open" : "request",
    isMidSeason: false,
    isPreDrawnRoster,
    isLiveDraftPending,
    currencySymbol: manifest.finances.currencySymbol || "€",
    policy: manifest.clubAssignment,
    divisions,
    cups,
    clubs,
    drawSeed: manifest.draft.seed || DEFAULT_CLUB_DRAW_SEED,
    drawParticipants,
    preferenceRequests: [],
    waitlist: [],
    auditLog: [
      {
        id: `audit-deploy-${federationId}`,
        action: "entered_without_club",
        actorName: "Deploy Passo 06",
        summary: `Federação provisionada localmente (${clubs.length} clubes prontos para vínculo).`,
        timestampIso: "2026-11-28T15:00:00.000Z",
      },
    ],
    currentUser: DEFAULT_CURRENT_USER,
    initialMemberClubId: null,
    initialBindingOrigin: null,
    initialUserRole: "owner",
    initialEnteredWithoutClub: true,
  };
}
