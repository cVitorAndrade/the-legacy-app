import { Injectable } from '@nestjs/common';
import {
  extractSeasonOperationsPublicSummary,
  resolveAvailableStandingRankings,
  type ContractTableScopeFilter,
} from '@repo/contracts';
import { toCompetitionSummaryDto } from 'src/modules/competition/application/dtos/competition-summary.dto';
import {
  CompetitionOptionMetaDto,
  CompetitionTrophyDto,
  FederationStandingsOverviewResponseDto,
} from 'src/modules/competition/application/dtos/standings-response.dto';
import {
  CompetitionFederationNotFoundError,
  CompetitionSeasonNotFoundError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import {
  buildFinishedOriginMaps,
  extractCompetitionStageRules,
} from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { resolveCupQualification } from 'src/modules/competition/domain/services/qualification-resolver.service';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import {
  deriveIsLiveDraftPending,
  selectActiveOrDraftSeason,
} from 'src/shared/domain/federation/federation-visibility.policy';
import { GetCompetitionStandingsUseCase } from '../get-competition-standings/get-competition-standings.use-case';

export interface GetFederationStandingsOverviewRequest {
  readonly federationId: string;
  readonly viewerRole: FederationMemberRole;
  readonly viewerClubId: string | null;
  readonly seasonId?: string;
  readonly competitionId?: string;
  readonly scope?: ContractTableScopeFilter;
  readonly stageId?: string;
}

/**
 * Regra: PLT-TEN-01, CMP-TEM-01, CMP-QLF-02, A17-01/05/07/16
 * Visão geral leve da rota `/standings`: lista temporadas, metadados leves de todas as
 * competições da temporada + visão completa APENAS da competição ativa selecionada (evitando cálculo N×).
 */
@Injectable()
export class GetFederationStandingsOverviewUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
    private readonly getCompetitionStandingsUseCase: GetCompetitionStandingsUseCase,
  ) {}

  async execute(
    request: GetFederationStandingsOverviewRequest,
  ): Promise<FederationStandingsOverviewResponseDto> {
    const fed = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fed) {
      throw new CompetitionFederationNotFoundError();
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const canManageCompetitions =
      request.viewerRole === FederationMemberRole.OWNER ||
      request.viewerRole === FederationMemberRole.ADMIN;

    if (seasons.length === 0) {
      return {
        federation: {
          id: fed.id,
          name: fed.name,
          slug: fed.slug,
          timezone: fed.timezone,
        },
        actorRole: request.viewerRole,
        viewerClubId: request.viewerClubId,
        canManageCompetitions,
        seasons: [],
        selectedSeason: null,
        resultDetailLevel: 'full_with_cards',
        playerRatingsMode: 'off',
        availableRankings: [
          'scorers',
          'assists',
          'goalkeepers',
          'mvp',
          'discipline',
        ],
        mvpModes: ['motm'],
        competitions: [],
        activeCompetition: null,
        trophies: [],
      };
    }

    const selectedSeason = request.seasonId
      ? seasons.find((s) => s.id === request.seasonId)
      : selectActiveOrDraftSeason(seasons);
    if (!selectedSeason) {
      throw new CompetitionSeasonNotFoundError();
    }

    const previousSeason = seasons.find(
      (s) => s.number === selectedSeason.number - 1,
    );
    const ops = extractSeasonOperationsPublicSummary(
      selectedSeason.operationsConfig,
      selectedSeason.financesConfig,
    );
    const availability = resolveAvailableStandingRankings(
      ops.matchReporting.resultDetailLevel,
      ops.matchReporting.playerRatingsMode,
    );

    const [
      seasonComps,
      seasonClubs,
      seasonParticipants,
      seasonStandings,
      seasonFinalTies,
      seasonTrophies,
      prevComps,
      prevStandings,
      prevFinalTies,
    ] = await Promise.all([
      this.competitionRepository.findManyBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.federationReadPort.listSeasonClubs(
        request.federationId,
        selectedSeason.id,
        { isFinishedSeason: selectedSeason.status === 'finished' },
      ),
      this.standingsRepository.findParticipantsBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.standingsRepository.findStandingsBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.standingsRepository.findFinalTiesBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.standingsRepository.findTrophiesBySeason(
        request.federationId,
        selectedSeason.id,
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

    const clubById = new Map(seasonClubs.map((c) => [c.id, c]));
    const viewerClub = request.viewerClubId
      ? clubById.get(request.viewerClubId)
      : undefined;

    const clubIdsByDivision = new Map<string, string[]>();
    for (const club of seasonClubs) {
      if (!club.divisionCompetitionId) continue;
      const list = clubIdsByDivision.get(club.divisionCompetitionId) ?? [];
      list.push(club.id);
      clubIdsByDivision.set(club.divisionCompetitionId, list);
    }

    const originMaps = buildFinishedOriginMaps({
      currentCompetitions: seasonComps,
      currentStandings: seasonStandings,
      currentFinalTies: seasonFinalTies,
      previousCompetitions: prevComps,
      previousStandings: prevStandings,
      previousFinalTies: prevFinalTies,
    });

    const participantsByCompId = new Map<string, typeof seasonParticipants>();
    for (const p of seasonParticipants) {
      const list = participantsByCompId.get(p.competitionId) ?? [];
      list.push(p);
      participantsByCompId.set(p.competitionId, list);
    }

    const competitionOptions: CompetitionOptionMetaDto[] = seasonComps.map(
      (entry) => {
        const comp = entry.competition;
        const summaryDto = toCompetitionSummaryDto(comp, entry.stages);
        const rules = extractCompetitionStageRules(comp, entry.stages);
        const compParts = participantsByCompId.get(comp.id) ?? [];

        let hasUserClub = false;
        let hasPendingAdminAction = false;
        let canStart = false;

        if (comp.kind === 'league') {
          hasUserClub = viewerClub?.divisionCompetitionId === comp.id;
          canStart =
            selectedSeason.status === 'active' && comp.status === 'pending';
          hasPendingAdminAction = canStart;
        } else {
          const cupResolution = resolveCupQualification({
            competition: comp,
            qualificationRules: entry.qualificationRules,
            allSeasonClubIds: seasonClubs.map((c) => c.id),
            clubIdsByDivisionCompetitionId: clubIdsByDivision,
            ...originMaps,
            existingParticipants: compParts,
          });
          hasUserClub =
            request.viewerClubId !== null &&
            (compParts.some((p) => p.clubId === request.viewerClubId) ||
              cupResolution.resolvedSlots.some(
                (s) => s.clubId === request.viewerClubId,
              ));
          canStart =
            selectedSeason.status === 'active' &&
            comp.status === 'pending' &&
            (cupResolution.canStart ||
              (cupResolution.needsRandomDraw &&
                cupResolution.missingManualInviteSlots === 0));
          hasPendingAdminAction =
            selectedSeason.status !== 'finished' &&
            comp.status === 'pending' &&
            (cupResolution.needsManualSelection ||
              cupResolution.needsRandomDraw);
        }

        return {
          id: comp.id,
          seriesId: comp.seriesId,
          kind: comp.kind,
          category: comp.category,
          name: comp.name,
          acronym: comp.acronym,
          color: comp.color,
          divisionLevel: comp.divisionLevel,
          format: comp.format,
          matchFormat: summaryDto.matchFormat,
          clubsCount: comp.clubsCount,
          totalRounds: summaryDto.totalRounds,
          status: comp.status,
          hasUserClub,
          missingOriginContingency: rules.missingOriginContingency,
          hasPendingAdminAction,
          canStart,
          stages: entry.stages.map((s) => ({
            id: s.id,
            order: s.order,
            name: s.name,
            type: s.type,
            status: s.status,
          })),
        };
      },
    );

    // Seleciona a competição ativa: explícita -> divisão do usuário -> 1ª competição
    const selectedCompOption =
      (request.competitionId
        ? competitionOptions.find((c) => c.id === request.competitionId)
        : undefined) ??
      competitionOptions.find((c) => c.kind === 'league' && c.hasUserClub) ??
      competitionOptions[0] ??
      null;

    const activeCompetition = selectedCompOption
      ? await this.getCompetitionStandingsUseCase.execute({
          federationId: request.federationId,
          competitionId: selectedCompOption.id,
          viewerRole: request.viewerRole,
          viewerClubId: request.viewerClubId,
          scope: request.scope,
          stageId: request.stageId,
        })
      : null;

    const trophies: CompetitionTrophyDto[] = seasonTrophies.map((t) => ({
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

    return {
      federation: {
        id: fed.id,
        name: fed.name,
        slug: fed.slug,
        timezone: fed.timezone,
      },
      actorRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      canManageCompetitions,
      seasons: seasons.map((s) => ({
        id: s.id,
        number: s.number,
        name: s.name,
        status: s.status,
      })),
      selectedSeason: {
        id: selectedSeason.id,
        number: selectedSeason.number,
        name: selectedSeason.name,
        status: selectedSeason.status,
        isLiveDraftPending: deriveIsLiveDraftPending(selectedSeason),
      },
      resultDetailLevel: ops.matchReporting.resultDetailLevel,
      playerRatingsMode: ops.matchReporting.playerRatingsMode,
      availableRankings: availability.availableSlugs,
      mvpModes: availability.mvpModes,
      competitions: competitionOptions,
      activeCompetition,
      trophies,
    };
  }
}
