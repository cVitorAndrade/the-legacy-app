import type {
  OnboardingClub,
  OnboardingDivision,
} from "../../../_shared/club-assignment";
import type { FederationCompetitionPreview } from "../../../_components/federation-types";
import { INITIAL_TIEBREAKERS } from "../../../new/competitions/_components/types";

export type StandingRankingSlug =
  | "scorers"
  | "assists"
  | "goalkeepers"
  | "ratings"
  | "discipline";

export type StandingNavKey = "table" | StandingRankingSlug;

export type TableScopeFilter = "overall" | "home" | "away";

export type FormOutcome = "W" | "D" | "L";

export interface RecentFormMatch {
  id: string;
  outcome: FormOutcome;
  roundLabel: string;
  clubAbbreviation: string;
  clubName: string;
  opponentAbbreviation: string;
  opponentName: string;
  clubScore: number;
  opponentScore: number;
  isHome: boolean;
}

export type ZoneTone =
  | "primary"
  | "secondary"
  | "quaternary"
  | "violet"
  | "orange"
  | "tertiary";

export type CompetitionZoneKind =
  | "primary_cup"
  | "secondary_cup"
  | "promotion"
  | "promotion_playoff"
  | "relegation_playoff"
  | "relegation";

export interface CompetitionZone {
  id: string;
  kind: CompetitionZoneKind;
  label: string;
  shortLabel: string;
  description: string;
  fromPosition: number;
  toPosition: number;
  tone: ZoneTone;
}

export interface SplitRecordStats {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winRate: number | null;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
}

export interface EnrichedClubStandingRow {
  club: OnboardingClub;
  position: number;
  previousPosition: number;
  positionDelta: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winRate: number | null;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
  home: SplitRecordStats;
  away: SplitRecordStats;
  yellowCards: number;
  redCards: number;
  zone: CompetitionZone | null;
}

export interface PlayerRankingEntry {
  id: string;
  name: string;
  position: string;
  overall: number;
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  clubLogoUrl: string;
  divisionId: string;
  matchesPlayed: number;
  goals: number;
  penalties: number;
  freeKicks: number;
  assists: number;
  goalContributions: number;
  goalsPerMatch: number;
  assistsPerMatch: number;
  keyPassesPerMatch: number;
  cleanSheets: number;
  goalsConceded: number;
  goalsConcededPerMatch: number;
  saves: number;
  penaltiesSaved: number;
  averageRating: number;
  motmAwards: number;
  yellowCards: number;
  redCards: number;
  foulsCommitted: number;
  disciplinePoints: number;
  isSuspendedNextMatch: boolean;
  isAtCardRisk: boolean;
}

export interface ClubFairPlayEntry {
  clubId: string;
  clubName: string;
  clubAbbreviation: string;
  clubLogoUrl: string;
  managerName: string | null;
  positionInLeague: number;
  played: number;
  yellowCards: number;
  redCards: number;
  disciplinePoints: number;
  cardsPerMatch: number;
  fairPlayScore: number;
}

export interface DivisionSummaryMetrics {
  hasSeasonStarted: boolean;
  currentRound: number;
  totalRounds: number;
  seasonProgressPercent: number;
  totalGoals: number;
  goalsPerMatch: number;
  bestAttack: EnrichedClubStandingRow | null;
  bestDefense: EnrichedClubStandingRow | null;
  bestHome: EnrichedClubStandingRow | null;
  bestAway: EnrichedClubStandingRow | null;
}

export interface StandingNavDescriptor {
  key: StandingNavKey;
  slug: StandingRankingSlug | null;
  label: string;
  shortLabel: string;
  description: string;
}

export const STANDINGS_NAV_DESCRIPTORS: readonly StandingNavDescriptor[] = [
  {
    key: "table",
    slug: null,
    label: "Tabela Geral",
    shortLabel: "Tabela",
    description: "Classificação dos clubes e zonas de competição",
  },
  {
    key: "scorers",
    slug: "scorers",
    label: "Artilharia",
    shortLabel: "Artilharia",
    description: "Chuteira de Ouro • Gols, pênaltis e média por jogo",
  },
  {
    key: "assists",
    slug: "assists",
    label: "Assistências",
    shortLabel: "Garçons",
    description: "Líderes em passes decisivos e participações em gol (G+A)",
  },
  {
    key: "goalkeepers",
    slug: "goalkeepers",
    label: "Luva de Ouro",
    shortLabel: "Goleiros",
    description: "Jogos sem sofrer gol, média de gols sofridos e defesas",
  },
  {
    key: "ratings",
    slug: "ratings",
    label: "Craque (MVP)",
    shortLabel: "MVP & Notas",
    description: "Maior nota média PES 6 e prêmios de Melhor em Campo",
  },
  {
    key: "discipline",
    slug: "discipline",
    label: "Disciplina & Fair Play",
    shortLabel: "Disciplina",
    description: "Cartões, atletas pendurados e ranking Fair Play de clubes",
  },
] as const;

export const VALID_RANKING_SLUGS: ReadonlySet<StandingRankingSlug> = new Set([
  "scorers",
  "assists",
  "goalkeepers",
  "ratings",
  "discipline",
]);

export function isStandingRankingSlug(
  value: string,
): value is StandingRankingSlug {
  return VALID_RANKING_SLUGS.has(value as StandingRankingSlug);
}

export const DEFAULT_DIVISION_TIEBREAKERS = INITIAL_TIEBREAKERS.slice(0, 6);

export interface ZoneToneVisualClasses {
  barClass: string;
  softRowTintClass: string;
  badgeClass: string;
  dotClass: string;
  rankTextClass: string;
  legendBorderClass: string;
  glowClass: string;
}

