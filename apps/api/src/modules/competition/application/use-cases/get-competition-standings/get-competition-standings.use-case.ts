import { Injectable } from '@nestjs/common';
import {
  extractSeasonOperationsPublicSummary,
  isPlayedMatchOutcome,
  resolveAvailableStandingRankings,
  type ContractTableScopeFilter,
} from '@repo/contracts';
import {
  CompetitionContingencyStatusDto,
  CompetitionParticipantItemDto,
  CompetitionRoundSummaryDto,
  CompetitionStandingsDetailResponseDto,
  CompetitionStandingsSummaryDto,
  CompetitionTrophyDto,
  CupGroupStandingDto,
  KnockoutLegMatchDto,
  KnockoutRoundDto,
  KnockoutTieDto,
  StandingsClubDto,
  StandingsRecentMatchDto,
  StandingTableRowDto,
} from 'src/modules/competition/application/dtos/standings-response.dto';
import {
  CompetitionFederationNotFoundError,
  CompetitionNotFoundError,
  CompetitionSeasonNotFoundError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import {
  CompetitionClubReadRecord,
  CompetitionFederationMetaRecord,
  CompetitionFederationReadPort,
  CompetitionSeasonRecord,
} from 'src/modules/competition/application/ports/competition-federation-read.port';
import {
  buildFinishedOriginMaps,
  extractCompetitionStageRules,
} from 'src/modules/competition/application/services/competition-config-reader';
import {
  StageStanding,
  type StandingFormOutcome,
} from 'src/modules/competition/domain/entities/stage-standing.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import {
  CompetitionMatchReadRecord,
  CompetitionStandingsRepository,
} from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { resolveCupQualification } from 'src/modules/competition/domain/services/qualification-resolver.service';
import { computeCompetitionRankings } from 'src/modules/competition/domain/services/rankings-calculator.service';
import {
  buildScopedStandingRows,
  computeCompetitionZones,
  type CompetitionZoneDto,
} from 'src/modules/competition/domain/services/standings-calculator.service';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsPreDrawnRoster,
  shouldMaskClubRoster,
} from 'src/shared/domain/federation/federation-visibility.policy';

export interface GetCompetitionStandingsRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly viewerRole: FederationMemberRole;
  readonly viewerClubId: string | null;
  readonly scope?: ContractTableScopeFilter;
  readonly stageId?: string;
}

function toStandingsClubDto(
  club: CompetitionClubReadRecord,
  params: {
    fed: CompetitionFederationMetaRecord;
    season: CompetitionSeasonRecord;
    viewerRole: FederationMemberRole;
    viewerClubId: string | null;
  },
): StandingsClubDto {
  // Regra: FED-MEM-02 (A17-08) — mascara averageOvr de clubes vagos em pre_deploy (nunca em finished)
  const isPreDrawnRoster =
    params.season.status !== 'finished'
      ? deriveIsPreDrawnRoster(params.season)
      : false;
  const maskRoster = shouldMaskClubRoster({
    hidePreDrawnRoster: params.fed.hidePreDrawnRoster,
    isPreDrawnRoster,
    assignmentMode: params.fed.assignmentMode,
    viewerRole: params.viewerRole,
    viewerClubId: params.viewerClubId,
    clubId: club.id,
    isOccupied: club.isOccupied,
  });

  return {
    id: club.id,
    name: club.name,
    abbreviation: club.abbreviation,
    logoUrl: club.logoUrl,
    primaryColor: club.primaryColor,
    divisionId: club.divisionCompetitionId,
    managerId: club.managerId,
    managerName: club.managerName,
    managerUsername: club.managerUsername,
    isOccupied: club.isOccupied,
    averageOvr: maskRoster ? null : club.averageOvr,
  };
}

