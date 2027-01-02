import { Injectable } from '@nestjs/common';
import { extractMatchReportingPublicSummary } from '@repo/contracts';
import {
  CompetitionNotFoundError,
  CompetitionStageNotReadyError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { extractCompetitionStageRules } from 'src/modules/competition/application/services/competition-config-reader';
import { StageStanding } from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { computeStageStandings } from 'src/modules/competition/domain/services/standings-calculator.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface RecalculateStageStandingsRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly stageId: string;
}

/**
 * Regra: CMP-PTS-01, CMP-STG-01, FIN-CAP-01, T04-05
 * Recalcula e persiste a classificação completa (`StageStanding`) de uma stage
 * `LEAGUE` ou `GROUP_STAGE` a partir das partidas confirmadas e eventos de cartões.
 * Exportado pelo `CompetitionModule` para consumo por `modules/match` na Fase 5 (`8C-1`).
 */
@Injectable()
export class RecalculateStageStandingsUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
    private readonly transactionManager: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: RecalculateStageStandingsRequest,
  ): Promise<StageStanding[]> {
    const target = await this.competitionRepository.findById(
      request.federationId,
      request.competitionId,
    );
    if (!target) {
      throw new CompetitionNotFoundError();
    }

    const stage = target.stages.find((s) => s.id === request.stageId);
    if (!stage || (stage.type !== 'LEAGUE' && stage.type !== 'GROUP_STAGE')) {
      throw new CompetitionStageNotReadyError(
        'Apenas stages LEAGUE ou GROUP_STAGE possuem classificação por pontos.',
      );
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === target.competition.seasonId);
    const matchReporting = extractMatchReportingPublicSummary(
      season?.operationsConfig,
    );
    const rules = extractCompetitionStageRules(
      target.competition,
      target.stages,
    );

    return this.transactionManager.execute(async () => {
      const [existingStandings, confirmedMatches, cardEvents, groups] =
        await Promise.all([
          this.standingsRepository.findStandingsByStage(
            request.federationId,
            stage.id,
          ),
          this.standingsRepository.findConfirmedMatchesByStage(
            request.federationId,
            stage.id,
          ),
          this.standingsRepository.findCardEventsByStage(
            request.federationId,
            stage.id,
          ),
          stage.type === 'GROUP_STAGE'
            ? this.standingsRepository.findGroupsByStage(
                request.federationId,
                stage.id,
              )
            : Promise.resolve([]),
        ]);

      const existingIdByClub = new Map(
        existingStandings.map((s) => [s.clubId, s.id]),
      );
      const existingVersionByClub = new Map(
        existingStandings.map((s) => [s.clubId, s.version]),
      );
      const previousRankByClub = new Map(
        existingStandings.map((s) => [s.clubId, s.position]),
      );
      const pointsDeductionByClub = new Map(
        existingStandings.map((s) => [s.clubId, s.pointsDeduction]),
      );
      const now = this.clock.now();

      const updatedStandings: StageStanding[] = [];

      if (stage.type === 'GROUP_STAGE') {
        for (const group of groups) {
          const groupClubIds = existingStandings
            .filter((s) => s.groupId === group.id)
            .map((s) => s.clubId);
          if (groupClubIds.length === 0) continue;

          const groupClubSet = new Set(groupClubIds);
          const computed = computeStageStandings({
            federationId: request.federationId,
            seasonId: target.competition.seasonId,
            competitionId: target.competition.id,
            stageId: stage.id,
            groupId: group.id,
            clubIds: groupClubIds,
            confirmedMatches,
            cardEvents: cardEvents.filter((ev) => groupClubSet.has(ev.clubId)),
            pointsWin: rules.pointsWin,
            pointsDraw: rules.pointsDraw,
            pointsLoss: rules.pointsLoss,
            tiebreakers: rules.tiebreakers,
            resultDetailLevel: matchReporting.resultDetailLevel,
            pointsDeductionByClubId: pointsDeductionByClub,
            previousRankByClubId: previousRankByClub,
            existingStandingIdByClubId: existingIdByClub,
            existingVersionByClubId: existingVersionByClub,
            now,
            generateId: () => this.random.uuid(),
          });
          updatedStandings.push(...computed);
        }
      } else {
        const leagueClubIds = existingStandings.map((s) => s.clubId);
        if (leagueClubIds.length > 0) {
          const computed = computeStageStandings({
            federationId: request.federationId,
            seasonId: target.competition.seasonId,
            competitionId: target.competition.id,
            stageId: stage.id,
            groupId: null,
            clubIds: leagueClubIds,
            confirmedMatches,
            cardEvents,
            pointsWin: rules.pointsWin,
            pointsDraw: rules.pointsDraw,
            pointsLoss: rules.pointsLoss,
            tiebreakers: rules.tiebreakers,
            resultDetailLevel: matchReporting.resultDetailLevel,
            pointsDeductionByClubId: pointsDeductionByClub,
            previousRankByClubId: previousRankByClub,
            existingStandingIdByClubId: existingIdByClub,
            existingVersionByClubId: existingVersionByClub,
            now,
            generateId: () => this.random.uuid(),
          });
          updatedStandings.push(...computed);
        }
      }

      if (updatedStandings.length > 0) {
        await this.standingsRepository.upsertManyStandings(updatedStandings);
      }

      return updatedStandings;
    });
  }
}
