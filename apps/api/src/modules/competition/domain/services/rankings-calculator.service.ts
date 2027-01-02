import {
  calculateFairPlayPoints,
  calculateHighestAvgRatingMinMatches,
  isPlayedMatchOutcome,
  resolveAvailableStandingRankings,
  type CardCountScope,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchOutcomeKind,
  type ContractStandingRankingSlug,
  type MvpRankingMode,
  type PlayerRatingsMode,
  type ResultDetailLevel,
} from '@repo/contracts';

export interface RankingClubInfo {
  readonly clubId: string;
  readonly clubName: string;
  readonly clubAbbreviation: string;
  readonly clubLogoUrl: string;
  readonly managerName: string | null;
  readonly positionInCompetition: number | null;
  readonly playedMatches: number;
}

export interface RankingPlayerInfo {
  readonly playerId: string;
  readonly playerName: string;
  readonly position: string;
  readonly overall: number;
  readonly clubId: string;
  readonly optSlotIndex: number | null;
}

export interface RankingMatchRecord {
  readonly id: string;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly motmPlayerId: string | null;
}

export interface RankingMatchEventRecord {
  readonly id: string;
  readonly matchId: string;
  readonly clubId: string;
  readonly playerId: string | null;
  readonly relatedPlayerId: string | null;
  readonly type: ContractMatchEventType;
  readonly goalStyle: ContractMatchGoalStyle | null;
}

export interface RankingAppearanceRecord {
  readonly matchId: string;
  readonly clubId: string;
  readonly playerId: string;
  readonly isStarter: boolean;
  readonly participated: boolean;
  readonly isGoalkeeperAppearance: boolean;
  readonly rating: number | null;
  readonly isMotm: boolean;
}

export interface RankingActiveSuspensionRecord {
  readonly playerId: string;
  readonly competitionId: string | null;
  readonly cardScopeApplied: CardCountScope;
}

export interface ComputeCompetitionRankingsInput {
  readonly competitionId: string;
  readonly resultDetailLevel: ResultDetailLevel;
  readonly playerRatingsMode: PlayerRatingsMode;
  readonly yellowCardSuspensionEnabled: boolean;
  readonly yellowCardsThreshold: number;
  readonly cardCountScope: CardCountScope;
  readonly clubs: readonly RankingClubInfo[];
  readonly players: readonly RankingPlayerInfo[];
  /** Slot 0 do Plano A (`plan_a.starterPlayerIds[0]`) por clube — fallback da Luva de Ouro sem Notas/Participação. */
  readonly primaryGoalkeeperIdByClubId: ReadonlyMap<string, string>;
  /** Partidas confirmadas da competição. */
  readonly confirmedMatches: readonly RankingMatchRecord[];
  readonly events: readonly RankingMatchEventRecord[];
  readonly appearances: readonly RankingAppearanceRecord[];
  readonly activeSuspensions: readonly RankingActiveSuspensionRecord[];
}

export interface PlayerRankingItemDto {
  readonly rank: number;
  readonly isTied: boolean;
  readonly playerId: string;
  readonly playerName: string;
  readonly position: string;
  readonly overall: number;
  readonly clubId: string;
  readonly clubName: string;
  readonly clubAbbreviation: string;
  readonly clubLogoUrl: string;
  readonly matchesPlayed: number;
  readonly matchesSource: 'appearances' | 'club_matches';
  readonly goals: number;
  readonly penalties: number;
  readonly freeKicks: number;
  readonly assists: number;
  readonly goalContributions: number;
  readonly goalsPerMatch: number;
  readonly assistsPerMatch: number;
  readonly cleanSheets: number;
  readonly goalsConceded: number;
  readonly goalsConcededPerMatch: number;
  readonly cleanSheetRate: number;
  readonly motmAwards: number;
  readonly averageRating: number | null;
  readonly ratedMatches: number;
  readonly isQualifiedForRatingPrize: boolean;
  readonly yellowCards: number;
  readonly secondYellowCards: number;
  readonly redCards: number;
  readonly disciplinePoints: number;
  readonly isSuspendedNextMatch: boolean;
  readonly isAtCardRisk: boolean;
}

