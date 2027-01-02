import {
  COMPETITION_ZONE_PRECEDENCE,
  type ContractCompetitionZoneKind,
  type ContractMatchOutcomeKind,
  type ContractTableScopeFilter,
  type ResultDetailLevel,
  type TiebreakerId,
} from '@repo/contracts';
import { CompetitionQualificationRule } from '../entities/competition-qualification-rule.entity';
import { CompetitionStage } from '../entities/competition-stage.entity';
import { Competition } from '../entities/competition.entity';
import {
  StageStanding,
  type StandingFormOutcome,
} from '../entities/stage-standing.entity';
import { deterministicSha256Hex } from './fixture-generator.service';

export interface ConfirmedStageMatchInput {
  readonly id: string;
  readonly groupId: string | null;
  readonly roundNumber: number | null;
  readonly homeClubId: string;
  readonly awayClubId: string;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly outcomeKind: ContractMatchOutcomeKind;
  readonly confirmedAt: Date;
}

export interface StageCardEventInput {
  readonly clubId: string;
  readonly type: 'yellow' | 'second_yellow' | 'red';
}

export interface ComputeStageStandingsInput {
  readonly federationId: string;
  readonly seasonId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly groupId: string | null;
  readonly clubIds: readonly string[];
  readonly confirmedMatches: readonly ConfirmedStageMatchInput[];
  readonly cardEvents: readonly StageCardEventInput[];
  readonly pointsWin: number;
  readonly pointsDraw: number;
  readonly pointsLoss: number;
  readonly tiebreakers: readonly TiebreakerId[];
  readonly resultDetailLevel: ResultDetailLevel;
  readonly pointsDeductionByClubId?: ReadonlyMap<string, number>;
  readonly previousRankByClubId?: ReadonlyMap<string, number>;
  readonly existingStandingIdByClubId?: ReadonlyMap<string, string>;
  readonly existingVersionByClubId?: ReadonlyMap<string, number>;
  readonly now: Date;
  readonly generateId: () => string;
}

interface MutableStandingAccumulator {
  clubId: string;
  homePlayed: number;
  homeWon: number;
  homeDrawn: number;
  homeLost: number;
  homeGoalsFor: number;
  homeGoalsAgainst: number;
  homePoints: number;
  homeForm: StandingFormOutcome[];
  awayPlayed: number;
  awayWon: number;
  awayDrawn: number;
  awayLost: number;
  awayGoalsFor: number;
  awayGoalsAgainst: number;
  awayPoints: number;
  awayForm: StandingFormOutcome[];
  overallForm: StandingFormOutcome[];
  pointsDeduction: number;
  yellowCards: number;
  secondYellowCards: number;
  redCards: number;
}

interface HeadToHeadStats {
  points: number;
  goalDifference: number;
  goalsFor: number;
}

function getEffectiveTotals(acc: MutableStandingAccumulator) {
  const won = acc.homeWon + acc.awayWon;
  const drawn = acc.homeDrawn + acc.awayDrawn;
  const lost = acc.homeLost + acc.awayLost;
  const played = won + drawn + lost;
  const goalsFor = acc.homeGoalsFor + acc.awayGoalsFor;
  const goalsAgainst = acc.homeGoalsAgainst + acc.awayGoalsAgainst;
  const goalDifference = goalsFor - goalsAgainst;
  const points = acc.homePoints + acc.awayPoints - acc.pointsDeduction;
  return {
    played,
    won,
    drawn,
    lost,
    goalsFor,
    goalsAgainst,
    goalDifference,
    points,
  };
}

