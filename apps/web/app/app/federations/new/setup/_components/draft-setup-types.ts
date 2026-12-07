import type { PositionCategory } from "../../../../../../types/players";
import type { Club } from "./club-selection-table/column";
import type { Player as TablePlayer } from "./player-selection-table/columns";

export type PositionCounts = {
  goalkeepers: number;
  defenders: number;
  midfielders: number;
  forwards: number;
};

export type OptFileStatus =
  | "idle"
  | "ready"
  | "uploading"
  | "completed"
  | "error";

export type OverallDistributionRule = {
  id: string;
  range: {
    min: number;
    max: number;
  };
  quantity: number;
};

export type PreAllocatedPlayer = {
  id: string;
  playerId: string;
  name: string;
  positions: string[];
  allocatedClubId: string;
  allocatedAt: string;
  overall: number;
};

export type FederationClub = Club & {
  id: string;
};

export type PositionFilterCategory = "ALL" | PositionCategory;

export type DraftSetupState = {
  optSnapshotId: string | null;
  optStatus: OptFileStatus;
  optFileName: string | null;
  positionCounts: PositionCounts;
  selectedClubIds: string[];
  selectedPlayerIds: string[];
  overallRules: OverallDistributionRule[];
  preAllocatedPlayers: PreAllocatedPlayer[];
  playerPositionCategoryFilter: PositionFilterCategory;
  playerOverallFilter: [number | undefined, number | undefined] | null;
};

export const MIN_PLAYERS_PER_CLUB = 11;
export const MAX_PLAYERS_PER_CLUB = 32;
export const MIN_CLUBS_REQUIRED = 2;
export const RECOMMENDED_AUCTION_SURPLUS = 20;

export const SQUAD_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  counts: PositionCounts;
}> = [
  {
    id: "compact",
    label: "Enxuto (16)",
    description: "2 GK • 5 DEF • 6 MID • 3 FWD (16 vagas livres p/ mercado)",
    counts: { goalkeepers: 2, defenders: 5, midfielders: 6, forwards: 3 },
  },
  {
    id: "standard",
    label: "Padrão (20)",
    description: "2 GK • 6 DEF • 8 MID • 4 FWD (12 vagas livres p/ mercado)",
    counts: { goalkeepers: 2, defenders: 6, midfielders: 8, forwards: 4 },
  },
  {
    id: "deep",
    label: "Amplo (24)",
    description: "3 GK • 7 DEF • 9 MID • 5 FWD (8 vagas livres p/ mercado)",
    counts: { goalkeepers: 3, defenders: 7, midfielders: 9, forwards: 5 },
  },
  {
    id: "full",
    label: "Completo (32)",
    description: "3 GK • 10 DEF • 12 MID • 7 FWD (lotação máxima do PES 6)",
    counts: { goalkeepers: 3, defenders: 10, midfielders: 12, forwards: 7 },
  },
];

export const INITIAL_POSITION_COUNTS: PositionCounts = {
  goalkeepers: 2,
  defenders: 6,
  midfielders: 8,
  forwards: 4,
};

export const AVAILABLE_CLUBS: FederationClub[] = [
  {
    id: "pal",
    logoUrl: "https://img.sofascore.com/api/v1/team/1963/image",
    name: "Palmeiras",
    abbreviation: "PAL",
  },
  {
    id: "rma",
    logoUrl: "https://img.sofascore.com/api/v1/team/2829/image",
    name: "Real Madrid",
    abbreviation: "RMA",
  },
  {
    id: "bar",
    logoUrl: "https://img.sofascore.com/api/v1/team/2817/image",
    name: "Barcelona",
    abbreviation: "BAR",
  },
  {
    id: "atm",
    logoUrl: "https://img.sofascore.com/api/v1/team/2836/image",
    name: "Atlético de Madrid",
    abbreviation: "ATM",
  },
  {
    id: "mci",
    logoUrl: "https://img.sofascore.com/api/v1/team/17/image",
    name: "Manchester City",
    abbreviation: "MCI",
  },
  {
    id: "mun",
    logoUrl: "https://img.sofascore.com/api/v1/team/35/image",
    name: "Manchester United",
    abbreviation: "MUN",
  },
  {
    id: "liv",
    logoUrl: "https://img.sofascore.com/api/v1/team/44/image",
    name: "Liverpool",
    abbreviation: "LIV",
  },
  {
    id: "che",
    logoUrl: "https://img.sofascore.com/api/v1/team/38/image",
    name: "Chelsea",
    abbreviation: "CHE",
  },
  {
    id: "ars",
    logoUrl: "https://img.sofascore.com/api/v1/team/42/image",
    name: "Arsenal",
    abbreviation: "ARS",
  },
  {
    id: "tot",
    logoUrl: "https://img.sofascore.com/api/v1/team/33/image",
    name: "Tottenham",
    abbreviation: "TOT",
  },
  {
    id: "bay",
    logoUrl: "https://img.sofascore.com/api/v1/team/2672/image",
    name: "Bayern Munich",
    abbreviation: "BAY",
  },
  {
    id: "bvb",
    logoUrl: "https://img.sofascore.com/api/v1/team/2673/image",
    name: "Borussia Dortmund",
    abbreviation: "BVB",
  },
  {
    id: "juv",
    logoUrl: "https://img.sofascore.com/api/v1/team/2687/image",
    name: "Juventus",
    abbreviation: "JUV",
  },
  {
    id: "int",
    logoUrl: "https://img.sofascore.com/api/v1/team/2697/image",
    name: "Inter Milan",
    abbreviation: "INT",
  },
  {
    id: "mil",
    logoUrl: "https://img.sofascore.com/api/v1/team/2692/image",
    name: "AC Milan",
    abbreviation: "MIL",
  },
  {
    id: "psg",
    logoUrl: "https://img.sofascore.com/api/v1/team/1644/image",
    name: "Paris Saint-Germain",
    abbreviation: "PSG",
  },
];

