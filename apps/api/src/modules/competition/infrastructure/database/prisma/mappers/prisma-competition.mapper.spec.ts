import {
  Competition as PrismaCompetition,
  CompetitionQualificationRule as PrismaQualificationRule,
  CompetitionSeries as PrismaCompetitionSeries,
  CompetitionStage as PrismaCompetitionStage,
} from '@repo/database';
import { CompetitionQualificationRule } from 'src/modules/competition/domain/entities/competition-qualification-rule.entity';
import { CompetitionSeries } from 'src/modules/competition/domain/entities/competition-series.entity';
import { CompetitionStage } from 'src/modules/competition/domain/entities/competition-stage.entity';
import { Competition } from 'src/modules/competition/domain/entities/competition.entity';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { PrismaCompetitionMapper } from './prisma-competition.mapper';

describe('PrismaCompetitionMapper', () => {
  const now = new Date('2026-12-07T00:00:00.000Z');

  it('CMP-SER-01: realiza round-trip para CompetitionSeries, Competition, CompetitionStage e CompetitionQualificationRule', () => {
    const series = new CompetitionSeries(
      {
        federationId: 'fed-1',
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
        trophyName: 'Taça Série A',
        createdAt: now,
        updatedAt: now,
      },
      'series-1',
    );
    const seriesDomain = PrismaCompetitionMapper.toSeriesDomain(
      PrismaCompetitionMapper.toSeriesPersistence(
        series,
      ) as unknown as PrismaCompetitionSeries,
    );
    expect(seriesDomain.id).toBe('series-1');
    expect(seriesDomain.trophyName).toBe('Taça Série A');

    const comp = new Competition(
      {
        federationId: 'fed-1',
        seasonId: 'season-1',
        seriesId: 'series-1',
        sourceClientId: 'league-serie-a',
        kind: 'league',
        name: 'Série A',
        acronym: 'SAE',
        color: '#9cff93',
        divisionLevel: 1,
        clubsCount: 16,
        format: 'points',
        scheduleConfig: { roundDurationDays: 7 },
        createdAt: now,
        updatedAt: now,
      },
      'comp-1',
    );
    const compPersisted =
      PrismaCompetitionMapper.toCompetitionPersistence(comp);
    const compDomain = PrismaCompetitionMapper.toCompetitionDomain(
      compPersisted as unknown as PrismaCompetition,
    );
    expect(compDomain.id).toBe('comp-1');
    expect(compDomain.seriesId).toBe('series-1');
    expect(compDomain.sourceClientId).toBe('league-serie-a');

    const stage = new CompetitionStage(
      {
        federationId: 'fed-1',
        competitionId: 'comp-1',
        order: 1,
        name: 'Pontos Corridos',
        type: 'LEAGUE',
        config: { pointsWin: 3 },
        createdAt: now,
        updatedAt: now,
      },
      'stage-1',
    );
    const stageDomain = PrismaCompetitionMapper.toStageDomain(
      PrismaCompetitionMapper.toStagePersistence(
        stage,
      ) as unknown as PrismaCompetitionStage,
    );
    expect(stageDomain.type).toBe('LEAGUE');

    const rule = new CompetitionQualificationRule(
      {
        federationId: 'fed-1',
        targetCompetitionId: 'cup-1',
        sourceCompetitionId: 'comp-1',
        sourceSeriesId: 'series-1',
        sourceType: 'league_positions',
        positionFrom: 1,
        slotsCount: 8,
        entryStage: 'initial',
        targetStageOrder: 1,
        createdAt: now,
      },
      'rule-1',
    );
    const ruleDomain = PrismaCompetitionMapper.toQualificationRuleDomain(
      PrismaCompetitionMapper.toQualificationRulePersistence(
        rule,
      ) as unknown as PrismaQualificationRule,
    );
    expect(ruleDomain.slotsCount).toBe(8);
    expect(ruleDomain.sourceSeriesId).toBe('series-1');
  });

  it('rejeita enums ou JSON corrompidos', () => {
    const rawComp: PrismaCompetition = {
      id: 'c1',
      federationId: 'f1',
      seasonId: 's1',
      seriesId: 'series-1',
      sourceClientId: null,
      kind: 'bad',
      category: null,
      name: 'X',
      acronym: 'XX',
      color: '#fff',
      divisionLevel: 1,
      clubsCount: 4,
      format: 'points',
      scheduleConfig: {},
      promotionSlots: 0,
      relegationSlots: 0,
      promotionPlayoffSlots: 0,
      relegationPlayoffSlots: 0,
      promotionDestinationId: null,
      relegationDestinationId: null,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    expect(() => PrismaCompetitionMapper.toCompetitionDomain(rawComp)).toThrow(
      DomainError,
    );
  });
});