function buildRecentMatchesForClub(params: {
  clubId: string;
  matches: readonly CompetitionMatchReadRecord[];
  clubById: ReadonlyMap<string, StandingsClubDto>;
  roundLabelById: ReadonlyMap<string, string>;
  filterSide: 'overall' | 'home' | 'away';
}): StandingsRecentMatchDto[] {
  const { clubId, matches, clubById, roundLabelById, filterSide } = params;
  const relevant = matches
    .filter((m) => {
      if (m.status !== 'confirmed' || m.outcomeKind === 'not_played') {
        return false;
      }
      if (filterSide === 'home') return m.homeClubId === clubId;
      if (filterSide === 'away') return m.awayClubId === clubId;
      return m.homeClubId === clubId || m.awayClubId === clubId;
    })
    .sort((a, b) => {
      const rA = a.roundNumber ?? Number.MAX_SAFE_INTEGER;
      const rB = b.roundNumber ?? Number.MAX_SAFE_INTEGER;
      if (rA !== rB) return rA - rB;
      const tA = a.confirmedAt?.getTime() ?? 0;
      const tB = b.confirmedAt?.getTime() ?? 0;
      if (tA !== tB) return tA - tB;
      return a.id.localeCompare(b.id);
    })
    .slice(-5);

  const club = clubById.get(clubId);
  return relevant.map((m) => {
    const isHome = m.homeClubId === clubId;
    const opponentId = isHome ? m.awayClubId : m.homeClubId;
    const opponent = clubById.get(opponentId);
    const clubScore = (isHome ? m.homeScore : m.awayScore) ?? 0;
    const opponentScore = (isHome ? m.awayScore : m.homeScore) ?? 0;
    let outcome: StandingFormOutcome = 'D';
    if (m.outcomeKind === 'wo_double') {
      outcome = 'L';
    } else if (clubScore > opponentScore) {
      outcome = 'W';
    } else if (clubScore < opponentScore) {
      outcome = 'L';
    }
    const roundLabel =
      (m.competitionRoundId
        ? roundLabelById.get(m.competitionRoundId)
        : undefined) ??
      (m.roundNumber !== null ? `Rodada ${m.roundNumber}` : 'Jogo');

    return {
      id: m.id,
      outcome,
      roundLabel,
      clubAbbreviation: club?.abbreviation ?? 'CLB',
      clubName: club?.name ?? 'Clube',
      opponentAbbreviation: opponent?.abbreviation ?? 'ADV',
      opponentName: opponent?.name ?? 'Adversário',
      clubScore,
      opponentScore,
      isHome,
      outcomeKind: m.outcomeKind,
    };
  });
}

function buildStandingTableRows(params: {
  standings: readonly StageStanding[];
  scope: ContractTableScopeFilter;
  zones: readonly CompetitionZoneDto[];
  pointsWin: number;
  clubById: ReadonlyMap<string, StandingsClubDto>;
  stageMatches: readonly CompetitionMatchReadRecord[];
  roundLabelById: ReadonlyMap<string, string>;
}): StandingTableRowDto[] {
  const {
    standings,
    scope,
    zones,
    pointsWin,
    clubById,
    stageMatches,
    roundLabelById,
  } = params;
  const maxPts = Math.max(1, pointsWin);
  const standingByClubId = new Map(standings.map((s) => [s.clubId, s]));
  const scoped = buildScopedStandingRows({
    standings,
    scope,
    zones,
    pointsWin,
  });

  const rows: StandingTableRowDto[] = [];
  for (const item of scoped) {
    const club = clubById.get(item.clubId);
    const raw = standingByClubId.get(item.clubId);
    if (!club || !raw) continue;

    const homeRecent = buildRecentMatchesForClub({
      clubId: club.id,
      matches: stageMatches,
      clubById,
      roundLabelById,
      filterSide: 'home',
    });
    const awayRecent = buildRecentMatchesForClub({
      clubId: club.id,
      matches: stageMatches,
      clubById,
      roundLabelById,
      filterSide: 'away',
    });
    const overallRecent = buildRecentMatchesForClub({
      clubId: club.id,
      matches: stageMatches,
      clubById,
      roundLabelById,
      filterSide: 'overall',
    });

    const recentMatches =
      scope === 'home'
        ? homeRecent
        : scope === 'away'
          ? awayRecent
          : overallRecent;

    rows.push({
      club,
      position: item.scopePosition,
      officialPosition: item.officialPosition,
      previousRank: item.previousRank,
      positionDelta: item.positionDelta,
      played: item.played,
      won: item.won,
      drawn: item.drawn,
      lost: item.lost,
      goalsFor: item.goalsFor,
      goalsAgainst: item.goalsAgainst,
      goalDifference: item.goalDifference,
      points: item.points,
      pointsDeduction: item.pointsDeduction,
      winRate: item.winRate,
      form: item.form,
      recentMatches,
      home: {
        played: raw.homePlayed,
        won: raw.homeWon,
        drawn: raw.homeDrawn,
        lost: raw.homeLost,
        goalsFor: raw.homeGoalsFor,
        goalsAgainst: raw.homeGoalsAgainst,
        goalDifference: raw.homeGoalsFor - raw.homeGoalsAgainst,
        points: raw.homePoints,
        winRate:
          raw.homePlayed > 0
            ? Math.round((raw.homePoints / (raw.homePlayed * maxPts)) * 100)
            : null,
        form: raw.homeForm,
        recentMatches: homeRecent,
      },
      away: {
        played: raw.awayPlayed,
        won: raw.awayWon,
        drawn: raw.awayDrawn,
        lost: raw.awayLost,
        goalsFor: raw.awayGoalsFor,
        goalsAgainst: raw.awayGoalsAgainst,
        goalDifference: raw.awayGoalsFor - raw.awayGoalsAgainst,
        points: raw.awayPoints,
        winRate:
          raw.awayPlayed > 0
            ? Math.round((raw.awayPoints / (raw.awayPlayed * maxPts)) * 100)
            : null,
        form: raw.awayForm,
        recentMatches: awayRecent,
      },
      yellowCards: item.yellowCards,
      secondYellowCards: item.secondYellowCards,
      redCards: item.redCards,
      zones: item.zones,
      primaryZone: item.primaryZone,
      isOfficialLeader: item.isOfficialLeader,
    });
  }

  return rows;
}

