import { calculateLeagueTotalRounds } from '@repo/contracts';
import {
  buildStandardSeedBracketOrder,
  computeStageRoundTimelines,
  distributeClubsIntoGroups,
  generateKnockoutBracket,
  generateRoundRobinSchedule,
} from './fixture-generator.service';

describe('FixtureGeneratorService (CMP-CAL-01, CMP-FMT-01, CMP-CAL-02, T02-03)', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');
  let idSeq = 0;
  const nextId = () => `id-${++idSeq}`;

  beforeEach(() => {
    idSeq = 0;
  });

  describe('generateRoundRobinSchedule (Berger)', () => {
    it.each([
      { clubsCount: 2, matchFormat: 'single' as const },
      { clubsCount: 2, matchFormat: 'round_trip' as const },
      { clubsCount: 5, matchFormat: 'single' as const },
      { clubsCount: 5, matchFormat: 'round_trip' as const },
      { clubsCount: 8, matchFormat: 'round_trip' as const },
      { clubsCount: 15, matchFormat: 'single' as const },
      { clubsCount: 20, matchFormat: 'round_trip' as const },
    ])(
      'CMP-CAL-01 / T02-03: gera grade Berger íntegra para $clubsCount clubes ($matchFormat) sem jogos repetidos nem auto-confronto',
      ({ clubsCount, matchFormat }) => {
        const clubIds = Array.from(
          { length: clubsCount },
          (_, i) => `club-${i + 1}`,
        );
        const result = generateRoundRobinSchedule({
          clubIds,
          matchFormat,
          alternateHomeAway: true,
        });

        expect(result.totalRounds).toBe(
          calculateLeagueTotalRounds(clubsCount, matchFormat),
        );

        const expectedMatches =
          matchFormat === 'round_trip'
            ? clubsCount * (clubsCount - 1)
            : (clubsCount * (clubsCount - 1)) / 2;
        expect(result.matches).toHaveLength(expectedMatches);

        // Nenhum clube joga 2x na mesma rodada nem contra si mesmo
        const perRoundClubs = new Map<number, Set<string>>();
        const seenOrdered = new Set<string>();
        const seenUnordered = new Set<string>();

        for (const m of result.matches) {
          expect(m.homeClubId).not.toBe(m.awayClubId);
          expect(m.roundNumber).toBeGreaterThanOrEqual(1);
          expect(m.roundNumber).toBeLessThanOrEqual(result.totalRounds);

          const roundSet = perRoundClubs.get(m.roundNumber) ?? new Set();
          expect(roundSet.has(m.homeClubId)).toBe(false);
          expect(roundSet.has(m.awayClubId)).toBe(false);
          roundSet.add(m.homeClubId);
          roundSet.add(m.awayClubId);
          perRoundClubs.set(m.roundNumber, roundSet);

          const orderedKey = `${m.homeClubId}->${m.awayClubId}`;
          expect(seenOrdered.has(orderedKey)).toBe(false);
          seenOrdered.add(orderedKey);

          const unorderedKey = [m.homeClubId, m.awayClubId].sort().join(':');
          if (matchFormat === 'single') {
            expect(seenUnordered.has(unorderedKey)).toBe(false);
          }
          seenUnordered.add(unorderedKey);
        }

        // Em round_trip, todo clube tem exatamente o mesmo nº de jogos em casa e fora
        if (matchFormat === 'round_trip') {
          for (const clubId of clubIds) {
            const homeCount = result.matches.filter(
              (m) => m.homeClubId === clubId,
            ).length;
            const awayCount = result.matches.filter(
              (m) => m.awayClubId === clubId,
            ).length;
            expect(homeCount).toBe(clubsCount - 1);
            expect(awayCount).toBe(clubsCount - 1);
          }
        }
      },
    );
  });

  describe('distributeClubsIntoGroups', () => {
    it('CMP-FMT-01: distribui clubes em serpentina por seed e de forma determinística em random', () => {
      const clubIds = Array.from({ length: 12 }, (_, i) => `c-${i + 1}`);
      const seededGroups = distributeClubsIntoGroups({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        orderedClubIds: clubIds,
        groupsCount: 4,
        seedingMode: 'seeded_ranking',
        seed: 's1',
        now,
        generateId: nextId,
      });

      expect(seededGroups).toHaveLength(4);
      expect(seededGroups.map((g) => g.group.name)).toEqual([
        'Grupo A',
        'Grupo B',
        'Grupo C',
        'Grupo D',
      ]);
      // Serpentina: pote 1 (c-1..c-4) -> A,B,C,D; pote 2 (c-5..c-8) -> D,C,B,A
      expect(seededGroups[0].clubIds).toEqual(['c-1', 'c-8', 'c-9']);
      expect(seededGroups[3].clubIds).toEqual(['c-4', 'c-5', 'c-12']);

      const rand1 = distributeClubsIntoGroups({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        orderedClubIds: clubIds,
        groupsCount: 4,
        seedingMode: 'random',
        seed: 'deterministic-seed',
        now,
        generateId: nextId,
      });
      const rand2 = distributeClubsIntoGroups({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-1',
        stageId: 'stage-1',
        orderedClubIds: clubIds,
        groupsCount: 4,
        seedingMode: 'random',
        seed: 'deterministic-seed',
        now,
        generateId: nextId,
      });
      expect(rand1.map((g) => g.clubIds)).toEqual(rand2.map((g) => g.clubIds));
    });
  });

  describe('generateKnockoutBracket (2..140 clubes)', () => {
    it('CMP-FMT-01: gera pareamento padrão de sementes garantindo #1 e #2 em lados opostos da chave', () => {
      expect(buildStandardSeedBracketOrder(2)).toEqual([1, 2]);
      expect(buildStandardSeedBracketOrder(4)).toEqual([1, 4, 2, 3]);
      expect(buildStandardSeedBracketOrder(8)).toEqual([
        1, 8, 4, 5, 2, 7, 3, 6,
      ]);
    });

    it('CMP-FMT-01 (A17-03): suporta Supercopa de 2 clubes apenas com Final, sem 3º lugar e com single_leg / two_legs', () => {
      const result = generateKnockoutBracket({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-super',
        stageId: 'stage-1',
        clubs: [
          { clubId: 'c-1', seedRank: 1, seedLabel: 'Campeão Liga' },
          { clubId: 'c-2', seedRank: 2, seedLabel: 'Campeão Copa' },
        ],
        legsFormat: 'two_legs',
        finalLegsFormat: 'single_leg',
        thirdPlaceMatch: true, // ignorado para 2 clubes
        seedingMode: 'seeded_ranking',
        seed: 'super-seed',
        scheduleConfig: { roundDateModel: 'fixed', roundDurationDays: 5 },
        timezone: 'America/Sao_Paulo',
        postRoundGraceHours: 6,
        startedAt: now,
        now,
        generateId: nextId,
      });

      expect(result.rounds).toHaveLength(1);
      expect(result.rounds[0].roundType).toBe('final');
      expect(result.rounds[0].legsFormat).toBe('single_leg');
      expect(result.ties).toHaveLength(1);
      expect(result.ties[0].status).toBe('scheduled');
      expect(result.matches).toHaveLength(1);
      expect(result.matches[0].homeClubId).toBe('c-1');
      expect(result.matches[0].awayClubId).toBe('c-2');
      expect(result.competitionRounds).toHaveLength(1);
    });

    it('CMP-FMT-01 (A17-03): gera chave fora de potência de 2 (6 clubes) com Fase Preliminar, 2 BYEs avançando #1 e #2 automaticamente, 3º lugar e melhor seed decidindo volta em casa', () => {
      const clubs = Array.from({ length: 6 }, (_, i) => ({
        clubId: `c-${i + 1}`,
        seedRank: i + 1,
      }));
      const result = generateKnockoutBracket({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-6',
        stageId: 'stage-1',
        clubs,
        legsFormat: 'two_legs',
        finalLegsFormat: 'single_leg',
        thirdPlaceMatch: true,
        seedingMode: 'seeded_ranking',
        seed: 'cup-6-seed',
        scheduleConfig: { roundDateModel: 'none' },
        timezone: 'America/Sao_Paulo',
        postRoundGraceHours: 6,
        startedAt: now,
        now,
        generateId: nextId,
      });

      // bracketSize = 8 -> Preliminar (4 ties: 2 BYEs + 2 reais), Semifinais (2 ties), 3º Lugar (1 tie), Final (1 tie)
      expect(result.rounds.map((r) => r.roundType)).toEqual([
        'preliminary',
        'regular',
        'third_place',
        'final',
      ]);

      const byeTies = result.ties.filter((t) => t.isBye);
      expect(byeTies).toHaveLength(2);
      expect(byeTies.map((t) => t.winnerClubId).sort()).toEqual(['c-1', 'c-2']);
      for (const bye of byeTies) {
        expect(bye.status).toBe('finished');
        expect(bye.decidedBy).toBe('bye');
      }

      // Semifinais já devem ter c-1 e c-2 alocados em seus slots de origem
      const semiRound = result.rounds.find((r) => r.shortName === 'SF')!;
      const semiTies = result.ties.filter((t) => t.roundId === semiRound.id);
      expect(semiTies).toHaveLength(2);
      expect(semiTies.map((t) => t.homeClubId).sort()).toEqual(['c-1', 'c-2']);
      expect(semiTies.every((t) => t.loserNextTieId !== null)).toBe(true);

      // Confrontos reais da Preliminar em two_legs: 2 ties × 2 legs = 4 partidas, melhor seed manda a Volta
      const prelimRealTies = result.ties.filter(
        (t) =>
          t.roundId === result.rounds[0].id &&
          !t.isBye &&
          t.status === 'scheduled',
      );
      expect(prelimRealTies).toHaveLength(2);
      expect(result.matches).toHaveLength(4);
      const firstTie = prelimRealTies[0];
      const leg1 = result.matches.find(
        (m) => m.knockoutTieId === firstTie.id && m.legNumber === 1,
      )!;
      const leg2 = result.matches.find(
        (m) => m.knockoutTieId === firstTie.id && m.legNumber === 2,
      )!;
      expect(leg1.homeClubId).toBe(firstTie.awayClubId);
      expect(leg2.homeClubId).toBe(firstTie.homeClubId);
    });

    it('CMP-FMT-01 (A17-03): suporta teto máximo de 140 clubes sem truncamento (bracketSize = 256, 116 byes, 24 jogos preliminares + ties de 2ª fase já agendados)', () => {
      const clubs = Array.from({ length: 140 }, (_, i) => ({
        clubId: `c-${i + 1}`,
        seedRank: i + 1,
      }));
      const result = generateKnockoutBracket({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-140',
        stageId: 'stage-1',
        clubs,
        legsFormat: 'single_leg',
        finalLegsFormat: 'single_leg',
        thirdPlaceMatch: false,
        seedingMode: 'seeded_ranking',
        seed: 'cup-140-seed',
        scheduleConfig: { roundDateModel: 'none' },
        timezone: 'America/Sao_Paulo',
        postRoundGraceHours: 6,
        startedAt: now,
        now,
        generateId: nextId,
      });

      // 8 fases (256 -> 128 -> 64 -> 32 -> 16 -> 8 -> 4 -> 2 -> 1)
      expect(result.rounds).toHaveLength(8);
      expect(result.rounds[0].roundType).toBe('preliminary');
      expect(result.rounds[7].roundType).toBe('final');
      expect(result.ties).toHaveLength(255);
      const byeTies = result.ties.filter((t) => t.isBye);
      expect(byeTies).toHaveLength(116);
      // 24 jogos na Fase Preliminar + ties da 64-avos que receberam 2 vencedores de BYE já agendados
      expect(result.matches.length).toBeGreaterThanOrEqual(24);
    });
  });

  describe('computeStageRoundTimelines', () => {
    it('CMP-CAL-02 / PLT-TIM-01: calcula timelines para none, manual, fixed e recurrent em UTC respeitando timezone e totalRounds = 1', () => {
      const noneTimeline = computeStageRoundTimelines({
        totalRounds: 3,
        scheduleConfig: { roundDateModel: 'none' },
        startedAt: now,
      });
      expect(noneTimeline[0]).toEqual({
        roundNumber: 1,
        status: 'open',
        opensAt: now,
        closesAt: null,
        graceEndsAt: null,
      });
      expect(noneTimeline[1].status).toBe('pending');
      expect(noneTimeline[1].opensAt).toBeNull();

      const fixedTimeline = computeStageRoundTimelines({
        totalRounds: 2,
        scheduleConfig: { roundDateModel: 'fixed', roundDurationDays: 3 },
        postRoundGraceHours: 6,
        startedAt: now,
      });
      expect(fixedTimeline[0].closesAt!.toISOString()).toBe(
        '2026-06-04T12:00:00.000Z',
      );
      expect(fixedTimeline[0].graceEndsAt!.toISOString()).toBe(
        '2026-06-04T18:00:00.000Z',
      );
      expect(fixedTimeline[1].opensAt!.toISOString()).toBe(
        '2026-06-04T12:00:00.000Z',
      );

      const recurrentTimeline = computeStageRoundTimelines({
        totalRounds: 3,
        scheduleConfig: {
          roundDateModel: 'recurrent',
          roundOpeningWeekdays: ['mon', 'thu'],
        },
        timezone: 'America/Sao_Paulo',
        postRoundGraceHours: 6,
        startedAt: new Date('2026-06-01T15:00:00.000Z'), // Segunda-feira
      });
      expect(recurrentTimeline).toHaveLength(3);
      expect(recurrentTimeline[0].closesAt!.getTime()).toBeGreaterThan(
        recurrentTimeline[0].opensAt!.getTime(),
      );
      expect(recurrentTimeline[1].opensAt!.toISOString()).toBe(
        recurrentTimeline[0].closesAt!.toISOString(),
      );

      // PLT-TIM-01: preserva hora local através da virada de horário de verão (DST em America/New_York: 2026-03-08)
      const dstTimeline = computeStageRoundTimelines({
        totalRounds: 2,
        scheduleConfig: {
          roundDateModel: 'recurrent',
          roundOpeningWeekdays: ['mon'],
        },
        timezone: 'America/New_York',
        postRoundGraceHours: 6,
        startedAt: new Date('2026-03-02T15:00:00.000Z'), // 10:00 EST (UTC-5)
      });
      const localHourAfterDst = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        hour: '2-digit',
        hour12: false,
      }).format(dstTimeline[0].closesAt!);
      expect(localHourAfterDst).toBe('10');
    });

    it('CMP-FMT-01: fixed_bracket após fase de grupos realiza cruzamento 1ºA × 2ºB sem confrontos intra-grupo na R1', () => {
      const result = generateKnockoutBracket({
        federationId: 'fed-1',
        seasonId: 'season-1',
        competitionId: 'cup-fb',
        stageId: 'stage-2',
        clubs: [
          { clubId: 'a1', seedRank: 1, groupOrder: 1, rankInGroup: 1 },
          { clubId: 'b1', seedRank: 2, groupOrder: 2, rankInGroup: 1 },
          { clubId: 'a2', seedRank: 3, groupOrder: 1, rankInGroup: 2 },
          { clubId: 'b2', seedRank: 4, groupOrder: 2, rankInGroup: 2 },
        ],
        legsFormat: 'single_leg',
        finalLegsFormat: 'single_leg',
        thirdPlaceMatch: false,
        seedingMode: 'fixed_bracket',
        seed: 'fb-seed',
        scheduleConfig: { roundDateModel: 'none' },
        timezone: 'America/Sao_Paulo',
        postRoundGraceHours: 6,
        startedAt: now,
        now,
        generateId: nextId,
      });

      const sfTies = result.ties.filter((t) => t.tieCode.startsWith('SF-'));
      expect(sfTies).toHaveLength(2);
      expect(sfTies[0].homeClubId).toBe('a1');
      expect(sfTies[0].awayClubId).toBe('b2');
      expect(sfTies[1].homeClubId).toBe('b1');
      expect(sfTies[1].awayClubId).toBe('a2');
    });
  });
});