export const ZONE_TONE_CLASSES: Record<ZoneTone, ZoneToneVisualClasses> = {
  primary: {
    barClass: "bg-primary",
    softRowTintClass: "bg-primary/[0.04]",
    badgeClass: "border-primary/45 bg-primary/15 text-primary",
    dotClass: "bg-primary",
    rankTextClass: "text-primary",
    legendBorderClass: "border-primary/45 bg-primary/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--primary)_55%,transparent)]",
  },
  secondary: {
    barClass: "bg-secondary",
    softRowTintClass: "bg-secondary/[0.04]",
    badgeClass: "border-secondary/45 bg-secondary/15 text-secondary",
    dotClass: "bg-secondary",
    rankTextClass: "text-secondary",
    legendBorderClass: "border-secondary/45 bg-secondary/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--secondary)_55%,transparent)]",
  },
  quaternary: {
    barClass: "bg-quaternary",
    softRowTintClass: "bg-quaternary/[0.04]",
    badgeClass: "border-quaternary/45 bg-quaternary/15 text-quaternary",
    dotClass: "bg-quaternary",
    rankTextClass: "text-quaternary",
    legendBorderClass: "border-quaternary/45 bg-quaternary/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--quaternary)_55%,transparent)]",
  },
  violet: {
    barClass: "bg-serie-1",
    softRowTintClass: "bg-serie-1/[0.05]",
    badgeClass: "border-serie-1/55 bg-background/85 text-foreground",
    dotClass: "bg-serie-1",
    rankTextClass: "text-serie-1",
    legendBorderClass: "border-serie-1/45 bg-serie-1/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--serie-1)_55%,transparent)]",
  },
  orange: {
    barClass: "bg-serie-5",
    softRowTintClass: "bg-serie-5/[0.04]",
    badgeClass: "border-serie-5/45 bg-serie-5/15 text-serie-5",
    dotClass: "bg-serie-5",
    rankTextClass: "text-serie-5",
    legendBorderClass: "border-serie-5/45 bg-serie-5/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--serie-5)_55%,transparent)]",
  },
  tertiary: {
    barClass: "bg-tertiary",
    softRowTintClass: "bg-tertiary/[0.05]",
    badgeClass: "border-tertiary/45 bg-tertiary/15 text-tertiary",
    dotClass: "bg-tertiary",
    rankTextClass: "text-tertiary",
    legendBorderClass: "border-tertiary/45 bg-tertiary/10",
    glowClass: "shadow-[0_0_12px_color-mix(in_srgb,var(--tertiary)_55%,transparent)]",
  },
};