export const INITIAL_SELECTED_CLUB_IDS: string[] = [
  "rma",
  "bar",
  "mun",
  "che",
  "juv",
  "mil",
];

export const INITIAL_OVERALL_RULES: OverallDistributionRule[] = [
  {
    id: "ovr-elite",
    range: { min: 90, max: 99 },
    quantity: 2,
  },
  {
    id: "ovr-great",
    range: { min: 85, max: 89 },
    quantity: 4,
  },
  {
    id: "ovr-good",
    range: { min: 80, max: 84 },
    quantity: 4,
  },
  {
    id: "ovr-common",
    range: { min: 70, max: 79 },
    quantity: 6,
  },
];

export const INITIAL_PRE_ALLOCATED_PLAYERS: PreAllocatedPlayer[] = [
  {
    id: "alloc-1",
    playerId: "23",
    name: "Nesta",
    positions: ["CB"],
    allocatedClubId: "mil",
    allocatedAt: "AC Milan",
    overall: 94,
  },
  {
    id: "alloc-2",
    playerId: "5",
    name: "Zidane",
    positions: ["AMF"],
    allocatedClubId: "rma",
    allocatedAt: "Real Madrid",
    overall: 95,
  },
  {
    id: "alloc-3",
    playerId: "13",
    name: "Buffon",
    positions: ["GK"],
    allocatedClubId: "juv",
    allocatedAt: "Juventus",
    overall: 96,
  },
  {
    id: "alloc-4",
    playerId: "2",
    name: "Ronaldinho",
    positions: ["SS"],
    allocatedClubId: "bar",
    allocatedAt: "Barcelona",
    overall: 98,
  },
];