function computeHeadToHeadMiniTable(
  tiedClubIds: ReadonlySet<string>,
  matches: readonly ConfirmedStageMatchInput[],
  pointsWin: number,
  pointsDraw: number,
  pointsLoss: number,
): Map<string, HeadToHeadStats> {
  const map = new Map<string, HeadToHeadStats>();
  for (const clubId of tiedClubIds) {
    map.set(clubId, { points: 0, goalDifference: 0, goalsFor: 0 });
  }

  for (const match of matches) {
    if (
      match.outcomeKind === 'not_played' ||
      match.homeScore === null ||
      match.awayScore === null
    ) {
      continue;
    }
    if (
      !tiedClubIds.has(match.homeClubId) ||
      !tiedClubIds.has(match.awayClubId)
    ) {
      continue;
    }

    const home = map.get(match.homeClubId)!;
    const away = map.get(match.awayClubId)!;

    if (match.outcomeKind === 'wo_double') {
      home.points += pointsLoss;
      away.points += pointsLoss;
      continue;
    }

    home.goalsFor += match.homeScore;
    home.goalDifference += match.homeScore - match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalDifference += match.awayScore - match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.points += pointsWin;
      away.points += pointsLoss;
    } else if (match.homeScore < match.awayScore) {
      away.points += pointsWin;
      home.points += pointsLoss;
    } else {
      home.points += pointsDraw;
      away.points += pointsDraw;
    }
  }

  return map;
}

function compareByCriterion(
  a: MutableStandingAccumulator,
  b: MutableStandingAccumulator,
  criterion: TiebreakerId,
  hasCards: boolean,
  stageId: string,
  h2hMap: ReadonlyMap<string, HeadToHeadStats> | null,
): number {
  const totA = getEffectiveTotals(a);
  const totB = getEffectiveTotals(b);

  switch (criterion) {
    case 'wins':
      return totB.won - totA.won;
    case 'goal_diff':
      return totB.goalDifference - totA.goalDifference;
    case 'goals_for':
      return totB.goalsFor - totA.goalsFor;
    case 'goals_against':
      return totA.goalsAgainst - totB.goalsAgainst;
    case 'head_to_head': {
      if (!h2hMap) return 0;
      const ha = h2hMap.get(a.clubId);
      const hb = h2hMap.get(b.clubId);
      if (!ha || !hb) return 0;
      if (ha.points !== hb.points) return hb.points - ha.points;
      if (ha.goalDifference !== hb.goalDifference) {
        return hb.goalDifference - ha.goalDifference;
      }
      if (ha.goalsFor !== hb.goalsFor) return hb.goalsFor - ha.goalsFor;
      return 0;
    }
    case 'yellow_cards':
      // Regra: CMP-PTS-01 (T04-08) — pula critérios de cartões automaticamente quando sem coleta
      if (!hasCards) return 0;
      return a.yellowCards - b.yellowCards;
    case 'red_cards': {
      if (!hasCards) return 0;
      const expA = a.redCards + a.secondYellowCards;
      const expB = b.redCards + b.secondYellowCards;
      if (expA !== expB) return expA - expB;
      return a.redCards - b.redCards;
    }
    case 'draw': {
      // Regra: CMP-PTS-01, T04-05 — sorteio determinístico reproduzível (NUNCA averageOvr)
      const hashA = deterministicSha256Hex(`${stageId}:draw:${a.clubId}`);
      const hashB = deterministicSha256Hex(`${stageId}:draw:${b.clubId}`);
      return hashA.localeCompare(hashB);
    }
    default:
      return 0;
  }
}

function sortAccumulatorsWithTiebreakers(
  list: MutableStandingAccumulator[],
  tiebreakers: readonly TiebreakerId[],
  hasCards: boolean,
  stageId: string,
  matches: readonly ConfirmedStageMatchInput[],
  pointsWin: number,
  pointsDraw: number,
  pointsLoss: number,
): MutableStandingAccumulator[] {
  // Ordena inicialmente por pontos DESC e aplica resolução de subgrupos empatados por critério (suportando mini-tabela H2H multi-clube)
  const sortGroup = (
    group: MutableStandingAccumulator[],
    criterionIndex: number,
  ): MutableStandingAccumulator[] => {
    if (group.length <= 1) return group;

    if (criterionIndex === -1) {
      const buckets = new Map<number, MutableStandingAccumulator[]>();
      for (const item of group) {
        const pts = getEffectiveTotals(item).points;
        const arr = buckets.get(pts) ?? [];
        arr.push(item);
        buckets.set(pts, arr);
      }
      const sortedKeys = Array.from(buckets.keys()).sort((a, b) => b - a);
      return sortedKeys.flatMap((key) => sortGroup(buckets.get(key)!, 0));
    }

    if (criterionIndex >= tiebreakers.length) {
      return [...group].sort((a, b) => a.clubId.localeCompare(b.clubId));
    }

    const criterion = tiebreakers[criterionIndex];
    if (
      (criterion === 'yellow_cards' || criterion === 'red_cards') &&
      !hasCards
    ) {
      return sortGroup(group, criterionIndex + 1);
    }

    const h2hMap =
      criterion === 'head_to_head'
        ? computeHeadToHeadMiniTable(
            new Set(group.map((g) => g.clubId)),
            matches,
            pointsWin,
            pointsDraw,
            pointsLoss,
          )
        : null;

    const sorted = [...group].sort((a, b) =>
      compareByCriterion(a, b, criterion, hasCards, stageId, h2hMap),
    );

    // Agrupa empates remanescentes neste critério e delega para o próximo critério
    const result: MutableStandingAccumulator[] = [];
    let start = 0;
    while (start < sorted.length) {
      let end = start + 1;
      while (
        end < sorted.length &&
        compareByCriterion(
          sorted[start],
          sorted[end],
          criterion,
          hasCards,
          stageId,
          h2hMap,
        ) === 0
      ) {
        end += 1;
      }
      const slice = sorted.slice(start, end);
      if (slice.length > 1) {
        result.push(...sortGroup(slice, criterionIndex + 1));
      } else {
        result.push(slice[0]);
      }
      start = end;
    }

    return result;
  };

  return sortGroup(list, -1);
}