function fnv1a32(input: string, initialSeed = 0x811c9dc5): number {
  let hash = initialSeed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function seededInt(seed: string, min: number, max: number): number {
  if (max <= min) return min;
  const hash = fnv1a32(seed);
  return min + (hash % (max - min + 1));
}

function buildCompetitionAcronym(name: string, fallback: string): string {
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !["de", "da", "do", "das", "dos"].includes(word.toLowerCase()));

  if (words.length === 0) return fallback;
  if (words.length === 1) {
    return words[0]!.slice(0, 3).toUpperCase();
  }
  return words
    .slice(0, 3)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

/**
 * Gera zonas de classificação disjuntas e ordenadas (1..totalClubs)
 * baseadas no nível da divisão e nas copas configuradas na federação.
 */
export function buildCompetitionZones(params: {
  totalClubs: number;
  division: Pick<OnboardingDivision, "id" | "name" | "divisionLevel">;
  allDivisions: readonly Pick<OnboardingDivision, "id" | "name" | "divisionLevel">[];
  competitions: readonly FederationCompetitionPreview[];
}): CompetitionZone[] {
  const { totalClubs, division, allDivisions, competitions } = params;
  if (totalClubs < 2) return [];

  const cups = competitions.filter((comp) => comp.type === "cup");
  const primaryCup = cups[0] ?? null;
  const secondaryCup = cups[1] ?? null;

  const higherDivision =
    allDivisions.find(
      (candidate) => candidate.divisionLevel === division.divisionLevel - 1,
    ) ?? null;
  const lowerDivision =
    allDivisions.find(
      (candidate) => candidate.divisionLevel === division.divisionLevel + 1,
    ) ?? null;

  const isTopDivision = division.divisionLevel === 1;
  const zones: CompetitionZone[] = [];

  // 1. Zonas inferiores primeiro para sabermos o teto disponível sem sobreposição
  const hasRelegation = lowerDivision !== null || (isTopDivision && totalClubs >= 6);
  let relegationCount = 0;
  let relegationPlayoffCount = 0;

  if (hasRelegation) {
    if (totalClubs >= 16) {
      relegationCount = 4;
      relegationPlayoffCount = totalClubs >= 18 ? 1 : 0;
    } else if (totalClubs >= 10) {
      relegationCount = 2;
      relegationPlayoffCount = 1;
    } else if (totalClubs >= 6) {
      relegationCount = 2;
    } else {
      relegationCount = 1;
    }
  }

  const bottomReservedStart =
    totalClubs - relegationCount - relegationPlayoffCount + 1;
  const maxTopEnd = Math.max(1, bottomReservedStart - 1);

  // 2. Zonas superiores (Topo da tabela)
  if (isTopDivision) {
    const primarySlots =
      totalClubs >= 12 ? 4 : totalClubs >= 8 ? 3 : totalClubs >= 5 ? 2 : 1;
    const primaryEnd = Math.min(primarySlots, maxTopEnd);

    if (primaryEnd >= 1) {
      const primaryName = primaryCup
        ? `${primaryCup.name} (Fase Principal)`
        : "Copa Continental (G4)";
      zones.push({
        id: `zone-${division.id}-primary-cup`,
        kind: "primary_cup",
        label: primaryName,
        shortLabel: primaryCup
          ? buildCompetitionAcronym(primaryCup.name, "COPA")
          : `G${primaryEnd}`,
        description: primaryCup
          ? `Vaga direta para ${primaryCup.name}${primaryEnd === 1 ? " e título da divisão" : " (1º colocado conquista também o título da divisão)"}.`
          : "Classificação direta para a principal competição eliminatória da federação.",
        fromPosition: 1,
        toPosition: primaryEnd,
        tone: "primary",
      });
    }

    const remainingBeforeBottom = maxTopEnd - primaryEnd;
    if (remainingBeforeBottom >= 1 && totalClubs >= 4) {
      const secondarySlots =
        totalClubs >= 10 ? Math.min(2, remainingBeforeBottom) : 1;
      // Mantém ao menos 1 posição neutra no meio quando houver espaço (>= 5 clubes)
      const shouldKeepNeutralGap = totalClubs >= 5;
      const effectiveSecondarySlots = shouldKeepNeutralGap
        ? Math.min(secondarySlots, Math.max(0, remainingBeforeBottom - 1))
        : secondarySlots;

      if (effectiveSecondarySlots >= 1) {
        const secFrom = primaryEnd + 1;
        const secTo = primaryEnd + effectiveSecondarySlots;
        const secondaryLabel = secondaryCup
          ? secondaryCup.name
          : primaryCup
            ? `Pré-Eliminatória • ${primaryCup.name}`
            : "Copa Secundária / Pré-Copa";

        zones.push({
          id: `zone-${division.id}-secondary-cup`,
          kind: "secondary_cup",
          label: secondaryLabel,
          shortLabel: secondaryCup
            ? buildCompetitionAcronym(secondaryCup.name, "SEC")
            : "PRÉ",
          description: secondaryCup
            ? `Classificação garantida para ${secondaryCup.name} na próxima etapa.`
            : "Vaga na fase preliminar / repescagem para a competição de copa.",
          fromPosition: secFrom,
          toPosition: secTo,
          tone: "secondary",
        });
      }
    }
  } else {
    // Divisão de Acesso (2ª, 3ª...)
    const promoSlots =
      totalClubs >= 12 ? 3 : totalClubs >= 6 ? 2 : 1;
    const promoEnd = Math.min(promoSlots, maxTopEnd);

    if (promoEnd >= 1) {
      const targetName = higherDivision
        ? higherDivision.name
        : `${division.divisionLevel - 1}ª Divisão`;
      zones.push({
        id: `zone-${division.id}-promotion`,
        kind: "promotion",
        label: `Acesso Direto • ${targetName}`,
        shortLabel: "ACESSO",
        description: `Promoção automática para ${targetName} na próxima temporada.`,
        fromPosition: 1,
        toPosition: promoEnd,
        tone: "primary",
      });
    }

    const remainingBeforeBottom = maxTopEnd - promoEnd;
    if (remainingBeforeBottom >= 1 && totalClubs >= 4) {
      const playoffSlots =
        totalClubs >= 10 ? Math.min(2, remainingBeforeBottom) : 1;
      const shouldKeepNeutralGap = totalClubs >= 5;
      const effectivePlayoffSlots = shouldKeepNeutralGap
        ? Math.min(playoffSlots, Math.max(0, remainingBeforeBottom - 1))
        : playoffSlots;

      if (effectivePlayoffSlots >= 1) {
        const poFrom = promoEnd + 1;
        const poTo = promoEnd + effectivePlayoffSlots;
        zones.push({
          id: `zone-${division.id}-promo-playoff`,
          kind: "promotion_playoff",
          label: "Playoff de Acesso",
          shortLabel: "PLAYOFF",
          description:
            "Disputa mata-mata pela vaga remanescente de acesso à divisão superior.",
          fromPosition: poFrom,
          toPosition: poTo,
          tone: "quaternary",
        });
      }
    }
  }

  // 3. Adiciona zonas inferiores (Playoff de Descenso + Rebaixamento Direto)
  if (relegationPlayoffCount > 0) {
    const poFrom = totalClubs - relegationCount - relegationPlayoffCount + 1;
    const poTo = totalClubs - relegationCount;
    zones.push({
      id: `zone-${division.id}-relegation-playoff`,
      kind: "relegation_playoff",
      label: "Playoff de Permanência",
      shortLabel: "REP",
      description:
        "Disputa confronto de repescagem para evitar o rebaixamento de divisão.",
      fromPosition: poFrom,
      toPosition: poTo,
      tone: "orange",
    });
  }

  if (relegationCount > 0) {
    const relFrom = totalClubs - relegationCount + 1;
    const relLabel = lowerDivision
      ? `Rebaixamento • ${lowerDivision.name}`
      : "Zona de Rebaixamento";
    zones.push({
      id: `zone-${division.id}-relegation`,
      kind: "relegation",
      label: relLabel,
      shortLabel: `Z${relegationCount}`,
      description: lowerDivision
        ? `Rebaixamento direto para ${lowerDivision.name} ao término da temporada.`
        : "Zona de descenso da divisão principal ao encerramento do campeonato.",
      fromPosition: relFrom,
      toPosition: totalClubs,
      tone: "tertiary",
    });
  }

  return zones.sort((a, b) => a.fromPosition - b.fromPosition);
}

export function getZoneForPosition(
  zones: readonly CompetitionZone[],
  position: number,
): CompetitionZone | null {
  return (
    zones.find(
      (zone) => position >= zone.fromPosition && position <= zone.toPosition,
    ) ?? null
  );
}

function buildDeterministicForm(
  seed: string,
  wins: number,
  draws: number,
  losses: number,
): FormOutcome[] {
  const total = wins + draws + losses;
  if (total <= 0) return [];

  const targetCount = Math.min(5, total);
  const outcomes: FormOutcome[] = [];
  let remW = wins;
  let remD = draws;
  let remL = losses;

  for (let idx = 0; idx < targetCount; idx += 1) {
    const remainingTotal = remW + remD + remL;
    if (remainingTotal <= 0) break;

    const roll = seededInt(`${seed}:form:${idx}`, 0, remainingTotal - 1);
    if (roll < remW) {
      outcomes.push("W");
      remW -= 1;
    } else if (roll < remW + remD) {
      outcomes.push("D");
      remD -= 1;
    } else {
      outcomes.push("L");
      remL -= 1;
    }
  }

  return outcomes;
}

function buildRecentMatchesFromForm(params: {
  seed: string;
  club: OnboardingClub;
  opponents: readonly OnboardingClub[];
  form: readonly FormOutcome[];
  totalPlayed: number;
  totalGoalsFor: number;
  totalGoalsAgainst: number;
  venueMode: "mixed" | "home" | "away";
}): RecentFormMatch[] {
  const {
    seed,
    club,
    opponents,
    form,
    totalPlayed,
    totalGoalsFor,
    totalGoalsAgainst,
    venueMode,
  } = params;
  if (form.length === 0) return [];

  const rivalPool = opponents.filter((candidate) => candidate.id !== club.id);
  const startRound = Math.max(1, totalPlayed - form.length + 1);
  const startOffset =
    rivalPool.length > 0 ? fnv1a32(`${seed}:opp-start:${venueMode}`) % rivalPool.length : 0;

  return form.map((outcome, index) => {
    const matchSeed = `${seed}:rm:${venueMode}:${index}`;
    const rival =
      rivalPool.length > 0
        ? rivalPool[(startOffset + index) % rivalPool.length]!
        : null;

    let clubScore: number;
    let opponentScore: number;

    if (outcome === "W") {
      opponentScore =
        totalGoalsAgainst === 0 ? 0 : seededInt(`${matchSeed}:oa`, 0, Math.min(2, totalGoalsAgainst));
      clubScore = opponentScore + seededInt(`${matchSeed}:margin`, 1, 2);
    } else if (outcome === "L") {
      clubScore =
        totalGoalsFor === 0 ? 0 : seededInt(`${matchSeed}:ca`, 0, Math.min(2, totalGoalsFor));
      opponentScore = clubScore + seededInt(`${matchSeed}:margin`, 1, 2);
    } else {
      const maxDrawGoals = Math.min(2, totalGoalsFor, totalGoalsAgainst);
      const tied = maxDrawGoals <= 0 ? 0 : seededInt(`${matchSeed}:dr`, 0, maxDrawGoals);
      clubScore = tied;
      opponentScore = tied;
    }

    const isHome =
      venueMode === "home"
        ? true
        : venueMode === "away"
          ? false
          : (fnv1a32(`${matchSeed}:ven`) + index) % 2 === 0;

    const roundNumber = startRound + index;

    return {
      id: `${club.id}-${venueMode}-r${roundNumber}-${index}`,
      outcome,
      roundLabel:
        venueMode === "mixed"
          ? `Rodada ${String(roundNumber).padStart(2, "0")}`
          : `${venueMode === "home" ? "Em Casa" : "Fora"} • J${roundNumber}`,
      clubAbbreviation: club.abbreviation,
      clubName: club.name,
      opponentAbbreviation: rival?.abbreviation ?? "ADV",
      opponentName: rival?.name ?? "Adversário da Divisão",
      clubScore,
      opponentScore,
      isHome,
    };
  });
}

function buildSplitHomeAwayRecords(params: {
  seed: string;
  club: OnboardingClub;
  opponents: readonly OnboardingClub[];
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}): { home: SplitRecordStats; away: SplitRecordStats } {
  const {
    seed,
    club,
    opponents,
    played,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
  } = params;

  if (played <= 0) {
    const empty: SplitRecordStats = {
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      winRate: null,
      form: [],
      recentMatches: [],
    };
    return {
      home: { ...empty, form: [], recentMatches: [] },
      away: { ...empty, form: [], recentMatches: [] },
    };
  }

  const homePlayed = Math.ceil(played / 2);
  const awayPlayed = played - homePlayed;

  // Distribui vitórias, empates e derrotas garantindo homeWins + homeDraws + homeLosses === homePlayed
  const minHomeWins = Math.max(0, wins - awayPlayed);
  const maxHomeWins = Math.min(wins, homePlayed);
  const preferredHomeWins = Math.min(
    maxHomeWins,
    Math.max(minHomeWins, Math.ceil(wins * 0.58)),
  );
  const homeWins = seededInt(
    `${seed}:hw`,
    Math.max(minHomeWins, preferredHomeWins - 1),
    Math.min(maxHomeWins, preferredHomeWins + 1),
  );
  const awayWins = wins - homeWins;

  const remainingHomeSlots = homePlayed - homeWins;
  const remainingAwaySlots = awayPlayed - awayWins;

  const minHomeDraws = Math.max(0, draws - remainingAwaySlots);
  const maxHomeDraws = Math.min(draws, remainingHomeSlots);
  const homeDraws = seededInt(`${seed}:hd`, minHomeDraws, maxHomeDraws);
  const awayDraws = draws - homeDraws;

  const homeLosses = remainingHomeSlots - homeDraws;
  const awayLosses = losses - homeLosses;

  // Garante invariante de futebol: cada vitória >= 1 GP, cada derrota >= 1 GC
  const minHomeGF = homeWins;
  const maxHomeGF = Math.max(minHomeGF, goalsFor - awayWins);
  const targetHomeGF = Math.round(goalsFor * 0.56);
  const homeGoalsFor = Math.min(
    maxHomeGF,
    Math.max(minHomeGF, targetHomeGF + seededInt(`${seed}:hgf`, -1, 1)),
  );
  const awayGoalsFor = goalsFor - homeGoalsFor;

  const minHomeGA = homeLosses;
  const maxHomeGA = Math.max(minHomeGA, goalsAgainst - awayLosses);
  const targetHomeGA = Math.round(goalsAgainst * 0.44);
  const homeGoalsAgainst = Math.min(
    maxHomeGA,
    Math.max(minHomeGA, targetHomeGA + seededInt(`${seed}:hga`, -1, 1)),
  );
  const awayGoalsAgainst = goalsAgainst - homeGoalsAgainst;

  const homePoints = homeWins * 3 + homeDraws;
  const awayPoints = awayWins * 3 + awayDraws;
  const homeForm = buildDeterministicForm(
    `${seed}:home`,
    homeWins,
    homeDraws,
    homeLosses,
  );
  const awayForm = buildDeterministicForm(
    `${seed}:away`,
    awayWins,
    awayDraws,
    awayLosses,
  );

  return {
    home: {
      played: homePlayed,
      wins: homeWins,
      draws: homeDraws,
      losses: homeLosses,
      goalsFor: homeGoalsFor,
      goalsAgainst: homeGoalsAgainst,
      goalDifference: homeGoalsFor - homeGoalsAgainst,
      points: homePoints,
      winRate:
        homePlayed > 0 ? Math.round((homePoints / (homePlayed * 3)) * 100) : null,
      form: homeForm,
      recentMatches: buildRecentMatchesFromForm({
        seed,
        club,
        opponents,
        form: homeForm,
        totalPlayed: homePlayed,
        totalGoalsFor: homeGoalsFor,
        totalGoalsAgainst: homeGoalsAgainst,
        venueMode: "home",
      }),
    },
    away: {
      played: awayPlayed,
      wins: awayWins,
      draws: awayDraws,
      losses: awayLosses,
      goalsFor: awayGoalsFor,
      goalsAgainst: awayGoalsAgainst,
      goalDifference: awayGoalsFor - awayGoalsAgainst,
      points: awayPoints,
      winRate:
        awayPlayed > 0 ? Math.round((awayPoints / (awayPlayed * 3)) * 100) : null,
      form: awayForm,
      recentMatches: buildRecentMatchesFromForm({
        seed,
        club,
        opponents,
        form: awayForm,
        totalPlayed: awayPlayed,
        totalGoalsFor: awayGoalsFor,
        totalGoalsAgainst: awayGoalsAgainst,
        venueMode: "away",
      }),
    },
  };
}

/**
 * Constrói a tabela enriquecida de uma divisão com gols, saldo, aproveitamento,
 * forma recente, desdobramento mandante/visitante, cartões e zonas de classificação.
 */
export function buildEnrichedDivisionTable(params: {
  federationId: string;
  clubs: readonly OnboardingClub[];
  division: OnboardingDivision;
  allDivisions: readonly OnboardingDivision[];
  competitions: readonly FederationCompetitionPreview[];
}): {
  rows: EnrichedClubStandingRow[];
  zones: CompetitionZone[];
} {
  const { federationId, clubs, division, allDivisions, competitions } = params;

  const divisionClubs = clubs.filter((club) => club.divisionId === division.id);

  const sortedClubs = [...divisionClubs].sort((a, b) => {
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

  const zones = buildCompetitionZones({
    totalClubs: sortedClubs.length,
    division,
    allDivisions,
    competitions,
  });

  const rows: EnrichedClubStandingRow[] = sortedClubs.map((club, index) => {
    const position = index + 1;
    const standing = club.standing;
    const played = standing?.played ?? 0;
    const wins = standing?.wins ?? 0;
    const draws = standing?.draws ?? 0;
    const losses = standing?.losses ?? 0;
    const points = standing?.points ?? 0;
    const seed = `${federationId}:${division.id}:${club.id}`;

    let goalsFor = 0;
    let goalsAgainst = 0;

    if (played > 0) {
      const ovrBonus = club.averageOvr ? Math.max(0, Math.round((club.averageOvr - 80) * 0.4)) : 0;
      const rawGF =
        wins * 2 +
        draws +
        seededInt(`${seed}:gf`, 1, Math.max(2, Math.round(played * 0.45))) +
        ovrBonus;
      const rawGA =
        losses * 2 +
        draws +
        seededInt(`${seed}:ga`, 0, Math.max(2, Math.round(played * 0.35)));

      goalsFor = Math.max(wins, rawGF);
      goalsAgainst = Math.max(losses, rawGA);

      // Garante coerência mínima de saldo para campanhas amplamente positivas ou negativas
      if (wins > losses + 2 && goalsFor <= goalsAgainst) {
        goalsFor = goalsAgainst + (wins - losses);
      } else if (losses > wins + 2 && goalsAgainst <= goalsFor) {
        goalsAgainst = goalsFor + (losses - wins);
      }
    }

    const goalDifference = goalsFor - goalsAgainst;
    const winRate =
      played > 0 ? Math.round((points / (played * 3)) * 100) : null;
    const form = buildDeterministicForm(seed, wins, draws, losses);
    const recentMatches = buildRecentMatchesFromForm({
      seed,
      club,
      opponents: sortedClubs,
      form,
      totalPlayed: played,
      totalGoalsFor: goalsFor,
      totalGoalsAgainst: goalsAgainst,
      venueMode: "mixed",
    });

    const { home, away } = buildSplitHomeAwayRecords({
      seed,
      club,
      opponents: sortedClubs,
      played,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
    });

    const rawDelta = played > 0 ? seededInt(`${seed}:delta`, -2, 2) : 0;
    const previousPosition = Math.min(
      sortedClubs.length,
      Math.max(1, position + rawDelta),
    );
    const positionDelta = previousPosition - position;

    const yellowCards =
      played > 0 ? Math.max(played, seededInt(`${seed}:yc`, played, played * 2 + 4)) : 0;
    const redCards =
      played > 0 ? seededInt(`${seed}:rc`, 0, Math.min(3, Math.max(1, Math.floor(played / 3)))) : 0;

    return {
      club,
      position,
      previousPosition,
      positionDelta,
      played,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      goalDifference,
      points,
      winRate,
      form,
      recentMatches,
      home,
      away,
      yellowCards,
      redCards,
      zone: getZoneForPosition(zones, position),
    };
  });

  return { rows, zones };
}

export interface ScopedStandingViewRow {
  row: EnrichedClubStandingRow;
  displayPosition: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winRate: number | null;
  form: FormOutcome[];
  recentMatches: RecentFormMatch[];
  zone: CompetitionZone | null;
}

export function buildScopedStandingView(
  rows: readonly EnrichedClubStandingRow[],
  zones: readonly CompetitionZone[],
  scope: TableScopeFilter,
): ScopedStandingViewRow[] {
  if (scope === "overall") {
    return rows.map((row) => ({
      row,
      displayPosition: row.position,
      played: row.played,
      wins: row.wins,
      draws: row.draws,
      losses: row.losses,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      goalDifference: row.goalDifference,
      points: row.points,
      winRate: row.winRate,
      form: row.form,
      recentMatches: row.recentMatches,
      zone: row.zone,
    }));
  }

  const mapped = rows.map((row) => {
    const split = scope === "home" ? row.home : row.away;
    return {
      row,
      played: split.played,
      wins: split.wins,
      draws: split.draws,
      losses: split.losses,
      goalsFor: split.goalsFor,
      goalsAgainst: split.goalsAgainst,
      goalDifference: split.goalDifference,
      points: split.points,
      winRate: split.winRate,
      form: split.form,
      recentMatches: split.recentMatches,
    };
  });

  mapped.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.goalDifference !== a.goalDifference) {
      return b.goalDifference - a.goalDifference;
    }
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.row.club.name.localeCompare(b.row.club.name, "pt-BR");
  });

  return mapped.map((entry, idx) => ({
    ...entry,
    displayPosition: idx + 1,
    zone: getZoneForPosition(zones, idx + 1),
  }));
}

