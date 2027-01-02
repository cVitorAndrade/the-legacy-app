import {
  extractFullMatchPolicy,
  normalizeCatalogSearchText,
  type ContractMatchStatus,
} from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { selectActiveOrDraftSeason } from 'src/shared/domain/federation/federation-visibility.policy';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { MatchRound } from '../../../domain/entities/match-round.entity';
import { Match } from '../../../domain/entities/match.entity';
import { detectIrregularSuspendedPlayers } from '../../../domain/services/match-discipline.service';
import {
  MatchConflictRepository,
  MatchRepository,
  MatchRoundRepository,
  PlayerSuspensionRepository,
} from '../../../domain/repositories/match.repository';
import { canActorManageRounds } from '../../../domain/services/match-permissions.policy';
import {
  ActiveSuspensionItemDto,
  FederationMatchesOverviewResponseDto,
  MatchRoundDto,
} from '../../dtos/match-response.dto';
import {
  MatchFederationNotFoundError,
  MatchNotFoundError,
} from '../../errors/match.errors';
import { MatchFederationReadPort } from '../../ports/match-federation-read.port';
import { buildMatchSummaryItemDto } from '../../services/match-context-helper';

export interface GetFederationMatchesOverviewRequest {
  readonly federationId: string;
  readonly viewerUserId: string;
  readonly viewerRole: FederationMemberRole;
  readonly viewerClubId: string | null;
  readonly seasonId?: string;
  readonly competitionId?: string;
  readonly stageId?: string;
  readonly roundNumber?: number;
  readonly groupId?: string;
  readonly status?: ContractMatchStatus;
  readonly onlyMyClub?: boolean;
  readonly search?: string;
  readonly page?: number;
  readonly limit?: number;
}

const DEFAULT_PAGE_LIMIT = 40;
const MAX_PAGE_LIMIT = 100;

/**
 * Regra: PLT-TEN-01, FED-MEM-02, CMP-TEM-01, MAT-RPT-01, MAT-DIS-01, MAT-WO-01 (A18-01, A18-13, A18-14)
 */