/**
 * Regra: CMP-PTS-01, CMP-STG-01, FIN-CAP-01, T04-05 — Calcula e ordena a classificação
 * completa de uma stage (`LEAGUE` ou `GROUP_STAGE` por grupo), respeitando exatamente
 * `pointsWin/Draw/Loss`, `pointsDeduction`, splits `home`/`away`, `form` e `tiebreakers[]`.
 */
export function computeStageStandings(
  input: ComputeStageStandingsInput,
): StageStanding[] {
  const accByClubId = new Map<string, MutableStandingAccumulator>();
  for (const rawClubId of input.clubIds) {
    const clubId = rawClubId.trim();
    if (!clubId || accByClubId.has(clubId)) continue;
    accByClubId.set(clubId, {
      clubId,
      homePlayed: 0,
      homeWon: 0,
      homeDrawn: 0,
      homeLost: 0,
      homeGoalsFor: 0,
      homeGoalsAgainst: 0,
      homePoints: 0,
      homeForm: [],
      awayPlayed: 0,
      awayWon: 0,
      awayDrawn: 0,
      awayLost: 0,
      awayGoalsFor: 0,
      awayGoalsAgainst: 0,
      awayPoints: 0,
      awayForm: [],
      overallForm: [],
      pointsDeduction: Math.max(
        0,
        Math.trunc(input.pointsDeductionByClubId?.get(clubId) ?? 0),
      ),
      yellowCards: 0,
      secondYellowCards: 0,
      redCards: 0,
    });
  }

  // Filtra partidas da mesma stage/grupo e ordena cronologicamente para forma recente exata
  const relevantMatches = input.confirmedMatches
    .filter((m) => m.groupId === input.groupId)
    .sort((a, b) => {
      const roundA = a.roundNumber ?? Number.MAX_SAFE_INTEGER;
      const roundB = b.roundNumber ?? Number.MAX_SAFE_INTEGER;
      if (roundA !== roundB) return roundA - roundB;
      const timeDiff = a.confirmedAt.getTime() - b.confirmedAt.getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.id.localeCompare(b.id);
    });

  for (const match of relevantMatches) {
    if (match.outcomeKind === 'not_played') {
      continue;
    }
    const home = accByClubId.get(match.homeClubId);
    const away = accByClubId.get(match.awayClubId);
    if (!home || !away) continue;

    if (match.outcomeKind === 'wo_double') {
      home.homePlayed += 1;
      home.homeLost += 1;
      home.homePoints += input.pointsLoss;
      home.homeForm.push('L');
      home.overallForm.push('L');

      away.awayPlayed += 1;
      away.awayLost += 1;
      away.awayPoints += input.pointsLoss;
      away.awayForm.push('L');
      away.overallForm.push('L');
      continue;
    }

    if (match.homeScore === null || match.awayScore === null) {
      continue;
    }

    home.homePlayed += 1;
    home.homeGoalsFor += match.homeScore;
    home.homeGoalsAgainst += match.awayScore;

    away.awayPlayed += 1;
    away.awayGoalsFor += match.awayScore;
    away.awayGoalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.homeWon += 1;
      home.homePoints += input.pointsWin;
      home.homeForm.push('W');
      home.overallForm.push('W');

      away.awayLost += 1;
      away.awayPoints += input.pointsLoss;
      away.awayForm.push('L');
      away.overallForm.push('L');
    } else if (match.homeScore < match.awayScore) {
      home.homeLost += 1;
      home.homePoints += input.pointsLoss;
      home.homeForm.push('L');
      home.overallForm.push('L');

      away.awayWon += 1;
      away.awayPoints += input.pointsWin;
      away.awayForm.push('W');
      away.overallForm.push('W');
    } else {
      home.homeDrawn += 1;
      home.homePoints += input.pointsDraw;
      home.homeForm.push('D');
      home.overallForm.push('D');

      away.awayDrawn += 1;
      away.awayPoints += input.pointsDraw;
      away.awayForm.push('D');
      away.overallForm.push('D');
    }
  }

  for (const ev of input.cardEvents) {
    const acc = accByClubId.get(ev.clubId);
    if (!acc) continue;
    if (ev.type === 'yellow') acc.yellowCards += 1;
    else if (ev.type === 'second_yellow') acc.secondYellowCards += 1;
    else if (ev.type === 'red') acc.redCards += 1;
  }

  const hasCards = input.resultDetailLevel === 'full_with_cards';
  const sorted = sortAccumulatorsWithTiebreakers(
    Array.from(accByClubId.values()),
    input.tiebreakers,
    hasCards,
    input.stageId,
    relevantMatches,
    input.pointsWin,
    input.pointsDraw,
    input.pointsLoss,
  );

  return sorted.map((acc, idx) => {
    const totals = getEffectiveTotals(acc);
    const existingId = input.existingStandingIdByClubId?.get(acc.clubId);
    const existingVersion = input.existingVersionByClubId?.get(acc.clubId);
    const previousRank = input.previousRankByClubId?.get(acc.clubId) ?? null;

    return new StageStanding(
      {
        federationId: input.federationId,
        seasonId: input.seasonId,
        competitionId: input.competitionId,
        stageId: input.stageId,
        groupId: input.groupId,
        clubId: acc.clubId,
        position: idx + 1,
        previousRank,
        played: totals.played,
        won: totals.won,
        drawn: totals.drawn,
        lost: totals.lost,
        goalsFor: totals.goalsFor,
        goalsAgainst: totals.goalsAgainst,
        goalDifference: totals.goalDifference,
        points: totals.points,
        pointsDeduction: acc.pointsDeduction,
        yellowCards: acc.yellowCards,
        secondYellowCards: acc.secondYellowCards,
        redCards: acc.redCards,
        form: acc.overallForm.slice(-5),
        homePlayed: acc.homePlayed,
        homeWon: acc.homeWon,
        homeDrawn: acc.homeDrawn,
        homeLost: acc.homeLost,
        homeGoalsFor: acc.homeGoalsFor,
        homeGoalsAgainst: acc.homeGoalsAgainst,
        homePoints: acc.homePoints,
        homeForm: acc.homeForm.slice(-5),
        awayPlayed: acc.awayPlayed,
        awayWon: acc.awayWon,
        awayDrawn: acc.awayDrawn,
        awayLost: acc.awayLost,
        awayGoalsFor: acc.awayGoalsFor,
        awayGoalsAgainst: acc.awayGoalsAgainst,
        awayPoints: acc.awayPoints,
        awayForm: acc.awayForm.slice(-5),
        version: existingVersion !== undefined ? existingVersion + 1 : 1,
        createdAt: input.now,
        updatedAt: input.now,
      },
      existingId ?? input.generateId(),
    );
  });
}