export function buildDivisionSummaryMetrics(
  rows: readonly EnrichedClubStandingRow[],
): DivisionSummaryMetrics {
  const totalClubs = rows.length;
  const maxPlayed = rows.reduce((acc, row) => Math.max(acc, row.played), 0);
  const hasSeasonStarted = maxPlayed > 0;
  const totalRounds = totalClubs >= 2 ? (totalClubs - 1) * 2 : 0;
  const seasonProgressPercent =
    totalRounds > 0
      ? Math.min(100, Math.round((maxPlayed / totalRounds) * 100))
      : 0;

  const totalGoals = rows.reduce((acc, row) => acc + row.goalsFor, 0);
  const totalClubAppearances = rows.reduce((acc, row) => acc + row.played, 0);
  const totalMatches = totalClubAppearances / 2;
  const goalsPerMatch =
    totalMatches > 0 ? Number((totalGoals / totalMatches).toFixed(2)) : 0;

  if (!hasSeasonStarted || rows.length === 0) {
    return {
      hasSeasonStarted: false,
      currentRound: 0,
      totalRounds,
      seasonProgressPercent: 0,
      totalGoals: 0,
      goalsPerMatch: 0,
      bestAttack: null,
      bestDefense: null,
      bestHome: null,
      bestAway: null,
    };
  }

  const bestAttack = [...rows].sort(
    (a, b) => b.goalsFor - a.goalsFor || a.position - b.position,
  )[0] ?? null;

  const bestDefense = [...rows].sort(
    (a, b) => a.goalsAgainst - b.goalsAgainst || a.position - b.position,
  )[0] ?? null;

  const bestHome = [...rows].sort(
    (a, b) =>
      b.home.points - a.home.points ||
      b.home.goalDifference - a.home.goalDifference ||
      a.position - b.position,
  )[0] ?? null;

  const bestAway = [...rows].sort(
    (a, b) =>
      b.away.points - a.away.points ||
      b.away.goalDifference - a.away.goalDifference ||
      a.position - b.position,
  )[0] ?? null;

  return {
    hasSeasonStarted: true,
    currentRound: maxPlayed,
    totalRounds,
    seasonProgressPercent,
    totalGoals,
    goalsPerMatch,
    bestAttack,
    bestDefense,
    bestHome,
    bestAway,
  };
}

