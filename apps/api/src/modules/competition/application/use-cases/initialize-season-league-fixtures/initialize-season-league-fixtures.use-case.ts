import { Injectable } from '@nestjs/common';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionRound } from 'src/modules/competition/domain/entities/competition-round.entity';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionStandingsRepository,
  CreateScheduledMatchRecord,
} from 'src/modules/competition/domain/repositories/competition-standings.repository';
import {
  computeStageRoundTimelines,
  generateRoundRobinSchedule,
} from 'src/modules/competition/domain/services/fixture-generator.service';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { extractCompetitionStageRules } from '../../services/competition-config-reader';

export interface InitializeSeasonLeagueFixturesClubInput {
  readonly clubId: string;
  readonly divisionCompetitionId: string | null;
}

export interface InitializeSeasonLeagueFixturesRequest {
  readonly federationId: string;
  readonly seasonId: string;
  readonly clubs: readonly InitializeSeasonLeagueFixturesClubInput[];
  readonly createdAt: Date;
}

export interface InitializeSeasonLeagueFixturesResult {
  readonly leaguesInitialized: number;
  readonly roundsCreated: number;
  readonly matchesCreated: number;
}

/**
 * Regra: CMP-CAL-01, CMP-FMT-01, CMP-STG-01, CMP-STG-02, T02-03
 * Gera automaticamente a grade Berger, rodadas (`pending`), participantes (`division_member`)
 * e classificação inicial zerada (`StageStanding`) para todas as ligas da temporada.
 * Idempotente: ignora ligas que já possuem partidas geradas na Stage 1.
 */
@Injectable()
export class InitializeSeasonLeagueFixturesUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly random: Random,
  ) {}

  async execute(
    request: InitializeSeasonLeagueFixturesRequest,
  ): Promise<InitializeSeasonLeagueFixturesResult> {
    const competitions = await this.competitionRepository.findManyBySeason(
      request.federationId,
      request.seasonId,
    );

    const clubIdsByDivisionId = new Map<string, string[]>();
    for (const item of request.clubs) {
      if (!item.divisionCompetitionId) continue;
      const list = clubIdsByDivisionId.get(item.divisionCompetitionId) ?? [];
      if (!list.includes(item.clubId)) {
        list.push(item.clubId);
      }
      clubIdsByDivisionId.set(item.divisionCompetitionId, list);
    }

    let leaguesInitialized = 0;
    let roundsCreated = 0;
    let matchesCreated = 0;

    for (const entry of competitions) {
      const comp = entry.competition;
      if (comp.kind !== 'league' || comp.status === 'skipped') {
        continue;
      }

      const rules = extractCompetitionStageRules(comp, entry.stages);
      const stage1 = rules.stage1;
      if (!stage1 || stage1.type !== 'LEAGUE') {
        continue;
      }

      const divisionClubIds = clubIdsByDivisionId.get(comp.id) ?? [];
      if (divisionClubIds.length < 2) {
        continue;
      }

      // Idempotência: se a grade da Stage 1 já foi gerada, não duplica
      const existingMatchesCount =
        await this.standingsRepository.countMatchesByStage(
          request.federationId,
          stage1.id,
        );
      if (existingMatchesCount > 0) {
        continue;
      }

      const schedule = generateRoundRobinSchedule({
        clubIds: divisionClubIds,
        matchFormat: rules.matchFormat,
        alternateHomeAway: rules.alternateHomeAway,
      });

      const timelines = computeStageRoundTimelines({
        totalRounds: schedule.totalRounds,
        scheduleConfig: comp.scheduleConfig,
        startedAt: null,
      });

      const rounds: CompetitionRound[] = timelines.map(
        (tl) =>
          new CompetitionRound(
            {
              federationId: request.federationId,
              seasonId: request.seasonId,
              competitionId: comp.id,
              stageId: stage1.id,
              roundNumber: tl.roundNumber,
              label: `Rodada ${tl.roundNumber}`,
              opensAt: tl.opensAt,
              closesAt: tl.closesAt,
              graceEndsAt: tl.graceEndsAt,
              status: tl.status,
              createdAt: request.createdAt,
              updatedAt: request.createdAt,
            },
            this.random.uuid(),
          ),
      );
      const roundByNumber = new Map(rounds.map((r) => [r.roundNumber, r]));

      const matches: CreateScheduledMatchRecord[] = schedule.matches.map(
        (fixture) => ({
          id: this.random.uuid(),
          federationId: request.federationId,
          seasonId: request.seasonId,
          competitionId: comp.id,
          stageId: stage1.id,
          competitionRoundId:
            roundByNumber.get(fixture.roundNumber)?.id ?? null,
          groupId: null,
          knockoutTieId: null,
          legNumber: null,
          roundNumber: fixture.roundNumber,
          homeClubId: fixture.homeClubId,
          awayClubId: fixture.awayClubId,
          createdAt: request.createdAt,
        }),
      );

      const participants: CompetitionParticipant[] = divisionClubIds.map(
        (clubId, idx) =>
          new CompetitionParticipant(
            {
              federationId: request.federationId,
              seasonId: request.seasonId,
              competitionId: comp.id,
              clubId,
              originType: 'division_member',
              manualOrder: idx + 1,
              entryStage: 'initial',
              confirmedAt: request.createdAt,
              createdAt: request.createdAt,
              updatedAt: request.createdAt,
            },
            this.random.uuid(),
          ),
      );

      const initialStandings: StageStanding[] = divisionClubIds.map(
        (clubId, idx) =>
          new StageStanding(
            {
              federationId: request.federationId,
              seasonId: request.seasonId,
              competitionId: comp.id,
              stageId: stage1.id,
              groupId: null,
              clubId,
              position: idx + 1,
              createdAt: request.createdAt,
              updatedAt: request.createdAt,
            },
            this.random.uuid(),
          ),
      );

      await this.standingsRepository.replaceAllCompetitionParticipants(
        request.federationId,
        comp.id,
        participants,
      );
      await this.standingsRepository.upsertManyStandings(initialStandings);
      await this.standingsRepository.createManyRounds(rounds);
      await this.standingsRepository.createManyScheduledMatches(matches);

      leaguesInitialized += 1;
      roundsCreated += rounds.length;
      matchesCreated += matches.length;
    }

    return {
      leaguesInitialized,
      roundsCreated,
      matchesCreated,
    };
  }
}