export interface CompetitionZoneDto {
  readonly id: string;
  readonly kind: ContractCompetitionZoneKind;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly fromPosition: number;
  readonly toPosition: number;
  readonly color: string;
  readonly targetCompetitionId: string | null;
  readonly targetCompetitionName: string | null;
}

/**
 * Regra: CMP-ZON-01, CMP-FMT-01, A17-02, A17-D3 — Projeta as zonas oficiais estritamente
 * das regras persistidas (zero playoffs, zero rebaixamento em liga única, múltiplas zonas simultâneas).
 */
export function computeCompetitionZones(params: {
  readonly competition: Competition;
  readonly stages: readonly CompetitionStage[];
  readonly allSeasonCompetitions: ReadonlyArray<{
    readonly competition: Competition;
    readonly qualificationRules: readonly CompetitionQualificationRule[];
  }>;
}): CompetitionZoneDto[] {
  const { competition, stages, allSeasonCompetitions } = params;
  const zones: CompetitionZoneDto[] = [];
  const compById = new Map(
    allSeasonCompetitions.map((entry) => [
      entry.competition.id,
      entry.competition,
    ]),
  );

  if (competition.kind === 'league') {
    const stage1 = stages.find((s) => s.order === 1);
    const knockoutStage = stages.find((s) => s.type === 'KNOCKOUT');

    if (competition.format === 'points_knockout' && knockoutStage) {
      const qualifiers =
        typeof knockoutStage.config['qualifiersCount'] === 'number'
          ? knockoutStage.config['qualifiersCount']
          : typeof stage1?.config['advancementRule'] === 'object' &&
              stage1.config['advancementRule'] !== null &&
              typeof (
                stage1.config['advancementRule'] as Record<string, unknown>
              )['qualifiersCount'] === 'number'
            ? ((stage1.config['advancementRule'] as Record<string, unknown>)[
                'qualifiersCount'
              ] as number)
            : 0;
      if (qualifiers > 0) {
        zones.push({
          id: `zone-knockout-${competition.id}`,
          kind: 'knockout',
          label: 'Mata-Mata Final',
          shortLabel: `G${qualifiers}`,
          description: `Classifica os ${qualifiers} melhores para o Mata-Mata Final.`,
          fromPosition: 1,
          toPosition: qualifiers,
          color: competition.color,
          targetCompetitionId: competition.id,
          targetCompetitionName: `${competition.name} (Mata-Mata Final)`,
        });
      }
    }

    if (
      competition.promotionSlots > 0 &&
      (competition.divisionLevel ?? 1) > 1
    ) {
      const target = competition.promotionDestinationId
        ? compById.get(competition.promotionDestinationId)
        : undefined;
      zones.push({
        id: `zone-promotion-${competition.id}`,
        kind: 'promotion',
        label: target ? `Acesso • ${target.name}` : 'Acesso Direto',
        shortLabel: 'ACESSO',
        description: target
          ? `Acesso direto para ${target.name}.`
          : 'Acesso direto para a divisão superior.',
        fromPosition: 1,
        toPosition: competition.promotionSlots,
        color: target?.color ?? '#22c55e',
        targetCompetitionId: target?.id ?? competition.promotionDestinationId,
        targetCompetitionName: target?.name ?? null,
      });
    }

    // Regras de copas não-puladas apontando para esta liga (league_positions)
    for (const entry of allSeasonCompetitions) {
      const targetCup = entry.competition;
      if (targetCup.kind !== 'cup' || targetCup.status === 'skipped') {
        continue;
      }
      for (const rule of entry.qualificationRules) {
        if (
          rule.sourceType !== 'league_positions' ||
          rule.sourceCompetitionId !== competition.id
        ) {
          continue;
        }
        const fromPos = rule.positionFrom;
        const toPos = rule.positionFrom + rule.slotsCount - 1;
        const isBye = rule.entryStage === 'knockout_bye';
        zones.push({
          id: `zone-cup-${rule.id}`,
          kind: isBye ? 'cup_bye' : 'cup_initial',
          label: isBye
            ? `${targetCup.name} (Fase Eliminatória)`
            : targetCup.name,
          shortLabel: isBye ? `${targetCup.acronym} BYE` : targetCup.acronym,
          description: isBye
            ? `Vaga direta na fase eliminatória de ${targetCup.name}.`
            : `Classificação para ${targetCup.name}.`,
          fromPosition: fromPos,
          toPosition: toPos,
          color: targetCup.color,
          targetCompetitionId: targetCup.id,
          targetCompetitionName: targetCup.name,
        });
      }
    }

    const maxDivisionLevel = allSeasonCompetitions.reduce((max, entry) => {
      if (entry.competition.kind !== 'league') return max;
      return Math.max(max, entry.competition.divisionLevel ?? 1);
    }, competition.divisionLevel ?? 1);

    if (
      competition.relegationSlots > 0 &&
      (competition.divisionLevel ?? 1) < maxDivisionLevel
    ) {
      const target = competition.relegationDestinationId
        ? compById.get(competition.relegationDestinationId)
        : undefined;
      const fromPos = Math.max(
        1,
        competition.clubsCount - competition.relegationSlots + 1,
      );
      zones.push({
        id: `zone-relegation-${competition.id}`,
        kind: 'relegation',
        label: target ? `Rebaixamento • ${target.name}` : 'Rebaixamento Direto',
        shortLabel: `Z${competition.relegationSlots}`,
        description: target
          ? `Rebaixamento direto para ${target.name}.`
          : 'Rebaixamento direto para a divisão inferior.',
        fromPosition: fromPos,
        toPosition: competition.clubsCount,
        color: '#ef4444',
        targetCompetitionId: target?.id ?? competition.relegationDestinationId,
        targetCompetitionName: target?.name ?? null,
      });
    }
  } else {
    // Copas com Stage 1 classificatória (GROUP_STAGE ou LEAGUE) — zero repescagem fictícia!
    const stage1 = stages.find((s) => s.order === 1);
    if (stage1?.type === 'GROUP_STAGE') {
      const advancePerGroup =
        typeof stage1.config['advancePerGroup'] === 'number'
          ? stage1.config['advancePerGroup']
          : 0;
      if (advancePerGroup > 0) {
        zones.push({
          id: `zone-cup-advance-${competition.id}`,
          kind: 'cup_advance',
          label: 'Classifica ao Mata-Mata',
          shortLabel: 'CLASS.',
          description: `Os ${advancePerGroup} primeiros de cada grupo avançam à Fase Eliminatória.`,
          fromPosition: 1,
          toPosition: advancePerGroup,
          color: competition.color,
          targetCompetitionId: competition.id,
          targetCompetitionName: `${competition.name} (Fase Eliminatória)`,
        });
      }
    } else if (stage1?.type === 'LEAGUE') {
      const adv = stage1.config['advancementRule'];
      const qualifiers =
        typeof adv === 'object' &&
        adv !== null &&
        typeof (adv as Record<string, unknown>)['qualifiersCount'] === 'number'
          ? ((adv as Record<string, unknown>)['qualifiersCount'] as number)
          : 0;
      if (qualifiers > 0) {
        zones.push({
          id: `zone-cup-advance-${competition.id}`,
          kind: 'cup_advance',
          label: 'Classifica ao Mata-Mata',
          shortLabel: `G${qualifiers}`,
          description: `Os ${qualifiers} melhores da Fase de Liga avançam à Fase Eliminatória.`,
          fromPosition: 1,
          toPosition: qualifiers,
          color: competition.color,
          targetCompetitionId: competition.id,
          targetCompetitionName: `${competition.name} (Fase Eliminatória)`,
        });
      }
    }
  }

  return zones.sort((a, b) => {
    const precDiff =
      COMPETITION_ZONE_PRECEDENCE[a.kind] - COMPETITION_ZONE_PRECEDENCE[b.kind];
    if (precDiff !== 0) return precDiff;
    if (a.fromPosition !== b.fromPosition)
      return a.fromPosition - b.fromPosition;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Regra: CMP-ZON-01 (A17-D3) — Retorna todas as zonas acumuladas para uma posição
 * ordenadas pela precedência oficial (`primaryZone = zones[0]`).
 */
export function resolveZonesForPosition(
  zones: readonly CompetitionZoneDto[],
  position: number,
): {
  readonly zones: CompetitionZoneDto[];
  readonly primaryZone: CompetitionZoneDto | null;
} {
  const matched = zones.filter(
    (z) => position >= z.fromPosition && position <= z.toPosition,
  );
  return {
    zones: matched,
    primaryZone: matched[0] ?? null,
  };
}

export interface ScopedStandingMetrics {
  readonly clubId: string;
  readonly officialPosition: number;
  readonly scopePosition: number;
  readonly previousRank: number | null;
  readonly positionDelta: number;
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly goalDifference: number;
  readonly points: number;
  readonly pointsDeduction: number;
  readonly winRate: number | null;
  readonly form: readonly StandingFormOutcome[];
  readonly yellowCards: number;
  readonly secondYellowCards: number;
  readonly redCards: number;
  readonly zones: readonly CompetitionZoneDto[];
  readonly primaryZone: CompetitionZoneDto | null;
  readonly isOfficialLeader: boolean;
}

/**
 * Regra: CMP-ZON-01, CMP-PTS-01, A17-04, A17-10 — Projeta tabela no recorte
 * `overall | home | away`:
 * - `winRate` sempre calculado sobre `pointsWin` real da competição (nunca `3` hardcoded);
 * - Em `home` e `away`, `zones = []`, `primaryZone = null` e `isOfficialLeader = false`!
 */
export function buildScopedStandingRows(params: {
  readonly standings: readonly StageStanding[];
  readonly scope: ContractTableScopeFilter;
  readonly zones: readonly CompetitionZoneDto[];
  readonly pointsWin: number;
}): ScopedStandingMetrics[] {
  const maxPointsPerMatch = Math.max(1, params.pointsWin);

  if (params.scope === 'overall') {
    const sorted = [...params.standings].sort(
      (a, b) => a.position - b.position,
    );
    return sorted.map((row) => {
      const { zones, primaryZone } = resolveZonesForPosition(
        params.zones,
        row.position,
      );
      const winRate =
        row.played > 0
          ? Math.max(
              0,
              Math.round((row.points / (row.played * maxPointsPerMatch)) * 100),
            )
          : null;
      return {
        clubId: row.clubId,
        officialPosition: row.position,
        scopePosition: row.position,
        previousRank: row.previousRank,
        positionDelta:
          row.previousRank !== null ? row.previousRank - row.position : 0,
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        goalDifference: row.goalDifference,
        points: row.points,
        pointsDeduction: row.pointsDeduction,
        winRate,
        form: row.form,
        yellowCards: row.yellowCards,
        secondYellowCards: row.secondYellowCards,
        redCards: row.redCards,
        zones,
        primaryZone,
        isOfficialLeader: row.position === 1 && row.played > 0,
      };
    });
  }

  const isHome = params.scope === 'home';
  const projected = params.standings.map((row) => {
    const played = isHome ? row.homePlayed : row.awayPlayed;
    const won = isHome ? row.homeWon : row.awayWon;
    const drawn = isHome ? row.homeDrawn : row.awayDrawn;
    const lost = isHome ? row.homeLost : row.awayLost;
    const goalsFor = isHome ? row.homeGoalsFor : row.awayGoalsFor;
    const goalsAgainst = isHome ? row.homeGoalsAgainst : row.awayGoalsAgainst;
    const points = isHome ? row.homePoints : row.awayPoints;
    const goalDifference = goalsFor - goalsAgainst;
    const form = isHome ? row.homeForm : row.awayForm;
    const winRate =
      played > 0
        ? Math.max(0, Math.round((points / (played * maxPointsPerMatch)) * 100))
        : null;

    return {
      row,
      played,
      won,
      drawn,
      lost,
      goalsFor,
      goalsAgainst,
      goalDifference,
      points,
      form,
      winRate,
    };
  });

  projected.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.won !== b.won) return b.won - a.won;
    if (a.goalDifference !== b.goalDifference) {
      return b.goalDifference - a.goalDifference;
    }
    if (a.goalsFor !== b.goalsFor) return b.goalsFor - a.goalsFor;
    return a.row.position - b.row.position;
  });

  // Regra: A17-10 — recortes analíticos home/away NUNCA exibem zonas oficiais nem coroa de líder
  return projected.map((item, idx) => ({
    clubId: item.row.clubId,
    officialPosition: item.row.position,
    scopePosition: idx + 1,
    previousRank: null,
    positionDelta: 0,
    played: item.played,
    won: item.won,
    drawn: item.drawn,
    lost: item.lost,
    goalsFor: item.goalsFor,
    goalsAgainst: item.goalsAgainst,
    goalDifference: item.goalDifference,
    points: item.points,
    pointsDeduction: 0,
    winRate: item.winRate,
    form: item.form,
    yellowCards: item.row.yellowCards,
    secondYellowCards: item.row.secondYellowCards,
    redCards: item.row.redCards,
    zones: [],
    primaryZone: null,
    isOfficialLeader: false,
  }));
}