// Catálogo complementar PES 6 por clube para garantir goleiro, criador, artilheiro e defensor em todos os clubes
const SUPPLEMENTAL_CLUB_PLAYERS: Record<
  string,
  ReadonlyArray<{ name: string; position: string; overall: number }>
> = {
  pal: [
    { name: "Marcos", position: "GK", overall: 84 },
    { name: "Edmundo", position: "CF", overall: 85 },
    { name: "Juninho Paulista", position: "AMF", overall: 83 },
    { name: "Gamarra", position: "CB", overall: 84 },
  ],
  rma: [
    { name: "Casillas", position: "GK", overall: 92 },
    { name: "Ronaldo", position: "CF", overall: 95 },
    { name: "Zidane", position: "AMF", overall: 95 },
    { name: "Sergio Ramos", position: "RB", overall: 86 },
  ],
  bar: [
    { name: "Valdés", position: "GK", overall: 86 },
    { name: "Eto'o", position: "CF", overall: 93 },
    { name: "Ronaldinho", position: "SS", overall: 98 },
    { name: "Puyol", position: "CB", overall: 91 },
  ],
  atm: [
    { name: "Leo Franco", position: "GK", overall: 84 },
    { name: "Fernando Torres", position: "CF", overall: 89 },
    { name: "Maxi Rodríguez", position: "RMF", overall: 85 },
    { name: "Perea", position: "CB", overall: 83 },
  ],
  mci: [
    { name: "David James", position: "GK", overall: 83 },
    { name: "Andy Cole", position: "CF", overall: 85 },
    { name: "Reyna", position: "CMF", overall: 82 },
    { name: "Dunne", position: "CB", overall: 83 },
  ],
  mun: [
    { name: "Van der Sar", position: "GK", overall: 90 },
    { name: "Rooney", position: "CF", overall: 91 },
    { name: "Cristiano Ronaldo", position: "RWF", overall: 90 },
    { name: "Ferdinand", position: "CB", overall: 89 },
  ],
  liv: [
    { name: "Reina", position: "GK", overall: 86 },
    { name: "Crouch", position: "CF", overall: 84 },
    { name: "Gerrard", position: "CMF", overall: 92 },
    { name: "Carragher", position: "CB", overall: 86 },
  ],
  che: [
    { name: "Cech", position: "GK", overall: 92 },
    { name: "Drogba", position: "CF", overall: 91 },
    { name: "Lampard", position: "CMF", overall: 92 },
    { name: "Terry", position: "CB", overall: 92 },
  ],
  ars: [
    { name: "Lehmann", position: "GK", overall: 87 },
    { name: "Henry", position: "CF", overall: 97 },
    { name: "Fàbregas", position: "CMF", overall: 87 },
    { name: "Kolo Touré", position: "CB", overall: 86 },
  ],
  tot: [
    { name: "Robinson", position: "GK", overall: 84 },
    { name: "Berbatov", position: "CF", overall: 87 },
    { name: "Lennon", position: "RMF", overall: 84 },
    { name: "Ledley King", position: "CB", overall: 86 },
  ],
  bay: [
    { name: "Oliver Kahn", position: "GK", overall: 91 },
    { name: "Makaay", position: "CF", overall: 88 },
    { name: "Ballack", position: "AMF", overall: 90 },
    { name: "Lúcio", position: "CB", overall: 89 },
  ],
  bvb: [
    { name: "Weidenfeller", position: "GK", overall: 84 },
    { name: "Koller", position: "CF", overall: 85 },
    { name: "Rosický", position: "AMF", overall: 87 },
    { name: "Metzelder", position: "CB", overall: 84 },
  ],
  juv: [
    { name: "Buffon", position: "GK", overall: 96 },
    { name: "Trezeguet", position: "CF", overall: 91 },
    { name: "Del Piero", position: "SS", overall: 91 },
    { name: "Cannavaro", position: "CB", overall: 93 },
  ],
  int: [
    { name: "Júlio César", position: "GK", overall: 88 },
    { name: "Adriano", position: "CF", overall: 96 },
    { name: "Figo", position: "RWF", overall: 89 },
    { name: "Samuel", position: "CB", overall: 89 },
  ],
  mil: [
    { name: "Dida", position: "GK", overall: 89 },
    { name: "Shevchenko", position: "CF", overall: 94 },
    { name: "Kaká", position: "AMF", overall: 93 },
    { name: "Nesta", position: "CB", overall: 94 },
  ],
  psg: [
    { name: "Landreau", position: "GK", overall: 85 },
    { name: "Pauleta", position: "CF", overall: 87 },
    { name: "Rothen", position: "LMF", overall: 84 },
    { name: "Yepes", position: "CB", overall: 84 },
  ],
};

