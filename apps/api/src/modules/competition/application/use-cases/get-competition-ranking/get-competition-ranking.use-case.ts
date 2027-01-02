import { Injectable } from '@nestjs/common';
import {
  DEFAULT_RANKING_PAGE_LIMIT,
  extractSeasonOperationsPublicSummary,
  MAX_RANKING_PAGE_LIMIT,
  normalizeCatalogSearchText,
  resolveAvailableStandingRankings,
  STANDING_RANKING_SLUGS,
  type ContractStandingRankingSlug,
  type DisciplineRankingMode,
  type MvpRankingMode,
} from '@repo/contracts';
import { CompetitionRankingResponseDto } from 'src/modules/competition/application/dtos/standings-response.dto';
import {
  CompetitionFederationNotFoundError,
  CompetitionNotFoundError,
  CompetitionSeasonNotFoundError,
  InvalidRankingSlugError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import {
  computeCompetitionRankings,
  type ClubFairPlayItemDto,
  type PlayerRankingItemDto,
} from 'src/modules/competition/domain/services/rankings-calculator.service';

const VALID_RANKING_SLUGS = new Set<string>(STANDING_RANKING_SLUGS);

export interface GetCompetitionRankingRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly slug: string;
  readonly page?: number;
  readonly limit?: number;
  readonly clubId?: string;
  readonly position?: string;
  readonly search?: string;
  readonly mvpMode?: MvpRankingMode;
  readonly disciplineMode?: DisciplineRankingMode;
  readonly qualifiedOnly?: boolean;
}

function normalizeRankingSlug(rawSlug: string): {
  slug: ContractStandingRankingSlug;
  implicitMvpMode: MvpRankingMode | null;
} {
  const cleaned = rawSlug.trim().toLowerCase();
  if (cleaned === 'ratings') {
    return { slug: 'mvp', implicitMvpMode: 'rating' };
  }
  if (!VALID_RANKING_SLUGS.has(cleaned)) {
    throw new InvalidRankingSlugError(rawSlug);
  }
  return {
    slug: cleaned as ContractStandingRankingSlug,
    implicitMvpMode: null,
  };
}

/**
 * Regra: FIN-PRZ-01, MAT-DIS-01, MAT-WO-01, T04-04, A17-06/14/16, A17-D1/D2/D4/D5
 * Consulta paginada e filtrada server-side dos rankings individuais e Fair Play FIFA:
 * - Suporta `scorers`, `assists`, `goalkeepers`, `mvp` (`motm | rating`, alias `ratings`) e `discipline` (`players | clubs`);
 * - Respeita `resultDetailLevel` e `playerRatingsMode`, informando quando indisponível e recomendando o modo Completo.
 */