export interface ClubFairPlayItemDto {
  readonly rank: number;
  readonly isTied: boolean;
  readonly clubId: string;
  readonly clubName: string;
  readonly clubAbbreviation: string;
  readonly clubLogoUrl: string;
  readonly managerName: string | null;
  readonly positionInCompetition: number | null;
  readonly played: number;
  readonly yellowCards: number;
  readonly secondYellowCards: number;
  readonly redCards: number;
  readonly disciplinePoints: number;
  readonly cardsPerMatch: number;
  readonly isHighRisk: boolean;
}

export interface CompetitionTopLeadersDto {
  readonly topScorer: PlayerRankingItemDto | null;
  readonly topAssister: PlayerRankingItemDto | null;
  readonly bestGoalkeeper: PlayerRankingItemDto | null;
  readonly topMotm: PlayerRankingItemDto | null;
  readonly highestAvgRating: PlayerRankingItemDto | null;
  readonly fairPlayLeader: ClubFairPlayItemDto | null;
}

export interface ComputedCompetitionRankings {
  readonly availableSlugs: readonly ContractStandingRankingSlug[];
  readonly mvpModes: readonly MvpRankingMode[];
  readonly maxClubMatches: number;
  readonly minMatchesRequiredForRating: number;
  readonly topScorers: readonly PlayerRankingItemDto[];
  readonly topAssists: readonly PlayerRankingItemDto[];
  readonly topGoalkeepers: readonly PlayerRankingItemDto[];
  readonly topMotms: readonly PlayerRankingItemDto[];
  readonly topRatings: readonly PlayerRankingItemDto[];
  readonly disciplinePlayers: readonly PlayerRankingItemDto[];
  readonly fairPlayClubs: readonly ClubFairPlayItemDto[];
  readonly topLeaders: CompetitionTopLeadersDto;
}