export const EXTRA_OPT_PLAYERS: TablePlayer[] = [
  {
    id: "161",
    name: "Iker Casillas",
    nationality: "Spain",
    originalClub: "Real Madrid",
    overall: 92,
    position: "GK",
  },
  {
    id: "162",
    name: "Edwin van der Sar",
    nationality: "Netherlands",
    originalClub: "Manchester United",
    overall: 90,
    position: "GK",
  },
  {
    id: "163",
    name: "Oliver Kahn",
    nationality: "Germany",
    originalClub: "Bayern Munich",
    overall: 91,
    position: "GK",
  },
  {
    id: "164",
    name: "Jens Lehmann",
    nationality: "Germany",
    originalClub: "Arsenal",
    overall: 86,
    position: "GK",
  },
  {
    id: "165",
    name: "Víctor Valdés",
    nationality: "Spain",
    originalClub: "Barcelona",
    overall: 85,
    position: "GK",
  },
  {
    id: "166",
    name: "Pepe Reina",
    nationality: "Spain",
    originalClub: "Liverpool",
    overall: 84,
    position: "GK",
  },
  {
    id: "167",
    name: "Francesco Toldo",
    nationality: "Italy",
    originalClub: "Inter Milan",
    overall: 86,
    position: "GK",
  },
  {
    id: "168",
    name: "Rogério Ceni",
    nationality: "Brazil",
    originalClub: "São Paulo",
    overall: 85,
    position: "GK",
  },
  {
    id: "169",
    name: "Marcos",
    nationality: "Brazil",
    originalClub: "Palmeiras",
    overall: 84,
    position: "GK",
  },
  {
    id: "170",
    name: "Grégory Coupet",
    nationality: "France",
    originalClub: "Lyon",
    overall: 84,
    position: "GK",
  },
  {
    id: "171",
    name: "Sébastien Frey",
    nationality: "France",
    originalClub: "Fiorentina",
    overall: 83,
    position: "GK",
  },
  {
    id: "172",
    name: "Santiago Cañizares",
    nationality: "Spain",
    originalClub: "Valencia",
    overall: 85,
    position: "GK",
  },
  {
    id: "173",
    name: "Shay Given",
    nationality: "Ireland",
    originalClub: "Newcastle United",
    overall: 82,
    position: "GK",
  },
  {
    id: "174",
    name: "Paul Robinson",
    nationality: "England",
    originalClub: "Tottenham",
    overall: 81,
    position: "GK",
  },
  {
    id: "175",
    name: "Carlo Cudicini",
    nationality: "Italy",
    originalClub: "Chelsea",
    overall: 80,
    position: "GK",
  },
  {
    id: "176",
    name: "Sergio Ramos",
    nationality: "Spain",
    originalClub: "Real Madrid",
    overall: 86,
    position: "RB",
  },
  {
    id: "177",
    name: "Walter Samuel",
    nationality: "Argentina",
    originalClub: "Inter Milan",
    overall: 89,
    position: "CB",
  },
  {
    id: "178",
    name: "Ricardo Carvalho",
    nationality: "Portugal",
    originalClub: "Chelsea",
    overall: 88,
    position: "CB",
  },
  {
    id: "179",
    name: "Kolo Touré",
    nationality: "Ivory Coast",
    originalClub: "Arsenal",
    overall: 86,
    position: "CB",
  },
  {
    id: "180",
    name: "Gianluca Zambrotta",
    nationality: "Italy",
    originalClub: "Juventus",
    overall: 89,
    position: "RB",
  },
  {
    id: "181",
    name: "Nemanja Vidić",
    nationality: "Serbia",
    originalClub: "Manchester United",
    overall: 84,
    position: "CB",
  },
  {
    id: "182",
    name: "Patrice Evra",
    nationality: "France",
    originalClub: "Manchester United",
    overall: 82,
    position: "LB",
  },
  {
    id: "183",
    name: "Willy Sagnol",
    nationality: "France",
    originalClub: "Bayern Munich",
    overall: 84,
    position: "RB",
  },
  {
    id: "184",
    name: "Rafael Márquez",
    nationality: "Mexico",
    originalClub: "Barcelona",
    overall: 85,
    position: "CB",
  },
  {
    id: "185",
    name: "Sami Hyypiä",
    nationality: "Finland",
    originalClub: "Liverpool",
    overall: 84,
    position: "CB",
  },
  {
    id: "186",
    name: "Iván Córdoba",
    nationality: "Colombia",
    originalClub: "Inter Milan",
    overall: 86,
    position: "CB",
  },
  {
    id: "187",
    name: "Eric Abidal",
    nationality: "France",
    originalClub: "Lyon",
    overall: 83,
    position: "LB",
  },
  {
    id: "188",
    name: "Dani Alves",
    nationality: "Brazil",
    originalClub: "Sevilla",
    overall: 84,
    position: "RB",
  },
  {
    id: "189",
    name: "Cris",
    nationality: "Brazil",
    originalClub: "Lyon",
    overall: 83,
    position: "CB",
  },
  {
    id: "190",
    name: "Míchel Salgado",
    nationality: "Spain",
    originalClub: "Real Madrid",
    overall: 81,
    position: "RB",
  },
  {
    id: "191",
    name: "William Gallas",
    nationality: "France",
    originalClub: "Chelsea",
    overall: 86,
    position: "CB",
  },
  {
    id: "192",
    name: "Sol Campbell",
    nationality: "England",
    originalClub: "Arsenal",
    overall: 85,
    position: "CB",
  },
  {
    id: "193",
    name: "Gary Neville",
    nationality: "England",
    originalClub: "Manchester United",
    overall: 82,
    position: "RB",
  },
  {
    id: "194",
    name: "John Arne Riise",
    nationality: "Norway",
    originalClub: "Liverpool",
    overall: 82,
    position: "LB",
  },
  {
    id: "195",
    name: "Paulo Ferreira",
    nationality: "Portugal",
    originalClub: "Chelsea",
    overall: 79,
    position: "RB",
  },
];