/**
 * Regra: PLT-TEN-01, CMP-FMT-01, CMP-ZON-01, CMP-PTS-01, CMP-QLF-01..03, FED-MEM-02, FIN-PRZ-01, GAM-TRF-01 (A17-01..16)
 * Retorna a visão detalhada de classificação/grupos/chaves/participantes/troféus + `topLeaders` de uma competição.
 */
@Injectable()
export class GetCompetitionStandingsUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
  ) {}

  async execute(
    request: GetCompetitionStandingsRequest,
  ): Promise<CompetitionStandingsDetailResponseDto> {
    const scope: ContractTableScopeFilter = request.scope ?? 'overall';
    const [fed, target] = await Promise.all([
      this.federationReadPort.findFederationMeta(request.federationId),
      this.competitionRepository.findById(
        request.federationId,
        request.competitionId,
      ),
    ]);

    if (!fed) {
      throw new CompetitionFederationNotFoundError();
    }
    if (!target) {
      throw new CompetitionNotFoundError();
    }

    const { competition, stages, qualificationRules } = target;
    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season) {
      throw new CompetitionSeasonNotFoundError();
    }

    const previousSeason = seasons.find((s) => s.number === season.number - 1);
    const rules = extractCompetitionStageRules(competition, stages);
    const ops = extractSeasonOperationsPublicSummary(
      season.operationsConfig,
      season.financesConfig,
    );
    const availability = resolveAvailableStandingRankings(
      ops.matchReporting.resultDetailLevel,
      ops.matchReporting.playerRatingsMode,
    );

    const [
      allSeries,
      allSeasonComps,
      seasonClubs,
      participants,
      compMatches,
      compEvents,
      compAppearances,
      activeSuspensions,
      compTrophies,
      seasonStandings,
      seasonFinalTies,
      prevComps,
      prevStandings,
      prevFinalTies,
    ] = await Promise.all([
      this.competitionRepository.findSeriesByFederation(request.federationId),
      this.competitionRepository.findManyBySeason(
        request.federationId,
        season.id,
      ),
      this.federationReadPort.listSeasonClubs(request.federationId, season.id, {
        isFinishedSeason: season.status === 'finished',
      }),
      this.standingsRepository.findParticipantsByCompetition(
        request.federationId,
        competition.id,
      ),
      this.standingsRepository.findMatchesByCompetition(
        request.federationId,
        competition.id,
      ),
      this.standingsRepository.findMatchEventsByCompetition(
        request.federationId,
        competition.id,
      ),
      this.standingsRepository.findAppearancesByCompetition(
        request.federationId,
        competition.id,
      ),
      this.standingsRepository.findActiveSuspensionsBySeason(
        request.federationId,
        season.id,
      ),
      this.standingsRepository.findTrophiesByCompetition(
        request.federationId,
        competition.id,
      ),
      this.standingsRepository.findStandingsBySeason(
        request.federationId,
        season.id,
      ),
      this.standingsRepository.findFinalTiesBySeason(
        request.federationId,
        season.id,
      ),
      previousSeason
        ? this.competitionRepository.findManyBySeason(
            request.federationId,
            previousSeason.id,
          )
        : Promise.resolve(undefined),
      previousSeason
        ? this.standingsRepository.findStandingsBySeason(
            request.federationId,
            previousSeason.id,
          )
        : Promise.resolve(undefined),
      previousSeason
        ? this.standingsRepository.findFinalTiesBySeason(
            request.federationId,
            previousSeason.id,
          )
        : Promise.resolve(undefined),
    ]);

    const series = allSeries.find((s) => s.id === competition.seriesId) ?? null;

    const clubDtos = seasonClubs.map((c) =>
      toStandingsClubDto(c, {
        fed,
        season,
        viewerRole: request.viewerRole,
        viewerClubId: request.viewerClubId,
      }),
    );
    const clubById = new Map(clubDtos.map((c) => [c.id, c]));

    const stage1 = rules.stage1;
    const koStage = rules.knockoutStage;

    const [
      stage1Groups,
      stage1StandingsRaw,
      stage1Rounds,
      koRoundsRaw,
      koTiesRaw,
      koCompRounds,
    ] = await Promise.all([
      stage1?.type === 'GROUP_STAGE'
        ? this.standingsRepository.findGroupsByStage(
            request.federationId,
            stage1.id,
          )
        : Promise.resolve([]),
      stage1 && (stage1.type === 'LEAGUE' || stage1.type === 'GROUP_STAGE')
        ? this.standingsRepository.findStandingsByStage(
            request.federationId,
            stage1.id,
          )
        : Promise.resolve([]),
      stage1
        ? this.standingsRepository.findRoundsByStage(
            request.federationId,
            stage1.id,
          )
        : Promise.resolve([]),
      koStage
        ? this.standingsRepository.findKnockoutRoundsByStage(
            request.federationId,
            koStage.id,
          )
        : Promise.resolve([]),
      koStage
        ? this.standingsRepository.findKnockoutTiesByStage(
            request.federationId,
            koStage.id,
          )
        : Promise.resolve([]),
      koStage && koStage.id !== stage1?.id
        ? this.standingsRepository.findRoundsByStage(
            request.federationId,
            koStage.id,
          )
        : Promise.resolve([]),
    ]);

    const allRounds = [...stage1Rounds, ...koCompRounds];
    const roundLabelById = new Map(allRounds.map((r) => [r.id, r.label]));

    // Se liga legada (pré-8B) ainda não tem StageStanding gravado, projeta linhas zeradas dos clubes da divisão
    let effectiveStage1Standings = stage1StandingsRaw;
    if (
      stage1?.type === 'LEAGUE' &&
      competition.kind === 'league' &&
      effectiveStage1Standings.length === 0
    ) {
      const divClubs = seasonClubs.filter(
        (c) => c.divisionCompetitionId === competition.id,
      );
      effectiveStage1Standings = divClubs.map(
        (club, idx) =>
          new StageStanding(
            {
              federationId: request.federationId,
              seasonId: season.id,
              competitionId: competition.id,
              stageId: stage1.id,
              groupId: null,
              clubId: club.id,
              position: idx + 1,
            },
            `virtual-${stage1.id}-${club.id}`,
          ),
      );
    }

    const zones = computeCompetitionZones({
      competition,
      stages,
      allSeasonCompetitions: allSeasonComps.map((entry) => ({
        competition: entry.competition,
        qualificationRules: entry.qualificationRules,
      })),
    });

    const stage1Matches = stage1
      ? compMatches.filter((m) => m.stageId === stage1.id)
      : [];

    let standingsRows: StandingTableRowDto[] = [];
    let overallStandingsRows: StandingTableRowDto[] = [];
    const groupsDto: CupGroupStandingDto[] = [];
    const overallGroupRows: StandingTableRowDto[] = [];

    if (stage1?.type === 'LEAGUE') {
      standingsRows = buildStandingTableRows({
        standings: effectiveStage1Standings,
        scope,
        zones,
        pointsWin: rules.pointsWin,
        clubById,
        stageMatches: stage1Matches,
        roundLabelById,
      });
      overallStandingsRows =
        scope === 'overall'
          ? standingsRows
          : buildStandingTableRows({
              standings: effectiveStage1Standings,
              scope: 'overall',
              zones,
              pointsWin: rules.pointsWin,
              clubById,
              stageMatches: stage1Matches,
              roundLabelById,
            });
    } else if (stage1?.type === 'GROUP_STAGE') {
      for (const group of stage1Groups) {
        const groupStandings = effectiveStage1Standings.filter(
          (s) => s.groupId === group.id,
        );
        const groupMatches = stage1Matches.filter(
          (m) => m.groupId === group.id,
        );
        const scopedRows = buildStandingTableRows({
          standings: groupStandings,
          scope,
          zones,
          pointsWin: rules.pointsWin,
          clubById,
          stageMatches: groupMatches,
          roundLabelById,
        });
        groupsDto.push({
          id: group.id,
          name: group.name,
          shortName: group.shortName,
          order: group.order,
          rows: scopedRows,
        });
        overallGroupRows.push(
          ...(scope === 'overall'
            ? scopedRows
            : buildStandingTableRows({
                standings: groupStandings,
                scope: 'overall',
                zones,
                pointsWin: rules.pointsWin,
                clubById,
                stageMatches: groupMatches,
                roundLabelById,
              })),
        );
      }
    }

    // Monta chave eliminatória completa (KnockoutRounds + Ties + Legs reais)
    const matchesByTieId = new Map<string, CompetitionMatchReadRecord[]>();
    for (const m of compMatches) {
      if (!m.knockoutTieId) continue;
      const list = matchesByTieId.get(m.knockoutTieId) ?? [];
      list.push(m);
      matchesByTieId.set(m.knockoutTieId, list);
    }

    const knockoutRoundsDto: KnockoutRoundDto[] = koRoundsRaw.map((round) => {
      const roundTies = koTiesRaw
        .filter((t) => t.roundId === round.id)
        .sort((a, b) => a.slotOrder - b.slotOrder);

      const tiesDto: KnockoutTieDto[] = roundTies.map((tie) => {
        const tieMatches = (matchesByTieId.get(tie.id) ?? []).sort(
          (a, b) => (a.legNumber ?? 1) - (b.legNumber ?? 1),
        );
        const expectedLegs: Array<1 | 2> =
          round.legsFormat === 'two_legs' && !tie.isBye ? [1, 2] : [1];
        const legs: KnockoutLegMatchDto[] = tie.isBye
          ? []
          : expectedLegs.map((legNum) => {
              const found = tieMatches.find((m) => m.legNumber === legNum);
              const label =
                round.legsFormat === 'two_legs'
                  ? legNum === 1
                    ? 'Ida'
                    : 'Volta'
                  : 'Jogo Único';
              if (!found) {
                return {
                  matchId: null,
                  legNumber: legNum,
                  label,
                  homeClubId:
                    legNum === 1 && round.legsFormat === 'two_legs'
                      ? tie.awayClubId
                      : tie.homeClubId,
                  awayClubId:
                    legNum === 1 && round.legsFormat === 'two_legs'
                      ? tie.homeClubId
                      : tie.awayClubId,
                  homeScore: null,
                  awayScore: null,
                  penaltiesHome: null,
                  penaltiesAway: null,
                  outcomeKind: null,
                  status: 'tbd',
                };
              }
              return {
                matchId: found.id,
                legNumber: legNum,
                label,
                homeClubId: found.homeClubId,
                awayClubId: found.awayClubId,
                homeScore: found.homeScore,
                awayScore: found.awayScore,
                penaltiesHome: found.penaltiesHome,
                penaltiesAway: found.penaltiesAway,
                outcomeKind: found.outcomeKind,
                status: found.status,
              };
            });

        return {
          id: tie.id,
          roundId: tie.roundId,
          roundName: round.name,
          tieCode: tie.tieCode,
          slotOrder: tie.slotOrder,
          status: tie.status,
          isBye: tie.isBye,
          homeClub: tie.homeClubId
            ? (clubById.get(tie.homeClubId) ?? null)
            : null,
          awayClub: tie.awayClubId
            ? (clubById.get(tie.awayClubId) ?? null)
            : null,
          homeSeedLabel: tie.homeSeedLabel,
          awaySeedLabel: tie.awaySeedLabel,
          legs,
          aggregateHome: tie.aggregateHome,
          aggregateAway: tie.aggregateAway,
          penaltiesHome: tie.penaltiesHome,
          penaltiesAway: tie.penaltiesAway,
          decidedBy: tie.decidedBy,
          winnerClubId: tie.winnerClubId,
          loserClubId: tie.loserClubId,
          nextTieId: tie.nextTieId,
          loserNextTieId: tie.loserNextTieId,
        };
      });

      return {
        id: round.id,
        name: round.name,
        shortName: round.shortName,
        roundOrder: round.roundOrder,
        roundType: round.roundType,
        legsFormat: round.legsFormat,
        isThirdPlace: round.isThirdPlace,
        ties: tiesDto,
      };
    });

    // Status de contingência CMP-QLF-02 para copas
    let contingency: CompetitionContingencyStatusDto | null = null;
    if (competition.kind === 'cup') {
      const clubIdsByDivision = new Map<string, string[]>();
      for (const club of seasonClubs) {
        if (!club.divisionCompetitionId) continue;
        const list = clubIdsByDivision.get(club.divisionCompetitionId) ?? [];
        list.push(club.id);
        clubIdsByDivision.set(club.divisionCompetitionId, list);
      }
      const originMaps = buildFinishedOriginMaps({
        currentCompetitions: allSeasonComps,
        currentStandings: seasonStandings,
        currentFinalTies: seasonFinalTies,
        previousCompetitions: prevComps,
        previousStandings: prevStandings,
        previousFinalTies: prevFinalTies,
      });
      const resolved = resolveCupQualification({
        competition,
        qualificationRules,
        allSeasonClubIds: seasonClubs.map((c) => c.id),
        clubIdsByDivisionCompetitionId: clubIdsByDivision,
        ...originMaps,
        existingParticipants: participants,
      });
      contingency = {
        missingOriginContingency: resolved.missingOriginContingency,
        hasPendingOrigins: resolved.hasPendingOrigins,
        pendingOriginReasons: resolved.pendingOriginReasons,
        totalSlots: resolved.totalSlots,
        resolvedCount: resolved.resolvedCount,
        missingManualInviteSlots: resolved.missingManualInviteSlots,
        missingContingencySlots: resolved.missingContingencySlots,
        missingInitialSlots: resolved.missingInitialSlots,
        missingByeSlots: resolved.missingByeSlots,
        needsManualSelection: resolved.needsManualSelection,
        needsRandomDraw: resolved.needsRandomDraw,
        canStart: resolved.canStart,
      };
    }

    // Calcula topLeaders enxuto (A17-16 — sem devolver 5 rankings completos no payload da tabela)
    const participatingClubIds = Array.from(
      new Set([
        ...participants.map((p) => p.clubId),
        ...effectiveStage1Standings.map((s) => s.clubId),
        ...compMatches.flatMap((m) => [m.homeClubId, m.awayClubId]),
      ]),
    );
    const [currentPlayers, primaryGkByClub] =
      participatingClubIds.length > 0 &&
      compMatches.some((m) => m.status === 'confirmed')
        ? await Promise.all([
            this.federationReadPort.listSeasonClubPlayers(
              request.federationId,
              season.id,
              participatingClubIds,
            ),
            this.federationReadPort.findPrimaryGoalkeeperIdsByClub(
              request.federationId,
              season.id,
              participatingClubIds,
            ),
          ])
        : [[], new Map<string, string>()];

    // Regra: FIN-PRZ-01 — inclui atletas dispensados/transferidos que registraram eventos/participações/MOTM nesta competição
    const knownPlayerIds = new Set(currentPlayers.map((p) => p.playerId));
    const missingPlayerClubMap = new Map<string, string>();
    for (const ev of compEvents) {
      if (ev.playerId && !knownPlayerIds.has(ev.playerId)) {
        missingPlayerClubMap.set(ev.playerId, ev.clubId);
      }
      if (ev.relatedPlayerId && !knownPlayerIds.has(ev.relatedPlayerId)) {
        missingPlayerClubMap.set(ev.relatedPlayerId, ev.clubId);
      }
    }
    for (const app of compAppearances) {
      if (!knownPlayerIds.has(app.playerId)) {
        missingPlayerClubMap.set(app.playerId, app.clubId);
      }
    }
    for (const m of compMatches) {
      if (m.motmPlayerId && !knownPlayerIds.has(m.motmPlayerId)) {
        if (!missingPlayerClubMap.has(m.motmPlayerId)) {
          missingPlayerClubMap.set(m.motmPlayerId, m.homeClubId);
        }
      }
    }
    const extraPlayers =
      missingPlayerClubMap.size > 0
        ? await this.federationReadPort.findPlayersByIds(
            request.federationId,
            Array.from(missingPlayerClubMap.keys()),
          )
        : new Map<
            string,
            {
              readonly playerId: string;
              readonly playerName: string;
              readonly position: string;
              readonly overall: number;
            }
          >();
    const players = [
      ...currentPlayers,
      ...Array.from(missingPlayerClubMap.entries())
        .map(([playerId, clubId]) => {
          const info = extraPlayers.get(playerId);
          if (!info) return null;
          return {
            playerId: info.playerId,
            playerName: info.playerName,
            position: info.position,
            overall: info.overall,
            clubId,
            optSlotIndex: null,
          };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null),
    ];

    const posByClubId = new Map(
      effectiveStage1Standings.map((s) => [s.clubId, s.position]),
    );
    const playedByClubId = new Map(
      effectiveStage1Standings.map((s) => [s.clubId, s.played]),
    );
    const rankings = computeCompetitionRankings({
      competitionId: competition.id,
      resultDetailLevel: ops.matchReporting.resultDetailLevel,
      playerRatingsMode: ops.matchReporting.playerRatingsMode,
      yellowCardSuspensionEnabled: ops.yellowCardSuspensionEnabled,
      yellowCardsThreshold: ops.yellowCardsThreshold,
      cardCountScope: ops.cardCountScope,
      clubs: participatingClubIds
        .map((id) => clubById.get(id))
        .filter((c): c is StandingsClubDto => c !== undefined)
        .map((c) => ({
          clubId: c.id,
          clubName: c.name,
          clubAbbreviation: c.abbreviation,
          clubLogoUrl: c.logoUrl,
          managerName: c.managerName,
          positionInCompetition: posByClubId.get(c.id) ?? null,
          playedMatches: playedByClubId.get(c.id) ?? 0,
        })),
      players,
      primaryGoalkeeperIdByClubId: primaryGkByClub,
      confirmedMatches: compMatches
        .filter((m) => m.status === 'confirmed')
        .map((m) => ({
          id: m.id,
          homeClubId: m.homeClubId,
          awayClubId: m.awayClubId,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          outcomeKind: m.outcomeKind,
          motmPlayerId: m.motmPlayerId,
        })),
      events: compEvents,
      appearances: compAppearances,
      activeSuspensions,
    });

    // Summary consolidado
    const confirmedMatches = compMatches.filter(
      (m) => m.status === 'confirmed',
    );
    const playedFieldMatches = confirmedMatches.filter((m) =>
      isPlayedMatchOutcome(m.outcomeKind),
    );
    const totalGoals = playedFieldMatches.reduce(
      (sum, m) => sum + (m.homeScore ?? 0) + (m.awayScore ?? 0),
      0,
    );
    const goalsPerMatch =
      playedFieldMatches.length > 0
        ? Math.round((totalGoals / playedFieldMatches.length) * 100) / 100
        : 0;

    const totalRounds = allRounds.length;
    const closedOrOpenRounds = allRounds.filter((r) => r.status !== 'pending');
    const currentRound = closedOrOpenRounds.reduce(
      (max, r) => Math.max(max, r.roundNumber),
      0,
    );
    const seasonProgressPercent =
      compMatches.length > 0
        ? Math.round((confirmedMatches.length / compMatches.length) * 100)
        : 0;

    const finalRound = knockoutRoundsDto.find((r) => r.roundType === 'final');
    const finalTie = finalRound?.ties[0] ?? null;
    let championClub: StandingsClubDto | null = null;
    if (finalTie?.status === 'finished' && finalTie.winnerClubId) {
      championClub = clubById.get(finalTie.winnerClubId) ?? null;
    } else if (
      competition.status === 'finished' &&
      competition.kind === 'league' &&
      competition.format === 'points'
    ) {
      // Regra: A17-10 — summary usa sempre a classificação geral oficial (nunca o recorte home/away)
      const officialChampionRow =
        overallStandingsRows.find((r) => r.officialPosition === 1) ??
        overallStandingsRows[0];
      championClub = officialChampionRow?.club ?? null;
    }

    // Regra: A17-14 — quando a Stage 2 (KNOCKOUT) já começou, calcula clubes vivos sobre o elenco efetivo do mata-mata (excluindo 3º lugar)
    let clubsRemaining = participatingClubIds.length || competition.clubsCount;
    if (koRoundsRaw.length > 0) {
      const thirdPlaceRoundIds = new Set(
        koRoundsRaw.filter((r) => r.isThirdPlace).map((r) => r.id),
      );
      const koClubs = new Set<string>();
      const eliminated = new Set<string>();
      for (const t of koTiesRaw) {
        if (thirdPlaceRoundIds.has(t.roundId)) continue;
        if (t.homeClubId) koClubs.add(t.homeClubId);
        if (t.awayClubId) koClubs.add(t.awayClubId);
        if (t.status === 'finished' && t.loserClubId !== null) {
          eliminated.add(t.loserClubId);
        }
      }
      if (koClubs.size > 0) {
        clubsRemaining = Math.max(1, koClubs.size - eliminated.size);
      }
    }

    // Regra: A17-10 — summary (melhor ataque/defesa/mandante/visitante) deriva sempre das linhas overall
    const allOverallRows: StandingTableRowDto[] =
      overallStandingsRows.length > 0 ? overallStandingsRows : overallGroupRows;
    const playedOverallRows = allOverallRows.filter((r) => r.played > 0);
    const bestAttackRow = [...playedOverallRows].sort(
      (a, b) =>
        b.goalsFor - a.goalsFor || a.officialPosition - b.officialPosition,
    )[0];
    const bestDefenseRow = [...playedOverallRows].sort(
      (a, b) =>
        a.goalsAgainst - b.goalsAgainst ||
        a.officialPosition - b.officialPosition,
    )[0];
    const bestHomeRow = [...allOverallRows]
      .filter((r) => r.home.played > 0)
      .sort(
        (a, b) =>
          b.home.points - a.home.points ||
          b.home.goalDifference - a.home.goalDifference ||
          a.officialPosition - b.officialPosition,
      )[0];
    const bestAwayRow = [...allOverallRows]
      .filter((r) => r.away.played > 0)
      .sort(
        (a, b) =>
          b.away.points - a.away.points ||
          b.away.goalDifference - a.away.goalDifference ||
          a.officialPosition - b.officialPosition,
      )[0];

    const summary: CompetitionStandingsSummaryDto = {
      hasStarted:
        competition.status === 'active' || competition.status === 'finished',
      currentRound,
      totalRounds,
      seasonProgressPercent,
      totalMatchesPlayed: confirmedMatches.length,
      totalMatchesScheduled: compMatches.length,
      totalGoals,
      goalsPerMatch,
      clubsRemaining,
      championClub,
      bestAttack: bestAttackRow
        ? { club: bestAttackRow.club, goalsFor: bestAttackRow.goalsFor }
        : null,
      bestDefense: bestDefenseRow
        ? {
            club: bestDefenseRow.club,
            goalsAgainst: bestDefenseRow.goalsAgainst,
          }
        : null,
      bestHome: bestHomeRow
        ? { club: bestHomeRow.club, points: bestHomeRow.home.points }
        : null,
      bestAway: bestAwayRow
        ? { club: bestAwayRow.club, points: bestAwayRow.away.points }
        : null,
    };

    const activeStage =
      (request.stageId
        ? stages.find((s) => s.id === request.stageId)
        : undefined) ??
      stages.find((s) => s.status === 'active') ??
      stages[stages.length - 1] ??
      null;

    const participantsDto: CompetitionParticipantItemDto[] = participants
      .map((p) => {
        const club = clubById.get(p.clubId);
        if (!club) return null;
        return {
          id: p.id,
          club,
          qualificationRuleId: p.qualificationRuleId,
          originType: p.originType,
          originPosition: p.originPosition,
          manualOrder: p.manualOrder,
          seedRank: p.seedRank,
          entryStage: p.entryStage,
          drawSeed: p.drawSeed,
          confirmedAtIso: p.confirmedAt.toISOString(),
        };
      })
      .filter((item): item is CompetitionParticipantItemDto => item !== null);

    const roundsSummary: CompetitionRoundSummaryDto[] = allRounds.map((r) => ({
      id: r.id,
      stageId: r.stageId,
      roundNumber: r.roundNumber,
      label: r.label,
      status: r.status,
      opensAtIso: r.opensAt ? r.opensAt.toISOString() : null,
      closesAtIso: r.closesAt ? r.closesAt.toISOString() : null,
      graceEndsAtIso: r.graceEndsAt ? r.graceEndsAt.toISOString() : null,
      extendedClosesAtIso: r.extendedClosesAt
        ? r.extendedClosesAt.toISOString()
        : null,
    }));

    const trophiesDto: CompetitionTrophyDto[] = compTrophies.map((t) => ({
      id: t.id,
      competitionId: t.competitionId,
      competitionSeriesId: t.competitionSeriesId,
      category: t.category,
      title: t.title,
      trophyAssetUrl: t.trophyAssetUrl,
      clubId: t.clubId,
      clubName: t.clubId ? (clubById.get(t.clubId)?.name ?? null) : null,
      playerId: t.playerId,
      awardedAtIso: t.awardedAt.toISOString(),
    }));

    const canManageCompetitions =
      request.viewerRole === FederationMemberRole.OWNER ||
      request.viewerRole === FederationMemberRole.ADMIN;

    return {
      federationId: fed.id,
      season: {
        id: season.id,
        number: season.number,
        name: season.name,
        status: season.status,
      },
      competition: {
        id: competition.id,
        seriesId: competition.seriesId,
        kind: competition.kind,
        category: competition.category,
        name: competition.name,
        acronym: competition.acronym,
        color: competition.color,
        divisionLevel: competition.divisionLevel,
        format: competition.format,
        matchFormat:
          stage1 && stage1.type !== 'KNOCKOUT' ? rules.matchFormat : null,
        clubsCount: competition.clubsCount,
        status: competition.status,
        pointsWin: rules.pointsWin,
        pointsDraw: rules.pointsDraw,
        pointsLoss: rules.pointsLoss,
        tiebreakers: rules.tiebreakers,
        knockoutLegs:
          koStage && competition.clubsCount > 2 ? rules.legsFormat : null,
        finalLegs: koStage ? rules.finalLegsFormat : null,
        awayGoalsRule: rules.awayGoalsRule,
        thirdPlaceMatch: rules.thirdPlaceMatch,
        trophyName: series?.trophyName ?? null,
        trophyAssetUrl: series?.trophyAssetUrl ?? null,
        stages: stages.map((s) => ({
          id: s.id,
          order: s.order,
          name: s.name,
          type: s.type,
          status: s.status,
        })),
      },
      scope,
      activeStageId: activeStage?.id ?? null,
      zones: scope === 'overall' ? zones : [],
      standings: standingsRows,
      groups: groupsDto,
      knockoutRounds: knockoutRoundsDto,
      rounds: roundsSummary,
      participants: participantsDto,
      contingency,
      summary,
      topLeaders: rankings.topLeaders,
      trophies: trophiesDto,
      availableRankings: availability.availableSlugs,
      mvpModes: availability.mvpModes,
      resultDetailLevel: ops.matchReporting.resultDetailLevel,
      playerRatingsMode: ops.matchReporting.playerRatingsMode,
      actorRole: request.viewerRole,
      canManageCompetitions,
      eligibleSeasonClubs: canManageCompetitions ? clubDtos : [],
    };
  }
}