function getClubCoreRoster(club: OnboardingClub): ReadonlyArray<{
  id: string;
  name: string;
  position: string;
  overall: number;
}> {
  const mapped = SUPPLEMENTAL_CLUB_PLAYERS[club.id];
  if (mapped) {
    return mapped.map((player, idx) => ({
      id: `${club.id}-core-${idx + 1}`,
      ...player,
    }));
  }

  const baseOvr = Math.round(club.averageOvr ?? 82);
  const existing = club.highlightPlayers;
  const hasGk = existing.some((p) => p.position === "GK");
  const list = existing.map((p) => ({
    id: p.id,
    name: p.name,
    position: p.position,
    overall: p.overall,
  }));

  if (!hasGk) {
    list.unshift({
      id: `${club.id}-gk`,
      name: `Goleiro ${club.abbreviation}`,
      position: "GK",
      overall: Math.min(92, baseOvr + 1),
    });
  }

  return list;
}

export interface DivisionIndividualRankings {
  hasSeasonStarted: boolean;
  topScorers: PlayerRankingEntry[];
  topAssists: PlayerRankingEntry[];
  topGoalkeepers: PlayerRankingEntry[];
  topRatings: PlayerRankingEntry[];
  disciplinePlayers: PlayerRankingEntry[];
  clubFairPlay: ClubFairPlayEntry[];
}