@Injectable()
export class GetFederationMatchesOverviewUseCase {
  constructor(
    private readonly federationReadPort: MatchFederationReadPort,
    private readonly matchRepository: MatchRepository,
    private readonly conflictRepository: MatchConflictRepository,
    private readonly suspensionRepository: PlayerSuspensionRepository,
    private readonly roundRepository: MatchRoundRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: GetFederationMatchesOverviewRequest,
  ): Promise<FederationMatchesOverviewResponseDto> {
    const fedMeta = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fedMeta) {
      throw new MatchFederationNotFoundError();
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const selectedSeason = request.seasonId
      ? (seasons.find((s) => s.id === request.seasonId) ?? null)
      : (selectActiveOrDraftSeason(seasons) ?? seasons[0] ?? null);
    if (!selectedSeason) {
      throw new MatchNotFoundError();
    }

    const policy = extractFullMatchPolicy(
      selectedSeason.operationsConfig,
      selectedSeason.financesConfig,
      { economyModel: fedMeta.economyModel },
    );

    const [
      competitions,
      clubs,
      rounds,
      allSeasonMatches,
      openConflicts,
      suspensions,
      tiesMap,
      groupsMap,
      staffMembers,
    ] = await Promise.all([
      this.federationReadPort.listSeasonCompetitions(
        request.federationId,
        selectedSeason.id,
      ),
      this.federationReadPort.listSeasonClubs(
        request.federationId,
        selectedSeason.id,
      ),
      this.roundRepository.listBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.matchRepository.listBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.conflictRepository.listOpenBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.suspensionRepository.listBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.federationReadPort.listKnockoutTiesBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.federationReadPort.listStageGroupsBySeason(
        request.federationId,
        selectedSeason.id,
      ),
      this.federationReadPort.listFederationStaffMembers(request.federationId),
    ]);

    const clubsById = new Map(clubs.map((c) => [c.id, c]));
    const compsById = new Map(competitions.map((c) => [c.id, c]));
    const roundsById = new Map(rounds.map((r) => [r.id, r]));
    const openConflictByMatchId = new Map(
      openConflicts.map((c) => [c.matchId, c]),
    );

    // Contagem real de W.O. sofridos por clube na temporada (`MAT-WO-01`)
    const woCountByClubId = new Map<string, number>();
    const bumpWo = (clubId: string) => {
      woCountByClubId.set(clubId, (woCountByClubId.get(clubId) ?? 0) + 1);
    };
    for (const m of allSeasonMatches) {
      if (m.status !== 'confirmed') continue;
      if (m.outcomeKind === 'wo_home') bumpWo(m.awayClubId);
      else if (m.outcomeKind === 'wo_away') bumpWo(m.homeClubId);
      else if (m.outcomeKind === 'wo_double') {
        bumpWo(m.homeClubId);
        bumpWo(m.awayClubId);
      }
    }

    const woAlertsByClub = policy.woSeasonLimitEnabled
      ? clubs
          .map((club) => ({
            clubId: club.id,
            clubName: club.name,
            woCount: woCountByClubId.get(club.id) ?? 0,
            limit: policy.woSeasonLimitCount,
          }))
          .filter((item) => item.woCount >= item.limit)
          .sort((a, b) => b.woCount - a.woCount)
      : [];

    // Busca textual por clube (normalizada sem acentos)
    const searchNorm = request.search
      ? normalizeCatalogSearchText(request.search)
      : '';
    const matchingSearchClubIds =
      searchNorm.length > 0
        ? clubs
            .filter(
              (c) =>
                normalizeCatalogSearchText(c.name).includes(searchNorm) ||
                normalizeCatalogSearchText(c.abbreviation).includes(
                  searchNorm,
                ) ||
                (c.managerName &&
                  normalizeCatalogSearchText(c.managerName).includes(
                    searchNorm,
                  )),
            )
            .map((c) => c.id)
        : undefined;

    const page = Math.max(1, request.page ?? 1);
    const limit = Math.min(
      MAX_PAGE_LIMIT,
      Math.max(1, request.limit ?? DEFAULT_PAGE_LIMIT),
    );

    const paginated =
      (request.onlyMyClub && !request.viewerClubId) ||
      (searchNorm.length > 0 &&
        matchingSearchClubIds &&
        matchingSearchClubIds.length === 0)
        ? { items: [] as Match[], total: 0 }
        : await this.matchRepository.listPaginated({
            federationId: request.federationId,
            seasonId: selectedSeason.id,
            competitionId: request.competitionId,
            stageId: request.stageId,
            roundNumber: request.roundNumber,
            groupId: request.groupId,
            status: request.status,
            clubId:
              request.onlyMyClub && request.viewerClubId
                ? request.viewerClubId
                : undefined,
            clubIdsSearch: matchingSearchClubIds,
            page,
            limit,
          });

    // Agrupa jogos por tie para fornecer contexto de ida/volta nos cards
    const matchesByTieId = new Map<string, Match[]>();
    for (const m of allSeasonMatches) {
      if (!m.knockoutTieId) continue;
      const list = matchesByTieId.get(m.knockoutTieId) ?? [];
      list.push(m);
      matchesByTieId.set(m.knockoutTieId, list);
    }

    // Carrega relatório ativo (`complement ?? primary`) das partidas em `pending_approval` da página atual
    const pendingMatchIds = paginated.items
      .filter((m) => m.status === 'pending_approval')
      .map((m) => m.id);
    const primaryReportByMatchId = new Map<
      string,
      Awaited<ReturnType<MatchRepository['findReportsByMatch']>>[number]
    >();
    if (pendingMatchIds.length > 0) {
      const reportLists = await Promise.all(
        pendingMatchIds.map((mId) =>
          this.matchRepository.findReportsByMatch(request.federationId, mId),
        ),
      );
      pendingMatchIds.forEach((mId, idx) => {
        const list = reportLists[idx] ?? [];
        const activeReport =
          list.find((r) => r.reportRole === 'complement') ??
          list.find((r) => r.reportRole === 'primary') ??
          list[0] ??
          null;
        if (activeReport) {
          primaryReportByMatchId.set(mId, activeReport);
        }
      });
    }

    // Carrega sinais de escalação irregular da página atual (`MAT-DIS-01`)
    const confirmedPageIds = paginated.items
      .filter((m) => m.status === 'confirmed')
      .map((m) => m.id);
    const irregularByMatchId = new Map<string, string[]>();
    if (confirmedPageIds.length > 0) {
      const appLists = await Promise.all(
        confirmedPageIds.map((mId) =>
          this.matchRepository.findAppearancesByMatch(
            request.federationId,
            mId,
          ),
        ),
      );
      confirmedPageIds.forEach((mId, idx) => {
        const flagged = (appLists[idx] ?? [])
          .filter((a) => a.flaggedSuspendedIrregular)
          .map((a) => a.playerId);
        if (flagged.length > 0) {
          irregularByMatchId.set(mId, Array.from(new Set(flagged)).sort());
        }
      });
    }
    const activeSuspensionsForCheck = suspensions.filter(
      (s) => s.status === 'active',
    );
    for (const [mId, activeReport] of primaryReportByMatchId.entries()) {
      const matchObj = paginated.items.find((m) => m.id === mId);
      if (!matchObj) continue;
      const relevantSusp = activeSuspensionsForCheck.filter(
        (s) =>
          s.sourceMatchId !== mId &&
          (s.clubId === matchObj.homeClubId ||
            s.clubId === matchObj.awayClubId) &&
          (s.cardScopeApplied === 'federation_wide' ||
            s.competitionId === matchObj.competitionId),
      );
      if (relevantSusp.length > 0) {
        const detected = detectIrregularSuspendedPlayers({
          activeSuspensions: relevantSusp,
          events: activeReport.proposedEvents.map((e) => ({
            playerId: e.playerId,
            relatedPlayerId: e.relatedPlayerId ?? null,
          })),
          appearances:
            activeReport.proposedAppearances?.map((a) => ({
              playerId: a.playerId,
              participated: a.participated,
            })) ?? [],
        });
        if (detected.length > 0) {
          irregularByMatchId.set(mId, detected);
        }
      }
    }

    const now = this.clock.now();
    const actor = {
      userId: request.viewerUserId,
      role: request.viewerRole,
      clubId: request.viewerClubId,
    };

    // Contadores por rodada para MatchRoundDto
    const roundMatchCounts = new Map<
      string,
      {
        total: number;
        confirmed: number;
        pendingApproval: number;
        conflict: number;
      }
    >();
    for (const m of allSeasonMatches) {
      if (!m.competitionRoundId) continue;
      const entry = roundMatchCounts.get(m.competitionRoundId) ?? {
        total: 0,
        confirmed: 0,
        pendingApproval: 0,
        conflict: 0,
      };
      entry.total += 1;
      if (m.status === 'confirmed') entry.confirmed += 1;
      else if (m.status === 'pending_approval') entry.pendingApproval += 1;
      else if (m.status === 'conflict') entry.conflict += 1;
      roundMatchCounts.set(m.competitionRoundId, entry);
    }

    const filteredRounds = request.competitionId
      ? rounds.filter((r) => r.competitionId === request.competitionId)
      : rounds;

    const roundDtos: MatchRoundDto[] = filteredRounds.map((r) => {
      const counts = roundMatchCounts.get(r.id) ?? {
        total: 0,
        confirmed: 0,
        pendingApproval: 0,
        conflict: 0,
      };
      return {
        id: r.id,
        competitionId: r.competitionId,
        stageId: r.stageId,
        roundNumber: r.roundNumber,
        label: r.label,
        status: r.status,
        opensAt: r.opensAt?.toISOString() ?? null,
        closesAt: r.closesAt?.toISOString() ?? null,
        graceEndsAt: r.graceEndsAt?.toISOString() ?? null,
        extendedClosesAt: r.extendedClosesAt?.toISOString() ?? null,
        effectiveClosesAt: r.effectiveClosesAt?.toISOString() ?? null,
        closedAt: r.closedAt?.toISOString() ?? null,
        payrollBilledAt: r.payrollBilledAt?.toISOString() ?? null,
        trainingProcessedAt: r.trainingProcessedAt?.toISOString() ?? null,
        totalMatches: counts.total,
        confirmedMatches: counts.confirmed,
        pendingApprovalMatches: counts.pendingApproval,
        conflictMatches: counts.conflict,
        version: r.version,
      };
    });

    // KPIs honestos (A18-13): calcula progresso estritamente sobre a rodada ativa (priorizando divisão do viewerClubId)
    const scopedMatches = request.competitionId
      ? allSeasonMatches.filter(
          (m) => m.competitionId === request.competitionId,
        )
      : allSeasonMatches;
    const viewerClub = request.viewerClubId
      ? clubsById.get(request.viewerClubId)
      : undefined;
    const preferredCompId =
      request.competitionId ??
      viewerClub?.divisionCompetitionId ??
      competitions.find((c) => c.kind === 'league')?.id ??
      competitions[0]?.id ??
      null;

    const pickActiveRound = (list: MatchRound[]): MatchRound | null =>
      list.find((r) => r.isOpenForPlay) ??
      list.find((r) => r.status === 'pending') ??
      list[list.length - 1] ??
      null;

    const preferredRounds = preferredCompId
      ? rounds.filter((r) => r.competitionId === preferredCompId)
      : rounds;
    const activeRound = pickActiveRound(preferredRounds);
    const activeRoundMatches = activeRound
      ? allSeasonMatches.filter((m) => m.competitionRoundId === activeRound.id)
      : [];
    const activeRoundCompletedCount = activeRoundMatches.filter(
      (m) => m.status === 'confirmed',
    ).length;
    const activeRoundTotalCount = activeRoundMatches.length;
    const activeRoundProgressPercent =
      activeRoundTotalCount > 0
        ? Math.round((activeRoundCompletedCount / activeRoundTotalCount) * 100)
        : 0;

    const seasonCompletedCount = scopedMatches.filter(
      (m) => m.status === 'confirmed',
    ).length;
    const seasonTotalCount = scopedMatches.length;
    const pendingApprovalsCount = scopedMatches.filter(
      (m) => m.status === 'pending_approval',
    ).length;
    const openConflictsCount = scopedMatches.filter(
      (m) => m.status === 'conflict',
    ).length;
    const myPendingActionsCount = request.viewerClubId
      ? scopedMatches.filter(
          (m) =>
            (m.homeClubId === request.viewerClubId ||
              m.awayClubId === request.viewerClubId) &&
            (m.status === 'scheduled' || m.status === 'pending_approval'),
        ).length
      : 0;

    const matchDtos = paginated.items.map((match) =>
      buildMatchSummaryItemDto({
        match,
        fedMeta,
        season: selectedSeason,
        policy,
        competition: compsById.get(match.competitionId),
        round: match.competitionRoundId
          ? (roundsById.get(match.competitionRoundId) ?? null)
          : null,
        group: match.groupId ? (groupsMap.get(match.groupId) ?? null) : null,
        tie: match.knockoutTieId
          ? (tiesMap.get(match.knockoutTieId) ?? null)
          : null,
        tieMatches: match.knockoutTieId
          ? (matchesByTieId.get(match.knockoutTieId) ?? [])
          : [],
        clubsById,
        woCountByClubId,
        primaryReport: primaryReportByMatchId.get(match.id) ?? null,
        openConflict: openConflictByMatchId.get(match.id) ?? null,
        irregularSuspendedPlayerIds: irregularByMatchId.get(match.id) ?? [],
        actor,
        staffMembers,
        now,
      }),
    );

    const activeSuspensions = suspensions.filter((s) => s.status === 'active');
    const rosterClubIds = Array.from(
      new Set(activeSuspensions.map((s) => s.clubId)),
    );
    const playersForSuspensions =
      rosterClubIds.length > 0
        ? await this.federationReadPort.listSeasonClubPlayers(
            request.federationId,
            selectedSeason.id,
            rosterClubIds,
          )
        : [];
    const playerNameById = new Map(
      playersForSuspensions.map((p) => [p.playerId, p.name]),
    );

    const activeSuspensionDtos: ActiveSuspensionItemDto[] =
      activeSuspensions.map((s) => ({
        id: s.id,
        playerId: s.playerId,
        playerName: playerNameById.get(s.playerId) ?? null,
        clubId: s.clubId,
        competitionId: s.competitionId,
        reason: s.reason,
        matchesRequired: s.matchesRequired,
        matchesServed: s.matchesServed,
        remainingMatches: s.remainingMatches,
        status: s.status,
      }));

    return {
      federationId: fedMeta.id,
      federationName: fedMeta.name,
      timezone: fedMeta.timezone,
      connectionType: fedMeta.connectionType,
      viewerRole: request.viewerRole,
      viewerClubId: request.viewerClubId,
      canManageRounds: canActorManageRounds(actor),
      season: {
        id: selectedSeason.id,
        number: selectedSeason.number,
        name: selectedSeason.name,
        status: selectedSeason.status,
      },
      seasons: seasons.map((s) => ({
        id: s.id,
        number: s.number,
        name: s.name,
        status: s.status,
      })),
      policy,
      competitions: competitions.map((c) => {
        const compRounds = rounds.filter((r) => r.competitionId === c.id);
        const compActive = pickActiveRound(compRounds);
        return {
          id: c.id,
          name: c.name,
          acronym: c.acronym,
          kind: c.kind,
          format: c.format,
          color: c.color,
          status: c.status,
          divisionLevel: c.divisionLevel,
          activeRoundNumber: compActive?.roundNumber ?? null,
          totalRounds: compRounds.length,
        };
      }),
      rounds: roundDtos,
      kpis: {
        scopeLabel: request.competitionId
          ? (compsById.get(request.competitionId)?.name ?? 'Competição')
          : 'Temporada',
        activeRoundLabel: activeRound?.label ?? null,
        activeRoundCompletedCount,
        activeRoundTotalCount,
        activeRoundProgressPercent,
        seasonCompletedCount,
        seasonTotalCount,
        pendingApprovalsCount,
        openConflictsCount,
        myPendingActionsCount,
        woSeasonLimitAlertsCount: woAlertsByClub.length,
      },
      activeSuspensions: activeSuspensionDtos,
      woAlertsByClub,
      pagination: {
        page,
        limit,
        total: paginated.total,
        totalPages: Math.max(1, Math.ceil(paginated.total / limit)),
      },
      matches: matchDtos,
    };
  }
}