interface MutablePlayerStats {
  info: RankingPlayerInfo;
  club: RankingClubInfo;
  appearanceMatches: number;
  goals: number;
  penalties: number;
  freeKicks: number;
  assists: number;
  gkMatches: number;
  cleanSheets: number;
  goalsConceded: number;
  motmMatchIds: Set<string>;
  ratingSum: number;
  ratedMatches: number;
  gkFromAppearance: boolean;
  yellowCards: number;
  secondYellowCards: number;
  redCards: number;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function assignRanksWithTies<T>(
  items: readonly T[],
  isSameRank: (a: T, b: T) => boolean,
): Array<T & { rank: number; isTied: boolean }> {
  const ranked: Array<{ item: T; rank: number; isTied: boolean }> = [];
  for (let i = 0; i < items.length; i += 1) {
    const current = items[i];
    const prev = i > 0 ? ranked[i - 1] : null;
    if (prev && isSameRank(prev.item, current)) {
      prev.isTied = true;
      ranked.push({ item: current, rank: prev.rank, isTied: true });
    } else {
      ranked.push({ item: current, rank: i + 1, isTied: false });
    }
  }
  return ranked.map(({ item, rank, isTied }) => ({ ...item, rank, isTied }));
}

/**
 * Regra: FIN-PRZ-01, MAT-DIS-01, MAT-EVT-01, MAT-WO-01, T04-04, T04-05, A17-06, A17-14
 * Motor puro de apuração de rankings individuais e Fair Play oficial FIFA:
 * - Exclui estritamente partidas decididas por W.O. (`wo_home`, `wo_away`, `wo_double`) e `not_played`;
 * - Artilharia: nunca conta `own_goal`, nunca exclui `GK`, filtra `goals > 0`;
 * - Assistências: sem `keyPassesPerMatch`, nunca exclui `GK`, filtra `assists > 0`;
 * - Luva de Ouro: sem `saves`/`penaltiesSaved`, usa goleiro real (`isGoalkeeperAppearance`)
 *   com fallback no titular do `Plano A` (Slot 0) ou maior OVR `GK`;
 * - `/standings/mvp`: `motm` sem corte mínimo + `rating` com corte fixo `Math.max(1, Math.ceil(maxClubMatches * 0.5))`;
 * - Fair Play FIFA: `yellow = 1`, `second_yellow = 3`, `red = 4` (menor = melhor), sem `foulsCommitted` nem nota `5.0–10.0`.
 */
export function computeCompetitionRankings(
  input: ComputeCompetitionRankingsInput,
): ComputedCompetitionRankings {
  const availability = resolveAvailableStandingRankings(
    input.resultDetailLevel,
    input.playerRatingsMode,
  );
  const clubById = new Map(input.clubs.map((c) => [c.clubId, c]));
  const playerById = new Map(input.players.map((p) => [p.playerId, p]));

  // Partidas efetivamente jogadas em campo (T04-04: exclui estritamente W.O. e not_played)
  const playedMatches = input.confirmedMatches.filter(
    (m) =>
      isPlayedMatchOutcome(m.outcomeKind) &&
      m.homeScore !== null &&
      m.awayScore !== null,
  );
  const playedMatchById = new Map(playedMatches.map((m) => [m.id, m]));

  // Jogos efetivamente jogados por clube (usado para maxClubMatches e fallback de matchesPlayed)
  const playedMatchesCountByClubId = new Map<string, number>();
  for (const match of playedMatches) {
    playedMatchesCountByClubId.set(
      match.homeClubId,
      (playedMatchesCountByClubId.get(match.homeClubId) ?? 0) + 1,
    );
    playedMatchesCountByClubId.set(
      match.awayClubId,
      (playedMatchesCountByClubId.get(match.awayClubId) ?? 0) + 1,
    );
  }

  let maxClubMatches = 0;
  for (const count of playedMatchesCountByClubId.values()) {
    if (count > maxClubMatches) {
      maxClubMatches = count;
    }
  }
  const minMatchesRequiredForRating =
    calculateHighestAvgRatingMinMatches(maxClubMatches);

  // Fallback de goleiro por clube: Plano A Slot 0 -> GK de maior OVR -> primeiro jogador do elenco
  const fallbackGoalkeeperByClubId = new Map<string, string>();
  const playersByClubId = new Map<string, RankingPlayerInfo[]>();
  for (const p of input.players) {
    const list = playersByClubId.get(p.clubId) ?? [];
    list.push(p);
    playersByClubId.set(p.clubId, list);
  }
  for (const club of input.clubs) {
    const planASlot0 = input.primaryGoalkeeperIdByClubId.get(club.clubId);
    const slot0Player = planASlot0 ? playerById.get(planASlot0) : undefined;
    if (planASlot0 && slot0Player && slot0Player.clubId === club.clubId) {
      fallbackGoalkeeperByClubId.set(club.clubId, planASlot0);
      continue;
    }
    const roster = playersByClubId.get(club.clubId) ?? [];
    const gks = roster
      .filter((p) => p.position === 'GK')
      .sort((a, b) => {
        if (a.overall !== b.overall) return b.overall - a.overall;
        const slotA = a.optSlotIndex ?? 999;
        const slotB = b.optSlotIndex ?? 999;
        if (slotA !== slotB) return slotA - slotB;
        return a.playerId.localeCompare(b.playerId);
      });
    if (gks[0]) {
      fallbackGoalkeeperByClubId.set(club.clubId, gks[0].playerId);
    }
  }

  const statsByPlayerId = new Map<string, MutablePlayerStats>();
  const ensurePlayerStats = (playerId: string): MutablePlayerStats | null => {
    const existing = statsByPlayerId.get(playerId);
    if (existing) return existing;
    const info = playerById.get(playerId);
    if (!info) return null;
    const club = clubById.get(info.clubId);
    if (!club) return null;
    const created: MutablePlayerStats = {
      info,
      club,
      appearanceMatches: 0,
      goals: 0,
      penalties: 0,
      freeKicks: 0,
      assists: 0,
      gkMatches: 0,
      cleanSheets: 0,
      goalsConceded: 0,
      motmMatchIds: new Set<string>(),
      ratingSum: 0,
      ratedMatches: 0,
      gkFromAppearance: false,
      yellowCards: 0,
      secondYellowCards: 0,
      redCards: 0,
    };
    statsByPlayerId.set(playerId, created);
    return created;
  };

  // 1. Processa participações & notas reais (somente partidas efetivamente jogadas)
  const gkAppearancesByMatchClub = new Map<string, RankingAppearanceRecord[]>();
  for (const app of input.appearances) {
    if (!app.participated || !playedMatchById.has(app.matchId)) continue;
    const stats = ensurePlayerStats(app.playerId);
    if (!stats) continue;

    stats.appearanceMatches += 1;
    if (app.rating !== null && Number.isFinite(app.rating)) {
      stats.ratingSum += app.rating;
      stats.ratedMatches += 1;
    }
    if (app.isMotm) {
      stats.motmMatchIds.add(app.matchId);
    }
    if (app.isGoalkeeperAppearance) {
      const key = `${app.matchId}:${app.clubId}`;
      const list = gkAppearancesByMatchClub.get(key) ?? [];
      list.push(app);
      gkAppearancesByMatchClub.set(key, list);
    }
  }

  // 2. Processa MOTM oficial das partidas e crédito da Luva de Ouro (excluindo W.O./not_played)
  for (const match of playedMatches) {
    if (match.motmPlayerId) {
      const motmStats = ensurePlayerStats(match.motmPlayerId);
      if (motmStats) {
        motmStats.motmMatchIds.add(match.id);
      }
    }

    const sides: Array<{ clubId: string; conceded: number }> = [
      { clubId: match.homeClubId, conceded: match.awayScore ?? 0 },
      { clubId: match.awayClubId, conceded: match.homeScore ?? 0 },
    ];

    for (const side of sides) {
      const key = `${match.id}:${side.clubId}`;
      const realGks = gkAppearancesByMatchClub.get(key) ?? [];
      let creditedGkId: string | null = null;
      if (realGks.length > 0) {
        // Prioriza goleiro titular da partida
        const starterGk = realGks.find((g) => g.isStarter) ?? realGks[0];
        creditedGkId = starterGk.playerId;
      } else {
        creditedGkId = fallbackGoalkeeperByClubId.get(side.clubId) ?? null;
      }

      if (creditedGkId) {
        const gkStats = ensurePlayerStats(creditedGkId);
        if (gkStats) {
          gkStats.gkMatches += 1;
          if (realGks.length > 0) {
            gkStats.gkFromAppearance = true;
          }
          gkStats.goalsConceded += side.conceded;
          if (side.conceded === 0) {
            gkStats.cleanSheets += 1;
          }
        }
      }
    }
  }

  // 3. Processa eventos de partidas efetivamente jogadas (gols, assistências e cartões)
  const clubCardsByClubId = new Map<
    string,
    { yellow: number; secondYellow: number; red: number }
  >();
  for (const club of input.clubs) {
    clubCardsByClubId.set(club.clubId, { yellow: 0, secondYellow: 0, red: 0 });
  }

  for (const ev of input.events) {
    if (!playedMatchById.has(ev.matchId)) continue;

    // Regra: MAT-EVT-01 — own_goal NUNCA conta na Artilharia do jogador
    if (ev.type === 'own_goal') continue;

    if (ev.type === 'goal') {
      if (ev.playerId) {
        const scorer = ensurePlayerStats(ev.playerId);
        if (scorer) {
          scorer.goals += 1;
          if (ev.goalStyle === 'penalty') scorer.penalties += 1;
          if (ev.goalStyle === 'free_kick') scorer.freeKicks += 1;
        }
      }
      if (ev.relatedPlayerId) {
        const assister = ensurePlayerStats(ev.relatedPlayerId);
        if (assister) {
          assister.assists += 1;
        }
      }
      continue;
    }

    if (ev.type === 'assist') {
      if (ev.playerId) {
        const assister = ensurePlayerStats(ev.playerId);
        if (assister) {
          assister.assists += 1;
        }
      }
      continue;
    }

    // Cartões (yellow, second_yellow, red)
    const clubCards = clubCardsByClubId.get(ev.clubId);
    if (ev.type === 'yellow') {
      if (clubCards) clubCards.yellow += 1;
      if (ev.playerId) {
        const ps = ensurePlayerStats(ev.playerId);
        if (ps) ps.yellowCards += 1;
      }
    } else if (ev.type === 'second_yellow') {
      if (clubCards) clubCards.secondYellow += 1;
      if (ev.playerId) {
        const ps = ensurePlayerStats(ev.playerId);
        if (ps) ps.secondYellowCards += 1;
      }
    } else if (ev.type === 'red') {
      if (clubCards) clubCards.red += 1;
      if (ev.playerId) {
        const ps = ensurePlayerStats(ev.playerId);
        if (ps) ps.redCards += 1;
      }
    }
  }

  // 4. Suspensões ativas reais (`player_suspensions` respeitando `cardCountScope`)
  const suspendedPlayerIds = new Set<string>();
  for (const susp of input.activeSuspensions) {
    if (
      susp.cardScopeApplied === 'federation_wide' ||
      susp.competitionId === input.competitionId
    ) {
      suspendedPlayerIds.add(susp.playerId);
      ensurePlayerStats(susp.playerId);
    }
  }

  const useAppearancesForMatches =
    availability.hasRatings && input.appearances.length > 0;

  const toPlayerBaseDto = (
    stats: MutablePlayerStats,
    useGkMatches = false,
  ): Omit<PlayerRankingItemDto, 'rank' | 'isTied'> => {
    const clubMatches = playedMatchesCountByClubId.get(stats.club.clubId) ?? 0;
    const matchesPlayed = useGkMatches
      ? stats.gkMatches
      : useAppearancesForMatches
        ? stats.appearanceMatches
        : clubMatches;
    const matchesSource: 'appearances' | 'club_matches' = useGkMatches
      ? stats.gkFromAppearance
        ? 'appearances'
        : 'club_matches'
      : useAppearancesForMatches
        ? 'appearances'
        : 'club_matches';
    const goalContributions = stats.goals + stats.assists;
    const goalsPerMatch =
      matchesPlayed > 0 ? roundTwo(stats.goals / matchesPlayed) : 0;
    const assistsPerMatch =
      matchesPlayed > 0 ? roundTwo(stats.assists / matchesPlayed) : 0;
    const goalsConcededPerMatch =
      stats.gkMatches > 0 ? roundTwo(stats.goalsConceded / stats.gkMatches) : 0;
    const cleanSheetRate =
      stats.gkMatches > 0
        ? Math.round((stats.cleanSheets / stats.gkMatches) * 100)
        : 0;
    const averageRating =
      stats.ratedMatches > 0
        ? roundTwo(stats.ratingSum / stats.ratedMatches)
        : null;
    const disciplinePoints = calculateFairPlayPoints({
      yellowCards: stats.yellowCards,
      secondYellowCards: stats.secondYellowCards,
      redCards: stats.redCards,
    });
    const isSuspendedNextMatch = suspendedPlayerIds.has(stats.info.playerId);
    // Regra: MAT-DIS-01 (A17-06) — pendurado derivado de operationsConfig.yellowCardsThreshold (nunca hardcoded 2|5)
    const isAtCardRisk =
      !isSuspendedNextMatch &&
      input.yellowCardSuspensionEnabled &&
      input.yellowCardsThreshold >= 2 &&
      stats.yellowCards > 0 &&
      stats.yellowCards % input.yellowCardsThreshold ===
        input.yellowCardsThreshold - 1;

    return {
      playerId: stats.info.playerId,
      playerName: stats.info.playerName,
      position: stats.info.position,
      overall: stats.info.overall,
      clubId: stats.club.clubId,
      clubName: stats.club.clubName,
      clubAbbreviation: stats.club.clubAbbreviation,
      clubLogoUrl: stats.club.clubLogoUrl,
      matchesPlayed,
      matchesSource,
      goals: stats.goals,
      penalties: stats.penalties,
      freeKicks: stats.freeKicks,
      assists: stats.assists,
      goalContributions,
      goalsPerMatch,
      assistsPerMatch,
      cleanSheets: stats.cleanSheets,
      goalsConceded: stats.goalsConceded,
      goalsConcededPerMatch,
      cleanSheetRate,
      motmAwards: stats.motmMatchIds.size,
      averageRating,
      ratedMatches: stats.ratedMatches,
      isQualifiedForRatingPrize:
        averageRating !== null &&
        stats.ratedMatches >= minMatchesRequiredForRating,
      yellowCards: stats.yellowCards,
      secondYellowCards: stats.secondYellowCards,
      redCards: stats.redCards,
      disciplinePoints,
      isSuspendedNextMatch,
      isAtCardRisk,
    };
  };

  const allStats = Array.from(statsByPlayerId.values());

  // Artilharia (A17-06/14: inclui GK se fizer gol; filtra goals > 0; sem own_goal)
  const topScorers = availability.availableSlugs.includes('scorers')
    ? assignRanksWithTies(
        allStats
          .filter((s) => s.goals > 0)
          .map((s) => toPlayerBaseDto(s))
          .sort((a, b) => {
            if (a.goals !== b.goals) return b.goals - a.goals;
            if (a.penalties !== b.penalties) return a.penalties - b.penalties;
            if (a.assists !== b.assists) return b.assists - a.assists;
            if (
              a.matchesSource === 'appearances' &&
              b.matchesSource === 'appearances' &&
              a.matchesPlayed !== b.matchesPlayed
            ) {
              return a.matchesPlayed - b.matchesPlayed;
            }
            const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
            return nameDiff !== 0
              ? nameDiff
              : a.playerId.localeCompare(b.playerId);
          }),
        (a, b) =>
          a.goals === b.goals &&
          a.penalties === b.penalties &&
          a.assists === b.assists,
      )
    : [];

  // Assistências (A17-06/14: sem keyPassesPerMatch; inclui GK; filtra assists > 0)
  const topAssists = availability.availableSlugs.includes('assists')
    ? assignRanksWithTies(
        allStats
          .filter((s) => s.assists > 0)
          .map((s) => toPlayerBaseDto(s))
          .sort((a, b) => {
            if (a.assists !== b.assists) return b.assists - a.assists;
            if (a.goals !== b.goals) return b.goals - a.goals;
            if (
              a.matchesSource === 'appearances' &&
              b.matchesSource === 'appearances' &&
              a.matchesPlayed !== b.matchesPlayed
            ) {
              return a.matchesPlayed - b.matchesPlayed;
            }
            const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
            return nameDiff !== 0
              ? nameDiff
              : a.playerId.localeCompare(b.playerId);
          }),
        (a, b) => a.assists === b.assists && a.goals === b.goals,
      )
    : [];

  // Luva de Ouro (FIN-PRZ-01, T04-04: Clean Sheets DESC -> GS/J ASC -> GS ASC -> Jogos DESC)
  const topGoalkeepers = assignRanksWithTies(
    allStats
      .filter((s) => s.gkMatches > 0)
      .map((s) => toPlayerBaseDto(s, true))
      .sort((a, b) => {
        if (a.cleanSheets !== b.cleanSheets) {
          return b.cleanSheets - a.cleanSheets;
        }
        if (a.goalsConcededPerMatch !== b.goalsConcededPerMatch) {
          return a.goalsConcededPerMatch - b.goalsConcededPerMatch;
        }
        if (a.goalsConceded !== b.goalsConceded) {
          return a.goalsConceded - b.goalsConceded;
        }
        if (a.matchesPlayed !== b.matchesPlayed) {
          return b.matchesPlayed - a.matchesPlayed;
        }
        const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
        return nameDiff !== 0 ? nameDiff : a.playerId.localeCompare(b.playerId);
      }),
    (a, b) =>
      a.cleanSheets === b.cleanSheets &&
      a.goalsConcededPerMatch === b.goalsConcededPerMatch &&
      a.goalsConceded === b.goalsConceded,
  );

  // MVP — Mais MOTMs (FIN-PRZ-01: MOTM DESC -> G+A DESC -> Gols DESC -> Jogos DESC)
  const topMotms = availability.mvpModes.includes('motm')
    ? assignRanksWithTies(
        allStats
          .filter((s) => s.motmMatchIds.size > 0)
          .map((s) => toPlayerBaseDto(s))
          .sort((a, b) => {
            if (a.motmAwards !== b.motmAwards) {
              return b.motmAwards - a.motmAwards;
            }
            if (a.goalContributions !== b.goalContributions) {
              return b.goalContributions - a.goalContributions;
            }
            if (a.goals !== b.goals) return b.goals - a.goals;
            if (a.matchesPlayed !== b.matchesPlayed) {
              return b.matchesPlayed - a.matchesPlayed;
            }
            const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
            return nameDiff !== 0
              ? nameDiff
              : a.playerId.localeCompare(b.playerId);
          }),
        (a, b) =>
          a.motmAwards === b.motmAwards &&
          a.goalContributions === b.goalContributions,
      )
    : [];

  // MVP — Maior Nota Média (FIN-PRZ-01, T00 D6b: qualificados >= Math.max(1, Math.ceil(maxClubMatches * 0.5)) primeiro)
  const topRatings = availability.mvpModes.includes('rating')
    ? assignRanksWithTies(
        allStats
          .filter((s) => s.ratedMatches > 0)
          .map((s) => toPlayerBaseDto(s))
          .sort((a, b) => {
            if (a.isQualifiedForRatingPrize !== b.isQualifiedForRatingPrize) {
              return a.isQualifiedForRatingPrize ? -1 : 1;
            }
            const rA = a.averageRating ?? 0;
            const rB = b.averageRating ?? 0;
            if (rA !== rB) return rB - rA;
            if (a.motmAwards !== b.motmAwards) {
              return b.motmAwards - a.motmAwards;
            }
            if (a.ratedMatches !== b.ratedMatches) {
              return b.ratedMatches - a.ratedMatches;
            }
            const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
            return nameDiff !== 0
              ? nameDiff
              : a.playerId.localeCompare(b.playerId);
          }),
        (a, b) =>
          a.isQualifiedForRatingPrize === b.isQualifiedForRatingPrize &&
          a.averageRating === b.averageRating &&
          a.motmAwards === b.motmAwards,
      )
    : [];

  // Disciplina — Jogadores (MAT-DIS-01: FIFA 1/3/4, inclui second_yellow, filtra quem tem cartão ou suspensão)
  const disciplinePlayers = availability.availableSlugs.includes('discipline')
    ? assignRanksWithTies(
        allStats
          .filter(
            (s) =>
              s.yellowCards > 0 ||
              s.secondYellowCards > 0 ||
              s.redCards > 0 ||
              suspendedPlayerIds.has(s.info.playerId),
          )
          .map((s) => toPlayerBaseDto(s))
          .sort((a, b) => {
            if (a.disciplinePoints !== b.disciplinePoints) {
              return b.disciplinePoints - a.disciplinePoints;
            }
            if (a.redCards !== b.redCards) return b.redCards - a.redCards;
            if (a.secondYellowCards !== b.secondYellowCards) {
              return b.secondYellowCards - a.secondYellowCards;
            }
            if (a.yellowCards !== b.yellowCards) {
              return b.yellowCards - a.yellowCards;
            }
            const nameDiff = a.playerName.localeCompare(b.playerName, 'pt-BR');
            return nameDiff !== 0
              ? nameDiff
              : a.playerId.localeCompare(b.playerId);
          }),
        (a, b) =>
          a.disciplinePoints === b.disciplinePoints &&
          a.redCards === b.redCards &&
          a.secondYellowCards === b.secondYellowCards &&
          a.yellowCards === b.yellowCards,
      )
    : [];

  // Fair Play — Clubes (MAT-DIS-01, A17-D2, A17-14: menor pontuação = melhor; isHighRisk exige disciplinePoints > 0)
  const fairPlayClubsBase = availability.availableSlugs.includes('discipline')
    ? input.clubs
        .map((club) => {
          const cards = clubCardsByClubId.get(club.clubId) ?? {
            yellow: 0,
            secondYellow: 0,
            red: 0,
          };
          const played =
            playedMatchesCountByClubId.get(club.clubId) ?? club.playedMatches;
          const totalCards = cards.yellow + cards.secondYellow + cards.red;
          const disciplinePoints = calculateFairPlayPoints({
            yellowCards: cards.yellow,
            secondYellowCards: cards.secondYellow,
            redCards: cards.red,
          });
          const cardsPerMatch = played > 0 ? roundTwo(totalCards / played) : 0;

          return {
            clubId: club.clubId,
            clubName: club.clubName,
            clubAbbreviation: club.clubAbbreviation,
            clubLogoUrl: club.clubLogoUrl,
            managerName: club.managerName,
            positionInCompetition: club.positionInCompetition,
            played,
            yellowCards: cards.yellow,
            secondYellowCards: cards.secondYellow,
            redCards: cards.red,
            disciplinePoints,
            cardsPerMatch,
            isHighRisk: false,
          };
        })
        .sort((a, b) => {
          if (a.disciplinePoints !== b.disciplinePoints) {
            return a.disciplinePoints - b.disciplinePoints;
          }
          if (a.redCards !== b.redCards) return a.redCards - b.redCards;
          const expA = a.redCards + a.secondYellowCards;
          const expB = b.redCards + b.secondYellowCards;
          if (expA !== expB) return expA - expB;
          if (a.yellowCards !== b.yellowCards) {
            return a.yellowCards - b.yellowCards;
          }
          const posA = a.positionInCompetition ?? Number.MAX_SAFE_INTEGER;
          const posB = b.positionInCompetition ?? Number.MAX_SAFE_INTEGER;
          if (posA !== posB) return posA - posB;
          return a.clubName.localeCompare(b.clubName, 'pt-BR');
        })
    : [];

  const maxClubDisciplinePoints = fairPlayClubsBase.reduce(
    (max, item) => Math.max(max, item.disciplinePoints),
    0,
  );
  const fairPlayClubs = assignRanksWithTies(
    fairPlayClubsBase.map((club, idx, arr) => ({
      ...club,
      // Regra: A17-14 — nunca sinaliza alto risco para clube com 0 pontos de infração
      isHighRisk:
        club.disciplinePoints > 0 &&
        (club.cardsPerMatch >= 3 ||
          (maxClubDisciplinePoints >= 6 &&
            idx >=
              Math.max(
                1,
                arr.length - Math.max(1, Math.floor(arr.length * 0.2)),
              ))),
    })),
    (a, b) =>
      a.disciplinePoints === b.disciplinePoints &&
      a.redCards === b.redCards &&
      a.secondYellowCards === b.secondYellowCards &&
      a.yellowCards === b.yellowCards &&
      a.positionInCompetition === b.positionInCompetition,
  );

  const highestQualifiedRating =
    topRatings.find((entry) => entry.isQualifiedForRatingPrize) ?? null;

  return {
    availableSlugs: availability.availableSlugs,
    mvpModes: availability.mvpModes,
    maxClubMatches,
    minMatchesRequiredForRating,
    topScorers,
    topAssists,
    topGoalkeepers,
    topMotms,
    topRatings,
    disciplinePlayers,
    fairPlayClubs,
    topLeaders: {
      topScorer: topScorers[0] ?? null,
      topAssister: topAssists[0] ?? null,
      bestGoalkeeper: topGoalkeepers[0] ?? null,
      topMotm: topMotms[0] ?? null,
      highestAvgRating: highestQualifiedRating,
      fairPlayLeader:
        fairPlayClubs.length > 0 && maxClubMatches > 0
          ? fairPlayClubs[0]
          : null,
    },
  };
}