@Injectable()
export class GetCompetitionRankingUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
  ) {}

  async execute(
    request: GetCompetitionRankingRequest,
  ): Promise<CompetitionRankingResponseDto> {
    const { slug, implicitMvpMode } = normalizeRankingSlug(request.slug);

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

    const { competition, stages } = target;
    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season) {
      throw new CompetitionSeasonNotFoundError();
    }

    const ops = extractSeasonOperationsPublicSummary(
      season.operationsConfig,
      season.financesConfig,
    );
    const resultDetailLevel = ops.matchReporting.resultDetailLevel;
    const playerRatingsMode = ops.matchReporting.playerRatingsMode;
    const availability = resolveAvailableStandingRankings(
      resultDetailLevel,
      playerRatingsMode,
    );

    const requestedMvpMode: MvpRankingMode =
      request.mvpMode ?? implicitMvpMode ?? 'motm';
    const disciplineMode: DisciplineRankingMode =
      request.disciplineMode ?? 'players';
    const page =
      typeof request.page === 'number' &&
      Number.isInteger(request.page) &&
      request.page >= 1
        ? request.page
        : 1;
    const limit =
      typeof request.limit === 'number' && Number.isInteger(request.limit)
        ? Math.min(MAX_RANKING_PAGE_LIMIT, Math.max(1, request.limit))
        : DEFAULT_RANKING_PAGE_LIMIT;

    const isSlugAvailable = availability.availableSlugs.includes(slug);
    const isMvpModeAvailable =
      slug !== 'mvp' || availability.mvpModes.includes(requestedMvpMode);

    if (!isSlugAvailable || !isMvpModeAvailable) {
      const reason =
        slug === 'mvp' &&
        requestedMvpMode === 'rating' &&
        resultDetailLevel === 'full_with_cards'
          ? 'As Notas Individuais PES 6 estão desligadas nesta temporada. Apenas o ranking de Mais MOTMs está ativo.'
          : 'Este ranking não é coletado no nível de súmula atual da federação. Recomendamos o modo Completo (full_with_cards) para desbloquear todos os rankings e premiações individuais.';

      return {
        federationId: fed.id,
        competitionId: competition.id,
        competitionName: competition.name,
        competitionColor: competition.color,
        seasonId: season.id,
        seasonName: season.name,
        slug,
        available: false,
        unavailableReason: reason,
        recommendFullMode: true,
        resultDetailLevel,
        playerRatingsMode,
        availableRankings: availability.availableSlugs,
        mvpModes: availability.mvpModes,
        mvpMode: requestedMvpMode,
        disciplineMode,
        maxClubMatches: 0,
        minMatchesRequired: 1,
        pagination: { page, limit, total: 0, totalPages: 0 },
        items: [],
        fairPlayClubs: [],
      };
    }

    const stage1 = stages.find((s) => s.order === 1);
    const [
      seasonClubs,
      participants,
      stage1Standings,
      compMatches,
      compEvents,
      compAppearances,
      activeSuspensions,
    ] = await Promise.all([
      this.federationReadPort.listSeasonClubs(request.federationId, season.id, {
        isFinishedSeason: season.status === 'finished',
      }),
      this.standingsRepository.findParticipantsByCompetition(
        request.federationId,
        competition.id,
      ),
      stage1 && (stage1.type === 'LEAGUE' || stage1.type === 'GROUP_STAGE')
        ? this.standingsRepository.findStandingsByStage(
            request.federationId,
            stage1.id,
          )
        : Promise.resolve([]),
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
    ]);

    const clubById = new Map(seasonClubs.map((c) => [c.id, c]));
    const participatingClubIds = Array.from(
      new Set([
        ...participants.map((p) => p.clubId),
        ...stage1Standings.map((s) => s.clubId),
        ...(competition.kind === 'league'
          ? seasonClubs
              .filter((c) => c.divisionCompetitionId === competition.id)
              .map((c) => c.id)
          : []),
        ...compMatches.flatMap((m) => [m.homeClubId, m.awayClubId]),
      ]),
    );

    const [currentPlayers, primaryGkByClub] =
      participatingClubIds.length > 0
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

    // Regra: FIN-PRZ-01 — preserva nos rankings atletas dispensados ou transferidos para fora da competição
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
      stage1Standings.map((s) => [s.clubId, s.position]),
    );
    const playedByClubId = new Map(
      stage1Standings.map((s) => [s.clubId, s.played]),
    );

    const computed = computeCompetitionRankings({
      competitionId: competition.id,
      resultDetailLevel,
      playerRatingsMode,
      yellowCardSuspensionEnabled: ops.yellowCardSuspensionEnabled,
      yellowCardsThreshold: ops.yellowCardsThreshold,
      cardCountScope: ops.cardCountScope,
      clubs: participatingClubIds
        .map((id) => clubById.get(id))
        .filter((c) => c !== undefined)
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

    const normalizedSearch = request.search
      ? normalizeCatalogSearchText(request.search)
      : '';
    const positionFilter = request.position?.trim().toUpperCase() || null;

    if (slug === 'discipline' && disciplineMode === 'clubs') {
      let clubsList: readonly ClubFairPlayItemDto[] = computed.fairPlayClubs;
      if (request.clubId) {
        clubsList = clubsList.filter((c) => c.clubId === request.clubId);
      }
      if (normalizedSearch) {
        clubsList = clubsList.filter(
          (c) =>
            normalizeCatalogSearchText(c.clubName).includes(normalizedSearch) ||
            normalizeCatalogSearchText(c.clubAbbreviation).includes(
              normalizedSearch,
            ),
        );
      }
      const total = clubsList.length;
      const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
      const offset = (page - 1) * limit;
      return {
        federationId: fed.id,
        competitionId: competition.id,
        competitionName: competition.name,
        competitionColor: competition.color,
        seasonId: season.id,
        seasonName: season.name,
        slug,
        available: true,
        unavailableReason: null,
        recommendFullMode: false,
        resultDetailLevel,
        playerRatingsMode,
        availableRankings: availability.availableSlugs,
        mvpModes: availability.mvpModes,
        mvpMode: requestedMvpMode,
        disciplineMode,
        maxClubMatches: computed.maxClubMatches,
        minMatchesRequired: computed.minMatchesRequiredForRating,
        pagination: { page, limit, total, totalPages },
        items: [],
        fairPlayClubs: clubsList.slice(offset, offset + limit),
      };
    }

    let sourcePlayers: readonly PlayerRankingItemDto[];
    switch (slug) {
      case 'scorers':
        sourcePlayers = computed.topScorers;
        break;
      case 'assists':
        sourcePlayers = computed.topAssists;
        break;
      case 'goalkeepers':
        sourcePlayers = computed.topGoalkeepers;
        break;
      case 'mvp':
        sourcePlayers =
          requestedMvpMode === 'rating'
            ? computed.topRatings
            : computed.topMotms;
        break;
      case 'discipline':
        sourcePlayers = computed.disciplinePlayers;
        break;
    }

    let filtered = [...sourcePlayers];
    if (request.clubId) {
      filtered = filtered.filter((p) => p.clubId === request.clubId);
    }
    if (positionFilter) {
      filtered = filtered.filter(
        (p) => p.position.toUpperCase() === positionFilter,
      );
    }
    if (
      slug === 'mvp' &&
      requestedMvpMode === 'rating' &&
      request.qualifiedOnly === true
    ) {
      filtered = filtered.filter((p) => p.isQualifiedForRatingPrize);
    }
    if (normalizedSearch) {
      filtered = filtered.filter(
        (p) =>
          normalizeCatalogSearchText(p.playerName).includes(normalizedSearch) ||
          normalizeCatalogSearchText(p.clubName).includes(normalizedSearch) ||
          normalizeCatalogSearchText(p.clubAbbreviation).includes(
            normalizedSearch,
          ),
      );
    }

    const total = filtered.length;
    const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
    const offset = (page - 1) * limit;

    return {
      federationId: fed.id,
      competitionId: competition.id,
      competitionName: competition.name,
      competitionColor: competition.color,
      seasonId: season.id,
      seasonName: season.name,
      slug,
      available: true,
      unavailableReason: null,
      recommendFullMode: false,
      resultDetailLevel,
      playerRatingsMode,
      availableRankings: availability.availableSlugs,
      mvpModes: availability.mvpModes,
      mvpMode: requestedMvpMode,
      disciplineMode,
      maxClubMatches: computed.maxClubMatches,
      minMatchesRequired: computed.minMatchesRequiredForRating,
      pagination: { page, limit, total, totalPages },
      items: filtered.slice(offset, offset + limit),
      fairPlayClubs: [],
    };
  }
}