/**
 * Gera os rankings individuais (Artilharia, Assistências, Luva de Ouro, MVP e Disciplina)
 * e o Ranking Fair Play de clubes de forma determinística e consistente com a tabela.
 */
export function buildDivisionIndividualRankings(params: {
  federationId: string;
  rows: readonly EnrichedClubStandingRow[];
  isLiveDraftPending?: boolean;
}): DivisionIndividualRankings {
  const { federationId, rows, isLiveDraftPending = false } = params;
  const hasSeasonStarted =
    !isLiveDraftPending && rows.some((row) => row.played > 0);

  if (!hasSeasonStarted) {
    return {
      hasSeasonStarted: false,
      topScorers: [],
      topAssists: [],
      topGoalkeepers: [],
      topRatings: [],
      disciplinePlayers: [],
      clubFairPlay: [],
    };
  }

  const allPlayers: PlayerRankingEntry[] = [];

  for (const row of rows) {
    if (row.played <= 0) continue;

    const roster = getClubCoreRoster(row.club);
    const seedBase = `${federationId}:${row.club.divisionId}:${row.club.id}`;

    // Orçamento de gols e assistências coerente com os gols pró do clube
    let remainingGoals = row.goalsFor;
    let remainingAssists = Math.max(0, Math.round(row.goalsFor * 0.78));

    // Ordena ofensivos primeiro para alocar gols prioritariamente a atacantes e meias
    const gkPlayers = roster.filter((p) => p.position === "GK");
    const outfieldPlayers = roster.filter((p) => p.position !== "GK");

    const striker =
      outfieldPlayers.find((p) => ["CF", "SS", "LWF", "RWF"].includes(p.position)) ??
      outfieldPlayers[0];
    const playmaker =
      outfieldPlayers.find(
        (p) => p.id !== striker?.id && ["AMF", "CMF", "SS", "RMF", "LMF", "RWF", "LWF"].includes(p.position),
      ) ?? outfieldPlayers[1];
    const defender = outfieldPlayers.find(
      (p) => p.id !== striker?.id && p.id !== playmaker?.id,
    );

    const orderedOutfield = [striker, playmaker, defender].filter(
      (item): item is NonNullable<typeof item> => Boolean(item),
    );

    orderedOutfield.forEach((player, idx) => {
      const pSeed = `${seedBase}:${player.id}`;
      const matchesPlayed = Math.max(
        1,
        row.played - seededInt(`${pSeed}:mp`, 0, Math.min(2, row.played - 1)),
      );

      let goals = 0;
      let assists = 0;

      if (idx === 0) {
        // Principal goleador do time (35%–52% dos gols do clube)
        const share = seededInt(`${pSeed}:gs`, 36, 52) / 100;
        goals = Math.min(remainingGoals, Math.max(1, Math.round(row.goalsFor * share)));
        remainingGoals -= goals;

        assists = Math.min(
          remainingAssists,
          seededInt(`${pSeed}:as`, 1, Math.max(2, Math.round(row.goalsFor * 0.18))),
        );
        remainingAssists -= assists;
      } else if (idx === 1) {
        // Principal garçom / meia criador
        const goalShare = seededInt(`${pSeed}:gs`, 18, 30) / 100;
        goals = Math.min(remainingGoals, Math.round(row.goalsFor * goalShare));
        remainingGoals -= goals;

        const assistShare = seededInt(`${pSeed}:as`, 34, 52) / 100;
        assists = Math.min(
          remainingAssists,
          Math.max(1, Math.round(row.goalsFor * assistShare)),
        );
        remainingAssists -= assists;
      } else {
        // Defensor / volante com bolas paradas e mais cartões
        goals = Math.min(remainingGoals, seededInt(`${pSeed}:gs`, 0, Math.min(3, remainingGoals)));
        remainingGoals -= goals;

        assists = Math.min(remainingAssists, seededInt(`${pSeed}:as`, 0, Math.min(3, remainingAssists)));
        remainingAssists -= assists;
      }

      const penalties =
        goals >= 2 && idx === 0
          ? seededInt(`${pSeed}:pen`, 0, Math.min(3, Math.floor(goals / 2)))
          : 0;
      const freeKicks =
        goals >= 2 && idx <= 1
          ? seededInt(`${pSeed}:fk`, 0, Math.min(2, Math.max(0, goals - penalties)))
          : 0;

      const yellowCards =
        idx === 2
          ? seededInt(`${pSeed}:yc`, 2, 5)
          : seededInt(`${pSeed}:yc`, 0, 3);
      const redCards =
        idx === 2
          ? seededInt(`${pSeed}:rc`, 0, Math.min(1, row.redCards))
          : seededInt(`${pSeed}:rc`, 0, 1) === 1 && row.redCards > 1
            ? 1
            : 0;
      const foulsCommitted = Math.max(
        yellowCards * 2,
        seededInt(`${pSeed}:fl`, matchesPlayed, matchesPlayed * 2 + 4),
      );
      const disciplinePoints = yellowCards + redCards * 3;

      const goalContributions = goals + assists;
      const contributionBoost = Math.min(1.4, (goalContributions / matchesPlayed) * 0.85);
      const positionBonus = Math.max(0, (rows.length - row.position + 1) / Math.max(rows.length, 1)) * 0.45;
      const ovrFactor = Math.max(0, (player.overall - 80) * 0.035);
      const rawRating =
        6.15 +
        contributionBoost +
        positionBonus +
        ovrFactor +
        seededInt(`${pSeed}:rt`, -15, 25) / 100;
      const averageRating = Number(Math.min(9.0, Math.max(5.5, rawRating)).toFixed(2));
      const motmAwards = Math.min(
        matchesPlayed,
        Math.max(
          0,
          Math.floor((averageRating - 6.6) * 3.5) + seededInt(`${pSeed}:motm`, 0, 1),
        ),
      );
      const keyPassesPerMatch = Number(
        (
          (idx === 1 ? 2.1 : idx === 0 ? 1.3 : 0.7) +
          assists / Math.max(1, matchesPlayed) +
          seededInt(`${pSeed}:kp`, 0, 9) / 10
        ).toFixed(1),
      );

      allPlayers.push({
        id: `${row.club.divisionId}-${player.id}`,
        name: player.name,
        position: player.position,
        overall: player.overall,
        clubId: row.club.id,
        clubName: row.club.name,
        clubAbbreviation: row.club.abbreviation,
        clubLogoUrl: row.club.logoUrl,
        divisionId: row.club.divisionId,
        matchesPlayed,
        goals,
        penalties,
        freeKicks,
        assists,
        goalContributions,
        goalsPerMatch: Number((goals / matchesPlayed).toFixed(2)),
        assistsPerMatch: Number((assists / matchesPlayed).toFixed(2)),
        keyPassesPerMatch,
        cleanSheets: 0,
        goalsConceded: 0,
        goalsConcededPerMatch: 0,
        saves: 0,
        penaltiesSaved: 0,
        averageRating,
        motmAwards,
        yellowCards,
        redCards,
        foulsCommitted,
        disciplinePoints,
        isSuspendedNextMatch: redCards > 0 && seededInt(`${pSeed}:susp`, 0, 2) === 0,
        isAtCardRisk: yellowCards === 2 || yellowCards === 5,
      });
    });

    // Goleiro titular do clube
    const gk = gkPlayers[0];
    if (gk) {
      const gSeed = `${seedBase}:${gk.id}`;
      const matchesPlayed = row.played;
      const goalsConceded = row.goalsAgainst;
      const maxCleanSheets = Math.max(
        0,
        matchesPlayed - Math.min(matchesPlayed, row.losses),
      );
      const estimatedCleanSheets = Math.max(
        0,
        matchesPlayed - Math.ceil(goalsConceded * 0.72),
      );
      const cleanSheets = Math.min(
        maxCleanSheets,
        Math.max(
          row.goalsAgainst === 0 ? matchesPlayed : 0,
          estimatedCleanSheets + seededInt(`${gSeed}:cs`, 0, 1),
        ),
      );
      const goalsConcededPerMatch = Number(
        (goalsConceded / Math.max(1, matchesPlayed)).toFixed(2),
      );
      const saves =
        matchesPlayed * 3 +
        cleanSheets * 2 +
        seededInt(`${gSeed}:sv`, 2, 12);
      const penaltiesSaved = seededInt(`${gSeed}:ps`, 0, 2);
      const gkRating = Number(
        Math.min(
          8.8,
          Math.max(
            5.8,
            6.35 +
              (cleanSheets / Math.max(1, matchesPlayed)) * 1.35 -
              goalsConcededPerMatch * 0.25 +
              Math.max(0, (gk.overall - 82) * 0.03),
          ),
        ).toFixed(2),
      );
      const yellowCards = seededInt(`${gSeed}:yc`, 0, 1);

      allPlayers.push({
        id: `${row.club.divisionId}-${gk.id}`,
        name: gk.name,
        position: "GK",
        overall: gk.overall,
        clubId: row.club.id,
        clubName: row.club.name,
        clubAbbreviation: row.club.abbreviation,
        clubLogoUrl: row.club.logoUrl,
        divisionId: row.club.divisionId,
        matchesPlayed,
        goals: 0,
        penalties: 0,
        freeKicks: 0,
        assists: 0,
        goalContributions: 0,
        goalsPerMatch: 0,
        assistsPerMatch: 0,
        keyPassesPerMatch: 0.2,
        cleanSheets,
        goalsConceded,
        goalsConcededPerMatch,
        saves,
        penaltiesSaved,
        averageRating: gkRating,
        motmAwards: Math.min(cleanSheets, seededInt(`${gSeed}:motm`, 0, 2)),
        yellowCards,
        redCards: 0,
        foulsCommitted: yellowCards + seededInt(`${gSeed}:fl`, 0, 2),
        disciplinePoints: yellowCards,
        isSuspendedNextMatch: false,
        isAtCardRisk: false,
      });
    }
  }

  const outfield = allPlayers.filter((p) => p.position !== "GK");
  const goalkeepers = allPlayers.filter((p) => p.position === "GK");

  const topScorers = [...outfield].sort(
    (a, b) =>
      b.goals - a.goals ||
      b.goalsPerMatch - a.goalsPerMatch ||
      b.assists - a.assists ||
      b.overall - a.overall ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  const topAssists = [...outfield].sort(
    (a, b) =>
      b.assists - a.assists ||
      b.goalContributions - a.goalContributions ||
      b.keyPassesPerMatch - a.keyPassesPerMatch ||
      b.overall - a.overall ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  const topGoalkeepers = [...goalkeepers].sort(
    (a, b) =>
      b.cleanSheets - a.cleanSheets ||
      a.goalsConcededPerMatch - b.goalsConcededPerMatch ||
      b.saves - a.saves ||
      b.overall - a.overall ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  const topRatings = [...allPlayers].sort(
    (a, b) =>
      b.averageRating - a.averageRating ||
      b.motmAwards - a.motmAwards ||
      b.goalContributions - a.goalContributions ||
      b.overall - a.overall ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  const disciplinePlayers = [...allPlayers]
    .filter((p) => p.disciplinePoints > 0)
    .sort(
      (a, b) =>
        b.disciplinePoints - a.disciplinePoints ||
        b.redCards - a.redCards ||
        b.yellowCards - a.yellowCards ||
        b.foulsCommitted - a.foulsCommitted ||
        a.name.localeCompare(b.name, "pt-BR"),
    );

  const clubFairPlay: ClubFairPlayEntry[] = rows
    .map((row) => {
      const disciplinePoints = row.yellowCards + row.redCards * 3;
      const cardsPerMatch =
        row.played > 0
          ? Number(((row.yellowCards + row.redCards) / row.played).toFixed(2))
          : 0;
      const fairPlayScore = Number(
        Math.max(5.0, 10 - disciplinePoints / Math.max(4, row.played * 0.7)).toFixed(1),
      );

      return {
        clubId: row.club.id,
        clubName: row.club.name,
        clubAbbreviation: row.club.abbreviation,
        clubLogoUrl: row.club.logoUrl,
        managerName: row.club.managerName,
        positionInLeague: row.position,
        played: row.played,
        yellowCards: row.yellowCards,
        redCards: row.redCards,
        disciplinePoints,
        cardsPerMatch,
        fairPlayScore,
      };
    })
    .sort(
      (a, b) =>
        a.disciplinePoints - b.disciplinePoints ||
        a.redCards - b.redCards ||
        a.yellowCards - b.yellowCards ||
        a.positionInLeague - b.positionInLeague,
    );

  return {
    hasSeasonStarted: true,
    topScorers,
    topAssists,
    topGoalkeepers,
    topRatings,
    disciplinePlayers,
    clubFairPlay,
  };
}
