import { Injectable } from '@nestjs/common';
import { DashboardClubStandingSnapshotDto } from 'src/modules/competition/application/dtos/standings-response.dto';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { buildFinishedOriginMaps } from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { resolveCupQualification } from 'src/modules/competition/domain/services/qualification-resolver.service';

export interface SeasonDashboardStandingsResult {
  /** Posição e desempenho reais de cada clube na Stage 1 (`LEAGUE`) da sua divisão quando ativa/encerrada. */
  readonly standingByClubId: Map<string, DashboardClubStandingSnapshotDto>;
  /** Quantidade de copas pendentes que aguardam definição manual ou sorteio administrativo (`CMP-QLF-02`). */
  readonly pendingCupParticipantsCount: number;
}

/**
 * Regra: PLT-TEN-01, CMP-QLF-01, CMP-QLF-02, A17-12, A06-07 — Expõe snapshot leve de classificação
 * das ligas e contagem exata de pendências de copas para o Dashboard (`/federations/:id/dashboard`),
 * usando a mesma função pura `resolveCupQualification` de `/standings` (zero falso-positivo em regras mistas).
 */
@Injectable()
export class GetSeasonDashboardStandingsUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
  ) {}

  async execute(params: {
    federationId: string;
    seasonId: string;
    seasonStatus: string;
  }): Promise<SeasonDashboardStandingsResult> {
    const standingByClubId = new Map<
      string,
      DashboardClubStandingSnapshotDto
    >();

    if (params.seasonStatus === 'draft') {
      return { standingByClubId, pendingCupParticipantsCount: 0 };
    }

    const [competitions, standings, participants] = await Promise.all([
      this.competitionRepository.findManyBySeason(
        params.federationId,
        params.seasonId,
      ),
      this.standingsRepository.findStandingsBySeason(
        params.federationId,
        params.seasonId,
      ),
      this.standingsRepository.findParticipantsBySeason(
        params.federationId,
        params.seasonId,
      ),
    ]);

    const activeLeagueStageIds = new Set<string>();
    const pendingCups = competitions.filter(
      (entry) =>
        entry.competition.kind === 'cup' &&
        entry.competition.status === 'pending' &&
        params.seasonStatus !== 'finished',
    );

    for (const entry of competitions) {
      const comp = entry.competition;
      if (
        comp.kind === 'league' &&
        (comp.status === 'active' || comp.status === 'finished')
      ) {
        const stage1 = entry.stages.find((s) => s.order === 1);
        if (stage1) {
          activeLeagueStageIds.add(stage1.id);
        }
      }
    }

    let pendingCupParticipantsCount = 0;

    if (pendingCups.length > 0) {
      const [seasons, seasonClubs, currentFinalTies] = await Promise.all([
        this.federationReadPort.listSeasonsByFederation(params.federationId),
        this.federationReadPort.listSeasonClubs(
          params.federationId,
          params.seasonId,
        ),
        this.standingsRepository.findFinalTiesBySeason(
          params.federationId,
          params.seasonId,
        ),
      ]);

      const currentSeason = seasons.find((s) => s.id === params.seasonId);
      const previousSeason = currentSeason
        ? seasons.find((s) => s.number === currentSeason.number - 1)
        : undefined;

      const [prevCompetitions, prevStandings, prevFinalTies] = previousSeason
        ? await Promise.all([
            this.competitionRepository.findManyBySeason(
              params.federationId,
              previousSeason.id,
            ),
            this.standingsRepository.findStandingsBySeason(
              params.federationId,
              previousSeason.id,
            ),
            this.standingsRepository.findFinalTiesBySeason(
              params.federationId,
              previousSeason.id,
            ),
          ])
        : [undefined, undefined, undefined];

      const clubIdsByDivision = new Map<string, string[]>();
      for (const club of seasonClubs) {
        if (!club.divisionCompetitionId) continue;
        const list = clubIdsByDivision.get(club.divisionCompetitionId) ?? [];
        list.push(club.id);
        clubIdsByDivision.set(club.divisionCompetitionId, list);
      }

      const participantsByCompId = new Map<string, CompetitionParticipant[]>();
      for (const p of participants) {
        const list = participantsByCompId.get(p.competitionId) ?? [];
        list.push(p);
        participantsByCompId.set(p.competitionId, list);
      }

      const originMaps = buildFinishedOriginMaps({
        currentCompetitions: competitions,
        currentStandings: standings,
        currentFinalTies,
        previousCompetitions: prevCompetitions,
        previousStandings: prevStandings,
        previousFinalTies: prevFinalTies,
      });

      const allSeasonClubIds = seasonClubs.map((c) => c.id);
      for (const entry of pendingCups) {
        const resolution = resolveCupQualification({
          competition: entry.competition,
          qualificationRules: entry.qualificationRules,
          allSeasonClubIds,
          clubIdsByDivisionCompetitionId: clubIdsByDivision,
          ...originMaps,
          existingParticipants:
            participantsByCompId.get(entry.competition.id) ?? [],
        });
        if (resolution.needsManualSelection || resolution.needsRandomDraw) {
          pendingCupParticipantsCount += 1;
        }
      }
    }

    for (const row of standings) {
      if (!activeLeagueStageIds.has(row.stageId) || row.groupId !== null) {
        continue;
      }
      standingByClubId.set(row.clubId, {
        position: row.position,
        played: row.played,
        points: row.points,
        wins: row.won,
        draws: row.drawn,
        losses: row.lost,
      });
    }

    return { standingByClubId, pendingCupParticipantsCount };
  }
}
