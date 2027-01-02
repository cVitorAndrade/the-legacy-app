import { computeCompetitionRankings } from './rankings-calculator.service';

describe('RankingsCalculatorService (FIN-PRZ-01, MAT-DIS-01, MAT-EVT-01, MAT-WO-01, T04-04, A17-06/14)', () => {
  const clubs = [
    {
      clubId: 'c1',
      clubName: 'Real Club',
      clubAbbreviation: 'RCL',
      clubLogoUrl: '',
      managerName: 'Tech A',
      positionInCompetition: 1,
      playedMatches: 4,
    },
    {
      clubId: 'c2',
      clubName: 'Inter Club',
      clubAbbreviation: 'ICL',
      clubLogoUrl: '',
      managerName: 'Tech B',
      positionInCompetition: 2,
      playedMatches: 4,
    },
  ];

  const players = [
    {
      playerId: 'p-gk1',
      playerName: 'Dida',
      position: 'GK',
      overall: 88,
      clubId: 'c1',
      optSlotIndex: 0,
    },
    {
      playerId: 'p-cf1',
      playerName: 'Adriano',
      position: 'CF',
      overall: 92,
      clubId: 'c1',
      optSlotIndex: 9,
    },
    {
      playerId: 'p-am1',
      playerName: 'Kaká',
      position: 'AM',
      overall: 90,
      clubId: 'c1',
      optSlotIndex: 8,
    },
    {
      playerId: 'p-gk2',
      playerName: 'Buffon',
      position: 'GK',
      overall: 91,
      clubId: 'c2',
      optSlotIndex: 0,
    },
    {
      playerId: 'p-cf2',
      playerName: 'Henry',
      position: 'CF',
      overall: 93,
      clubId: 'c2',
      optSlotIndex: 9,
    },
  ];

  it('T04-04 / FIN-PRZ-01: exclui W.O. e not_played da Luva de Ouro e demais rankings, inclui GK artilheiro, ignora own_goal e aplica corte maxClubMatches * 0.5 em Nota Média', () => {
    const result = computeCompetitionRankings({
      competitionId: 'comp-1',
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'required',
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      cardCountScope: 'per_competition',
      clubs,
      players,
      primaryGoalkeeperIdByClubId: new Map([
        ['c1', 'p-gk1'],
        ['c2', 'p-gk2'],
      ]),
      confirmedMatches: [
        // 3 partidas reais jogadas + 1 W.O. (que deve ser excluída)
        {
          id: 'm1',
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeScore: 2,
          awayScore: 0,
          outcomeKind: 'normal',
          motmPlayerId: 'p-cf1',
        },
        {
          id: 'm2',
          homeClubId: 'c2',
          awayClubId: 'c1',
          homeScore: 1,
          awayScore: 1,
          outcomeKind: 'normal',
          motmPlayerId: 'p-am1',
        },
        {
          id: 'm3',
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeScore: 1,
          awayScore: 0,
          outcomeKind: 'normal',
          motmPlayerId: 'p-cf1',
        },
        {
          id: 'm4-wo',
          homeClubId: 'c2',
          awayClubId: 'c1',
          homeScore: 3,
          awayScore: 0,
          outcomeKind: 'wo_home',
          motmPlayerId: null,
        },
      ],
      events: [
        // m1: Adriano marca de jogo normal (assistência Kaká) + gol contra adversário (NÃO entra na artilharia)
        {
          id: 'e1',
          matchId: 'm1',
          clubId: 'c1',
          playerId: 'p-cf1',
          relatedPlayerId: 'p-am1',
          type: 'goal',
          goalStyle: 'normal',
        },
        {
          id: 'e2',
          matchId: 'm1',
          clubId: 'c1',
          playerId: 'p-cf2',
          relatedPlayerId: null,
          type: 'own_goal',
          goalStyle: null,
        },
        // m2: Henry marca; Dida (GK!) marca de falta — GK NÃO deve ser excluído da artilharia!
        {
          id: 'e3',
          matchId: 'm2',
          clubId: 'c2',
          playerId: 'p-cf2',
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'normal',
        },
        {
          id: 'e4',
          matchId: 'm2',
          clubId: 'c1',
          playerId: 'p-gk1',
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'free_kick',
        },
        // m3: Adriano marca de pênalti
        {
          id: 'e5',
          matchId: 'm3',
          clubId: 'c1',
          playerId: 'p-cf1',
          relatedPlayerId: null,
          type: 'goal',
          goalStyle: 'penalty',
        },
        // Cartões: Henry tem 2 amarelos (pendurado com threshold=3); Kaká tem 1 second_yellow (3 pts)
        {
          id: 'e6',
          matchId: 'm1',
          clubId: 'c2',
          playerId: 'p-cf2',
          relatedPlayerId: null,
          type: 'yellow',
          goalStyle: null,
        },
        {
          id: 'e7',
          matchId: 'm2',
          clubId: 'c2',
          playerId: 'p-cf2',
          relatedPlayerId: null,
          type: 'yellow',
          goalStyle: null,
        },
        {
          id: 'e8',
          matchId: 'm3',
          clubId: 'c1',
          playerId: 'p-am1',
          relatedPlayerId: null,
          type: 'second_yellow',
          goalStyle: null,
        },
      ],
      appearances: [
        // maxClubMatches = 3 -> minMatchesRequired = ceil(3 * 0.5) = 2
        // Henry joga apenas 1 jogo com nota 9.5 (NÃO qualificado para prêmio!)
        // Adriano joga 2 jogos com nota média 8.0 (QUALIFICADO!)
        {
          matchId: 'm1',
          clubId: 'c1',
          playerId: 'p-cf1',
          isStarter: true,
          participated: true,
          isGoalkeeperAppearance: false,
          rating: 8.5,
          isMotm: true,
        },
        {
          matchId: 'm2',
          clubId: 'c1',
          playerId: 'p-cf1',
          isStarter: true,
          participated: true,
          isGoalkeeperAppearance: false,
          rating: 7.5,
          isMotm: false,
        },
        {
          matchId: 'm1',
          clubId: 'c2',
          playerId: 'p-cf2',
          isStarter: true,
          participated: true,
          isGoalkeeperAppearance: false,
          rating: 9.5,
          isMotm: false,
        },
        {
          matchId: 'm1',
          clubId: 'c1',
          playerId: 'p-gk1',
          isStarter: true,
          participated: true,
          isGoalkeeperAppearance: true,
          rating: 7.0,
          isMotm: false,
        },
      ],
      activeSuspensions: [
        {
          playerId: 'p-am1',
          competitionId: 'comp-1',
          cardScopeApplied: 'per_competition',
        },
      ],
    });

    // maxClubMatches exclui m4-wo -> 3 jogos reais
    expect(result.maxClubMatches).toBe(3);
    expect(result.minMatchesRequiredForRating).toBe(2);

    // Artilharia: Adriano (2), Dida GK (1), Henry (1) — sem own_goal, sem jogadores zerados
    expect(
      result.topScorers.map((s) => ({ id: s.playerId, g: s.goals })),
    ).toEqual([
      { id: 'p-cf1', g: 2 },
      { id: 'p-gk1', g: 1 },
      { id: 'p-cf2', g: 1 },
    ]);

    // Assistências: somente Kaká (1)
    expect(result.topAssists).toHaveLength(1);
    expect(result.topAssists[0].playerId).toBe('p-am1');

    // Luva de Ouro: Dida tem 3 jogos (2 clean sheets, 1 gol sofrido — m4-wo de 3x0 EXCLUÍDO!)
    // Buffon tem 3 jogos (0 clean sheets, 4 gols sofridos — m4-wo EXCLUÍDO!)
    expect(result.topGoalkeepers[0].playerId).toBe('p-gk1');
    expect(result.topGoalkeepers[0].matchesPlayed).toBe(3);
    expect(result.topGoalkeepers[0].cleanSheets).toBe(2);
    expect(result.topGoalkeepers[0].goalsConceded).toBe(1);
    expect(result.topGoalkeepers[1].playerId).toBe('p-gk2');
    expect(result.topGoalkeepers[1].matchesPlayed).toBe(3);
    expect(result.topGoalkeepers[1].cleanSheets).toBe(0);

    // MVP MOTM: Adriano (2), Kaká (1)
    expect(result.topMotms.map((m) => [m.playerId, m.motmAwards])).toEqual([
      ['p-cf1', 2],
      ['p-am1', 1],
    ]);

    // MVP Nota Média: Adriano (8.0, 2 jogos -> qualificado) fica acima de Henry (9.5, 1 jogo -> não qualificado)
    expect(result.topRatings[0].playerId).toBe('p-cf1');
    expect(result.topRatings[0].isQualifiedForRatingPrize).toBe(true);
    expect(result.topRatings[0].averageRating).toBe(8);
    expect(result.topRatings[1].playerId).toBe('p-cf2');
    expect(result.topRatings[1].isQualifiedForRatingPrize).toBe(false);
    expect(result.topLeaders.highestAvgRating?.playerId).toBe('p-cf1');

    // Disciplina & Fair Play FIFA (yellow=1, second_yellow=3, red=4)
    expect(result.disciplinePlayers[0].playerId).toBe('p-am1');
    expect(result.disciplinePlayers[0].disciplinePoints).toBe(3);
    expect(result.disciplinePlayers[0].isSuspendedNextMatch).toBe(true);
    expect(result.disciplinePlayers[1].playerId).toBe('p-cf2');
    expect(result.disciplinePlayers[1].disciplinePoints).toBe(2);
    expect(result.disciplinePlayers[1].isAtCardRisk).toBe(true);

    // Fair Play Clubes (menor = melhor): c2 (2 pts) lidera sobre c1 (3 pts)
    expect(result.fairPlayClubs[0].clubId).toBe('c2');
    expect(result.fairPlayClubs[0].disciplinePoints).toBe(2);
    expect(result.fairPlayClubs[1].clubId).toBe('c1');
    expect(result.fairPlayClubs[1].disciplinePoints).toBe(3);
  });

  it('A17-14 / A17-D5: oculta abas conforme resultDetailLevel e nunca marca clube com 0 cartões como isHighRisk', () => {
    const scoreOnly = computeCompetitionRankings({
      competitionId: 'comp-1',
      resultDetailLevel: 'score_only',
      playerRatingsMode: 'off',
      yellowCardSuspensionEnabled: false,
      yellowCardsThreshold: 3,
      cardCountScope: 'per_competition',
      clubs,
      players,
      primaryGoalkeeperIdByClubId: new Map(),
      confirmedMatches: [],
      events: [],
      appearances: [],
      activeSuspensions: [],
    });

    expect(scoreOnly.availableSlugs).toEqual(['goalkeepers']);
    expect(scoreOnly.topScorers).toEqual([]);
    expect(scoreOnly.topAssists).toEqual([]);
    expect(scoreOnly.disciplinePlayers).toEqual([]);
    expect(scoreOnly.fairPlayClubs).toEqual([]);

    const zeroCardsFairPlay = computeCompetitionRankings({
      competitionId: 'comp-1',
      resultDetailLevel: 'full_with_cards',
      playerRatingsMode: 'off',
      yellowCardSuspensionEnabled: true,
      yellowCardsThreshold: 3,
      cardCountScope: 'per_competition',
      clubs,
      players,
      primaryGoalkeeperIdByClubId: new Map(),
      confirmedMatches: [],
      events: [],
      appearances: [],
      activeSuspensions: [],
    });
    expect(zeroCardsFairPlay.fairPlayClubs.every((c) => !c.isHighRisk)).toBe(
      true,
    );
    // MAT-DIS-01: clubes desempatados por positionInCompetition não ficam marcados como empatados (isTied=false)
    expect(zeroCardsFairPlay.fairPlayClubs[0].isTied).toBe(false);
    expect(zeroCardsFairPlay.fairPlayClubs[1].isTied).toBe(false);

    // FIN-PRZ-01: fallback Plano A ignora Slot 0 que já foi transferido para outro clube e usa matchesSource='club_matches'
    const transferredGkRes = computeCompetitionRankings({
      competitionId: 'comp-1',
      resultDetailLevel: 'score_only',
      playerRatingsMode: 'off',
      yellowCardSuspensionEnabled: false,
      yellowCardsThreshold: 3,
      cardCountScope: 'per_competition',
      clubs,
      players,
      // Aponta p-gk2 (que pertence a c2) como Slot 0 stale de c1 -> deve cair no GK real de c1 (p-gk1)!
      primaryGoalkeeperIdByClubId: new Map([
        ['c1', 'p-gk2'],
        ['c2', 'p-gk2'],
      ]),
      confirmedMatches: [
        {
          id: 'm-gk',
          homeClubId: 'c1',
          awayClubId: 'c2',
          homeScore: 1,
          awayScore: 0,
          outcomeKind: 'normal',
          motmPlayerId: null,
        },
      ],
      events: [],
      appearances: [],
      activeSuspensions: [],
    });
    const c1Gk = transferredGkRes.topGoalkeepers.find((g) => g.clubId === 'c1');
    expect(c1Gk?.playerId).toBe('p-gk1');
    expect(c1Gk?.matchesSource).toBe('club_matches');
  });
});
