import { Injectable } from '@nestjs/common';
import { extractMatchReportingPublicSummary } from '@repo/contracts';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionAlreadyStartedError,
  CompetitionFederationNotFoundError,
  CompetitionManagementForbiddenError,
  CompetitionNotFoundError,
  CompetitionParticipantsIncompleteError,
  CompetitionSeasonNotActiveError,
  CompetitionSeasonNotFoundError,
  CompetitionSkippedError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import {
  buildFinishedOriginMaps,
  extractCompetitionStageRules,
} from 'src/modules/competition/application/services/competition-config-reader';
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
  deterministicSha256Hex,
  distributeClubsIntoGroups,
  generateKnockoutBracket,
  generateRoundRobinSchedule,
} from 'src/modules/competition/domain/services/fixture-generator.service';
import {
  assignKnockoutSeedRanks,
  drawRandomContingencyParticipants,
  resolveCupQualification,
} from 'src/modules/competition/domain/services/qualification-resolver.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface StartCompetitionRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly ipAddress?: string | null;
}

export interface StartCompetitionResult {
  readonly competitionId: string;
  readonly status: 'active';
  readonly activeStageId: string;
  readonly roundsCount: number;
  readonly matchesCreated: number;
  readonly participantsCount: number;
}

/**
 * Regra: CMP-FMT-01, CMP-CAL-01, CMP-CAL-02, CMP-QLF-01/02/03, MAT-AUT-01, PLT-AUD-01 (A17-05)
 * Inicia oficialmente uma liga ou copa pendente:
 * - Exclusivo de `owner`/`admin` (vedado a `commissioner`);
 * - Exige temporada ativa (`season.status === 'active'`);
 * - Para ligas: aproveita a grade Berger gerada no Deploy (ou gera sob demanda para legados) e abre a Rodada 1;
 * - Para copas: resolve participantes (`CMP-QLF-01/02/03`), gera grupos/fase de liga/chaveamento `2..140` e abre a Rodada 1.
 */
@Injectable()
export class StartCompetitionUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly standingsRepository: CompetitionStandingsRepository,
    private readonly federationReadPort: CompetitionFederationReadPort,
    private readonly transactionManager: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: StartCompetitionRequest,
  ): Promise<StartCompetitionResult> {
    if (
      request.actorRole !== FederationMemberRole.OWNER &&
      request.actorRole !== FederationMemberRole.ADMIN
    ) {
      throw new CompetitionManagementForbiddenError();
    }

    const fed = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    if (!fed) {
      throw new CompetitionFederationNotFoundError();
    }

    const target = await this.competitionRepository.findById(
      request.federationId,
      request.competitionId,
    );
    if (!target) {
      throw new CompetitionNotFoundError();
    }

    const { competition } = target;
    if (competition.status === 'skipped') {
      throw new CompetitionSkippedError(competition.name);
    }
    if (competition.status !== 'pending') {
      throw new CompetitionAlreadyStartedError(
        competition.name,
        competition.status,
      );
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season) {
      throw new CompetitionSeasonNotFoundError();
    }
    if (season.status !== 'active') {
      throw new CompetitionSeasonNotActiveError(
        'A temporada precisa estar ativa (draft concluído) para iniciar uma competição.',
      );
    }

    const rules = extractCompetitionStageRules(competition, target.stages);
    const stage1 = rules.stage1;
    if (!stage1) {
      throw new CompetitionNotFoundError();
    }

    const matchReporting = extractMatchReportingPublicSummary(
      season.operationsConfig,
    );
    const now = this.clock.now();
    const seasonClubs = await this.federationReadPort.listSeasonClubs(
      request.federationId,
      season.id,
    );

    if (competition.kind === 'league') {
      const divisionClubIds = seasonClubs
        .filter((c) => c.divisionCompetitionId === competition.id)
        .map((c) => c.id);

      if (divisionClubIds.length < 2) {
        throw new CompetitionParticipantsIncompleteError(competition.name, 2);
      }

      return this.transactionManager.execute(async () => {
        // Regra: consistencia-e-concorrencia — valida máquina de estados no domínio e faz transição condicional atômica FIRST na tx
        competition.start(now);
        stage1.start(now);
        const transitioned =
          await this.competitionRepository.updateCompetitionStatus(
            request.federationId,
            competition.id,
            'active',
            now,
            'pending',
          );
        if (!transitioned) {
          throw new CompetitionAlreadyStartedError(competition.name, 'active');
        }
        await this.competitionRepository.updateStageStatus(
          request.federationId,
          stage1.id,
          'active',
          now,
          'pending',
        );

        const existingRounds = await this.standingsRepository.findRoundsByStage(
          request.federationId,
          stage1.id,
        );
        const existingMatchesCount =
          await this.standingsRepository.countMatchesByStage(
            request.federationId,
            stage1.id,
          );

        let roundsCount = existingRounds.length;
        let matchesCreated = 0;

        if (existingMatchesCount === 0) {
          const schedule = generateRoundRobinSchedule({
            clubIds: divisionClubIds,
            matchFormat: rules.matchFormat,
            alternateHomeAway: rules.alternateHomeAway,
          });
          const timelines = computeStageRoundTimelines({
            totalRounds: schedule.totalRounds,
            scheduleConfig: competition.scheduleConfig,
            timezone: fed.timezone,
            postRoundGraceHours: matchReporting.postRoundGraceHours,
            startedAt: now,
          });

          const rounds = timelines.map(
            (tl) =>
              new CompetitionRound(
                {
                  federationId: request.federationId,
                  seasonId: season.id,
                  competitionId: competition.id,
                  stageId: stage1.id,
                  roundNumber: tl.roundNumber,
                  label: `Rodada ${tl.roundNumber}`,
                  opensAt: tl.opensAt,
                  closesAt: tl.closesAt,
                  graceEndsAt: tl.graceEndsAt,
                  status: tl.status,
                  createdAt: now,
                  updatedAt: now,
                },
                this.random.uuid(),
              ),
          );
          const roundByNumber = new Map(rounds.map((r) => [r.roundNumber, r]));

          const matches: CreateScheduledMatchRecord[] = schedule.matches.map(
            (fixture) => ({
              id: this.random.uuid(),
              federationId: request.federationId,
              seasonId: season.id,
              competitionId: competition.id,
              stageId: stage1.id,
              competitionRoundId:
                roundByNumber.get(fixture.roundNumber)?.id ?? null,
              groupId: null,
              knockoutTieId: null,
              legNumber: null,
              roundNumber: fixture.roundNumber,
              homeClubId: fixture.homeClubId,
              awayClubId: fixture.awayClubId,
              createdAt: now,
            }),
          );

          const participants = divisionClubIds.map(
            (clubId, idx) =>
              new CompetitionParticipant(
                {
                  federationId: request.federationId,
                  seasonId: season.id,
                  competitionId: competition.id,
                  clubId,
                  originType: 'division_member',
                  manualOrder: idx + 1,
                  entryStage: 'initial',
                  confirmedByUserId: request.actorUserId,
                  confirmedAt: now,
                  createdAt: now,
                  updatedAt: now,
                },
                this.random.uuid(),
              ),
          );

          const standings = divisionClubIds.map(
            (clubId, idx) =>
              new StageStanding(
                {
                  federationId: request.federationId,
                  seasonId: season.id,
                  competitionId: competition.id,
                  stageId: stage1.id,
                  groupId: null,
                  clubId,
                  position: idx + 1,
                  createdAt: now,
                  updatedAt: now,
                },
                this.random.uuid(),
              ),
          );

          await this.standingsRepository.replaceAllCompetitionParticipants(
            request.federationId,
            competition.id,
            participants,
          );
          await this.standingsRepository.upsertManyStandings(standings);
          await this.standingsRepository.createManyRounds(rounds);
          await this.standingsRepository.createManyScheduledMatches(matches);
          roundsCount = rounds.length;
          matchesCreated = matches.length;
        } else if (existingRounds.length > 0) {
          const timelines = computeStageRoundTimelines({
            totalRounds: existingRounds.length,
            scheduleConfig: competition.scheduleConfig,
            timezone: fed.timezone,
            postRoundGraceHours: matchReporting.postRoundGraceHours,
            startedAt: now,
          });
          await this.standingsRepository.updateRoundsTimeline(
            request.federationId,
            existingRounds.map((round, idx) => ({
              id: round.id,
              status: timelines[idx]?.status ?? 'pending',
              opensAt: timelines[idx]?.opensAt ?? null,
              closesAt: timelines[idx]?.closesAt ?? null,
              graceEndsAt: timelines[idx]?.graceEndsAt ?? null,
              updatedAt: now,
            })),
          );
        }

        await this.recordAuditLogUseCase.execute({
          federationId: request.federationId,
          actorUserId: request.actorUserId,
          actorRole: request.actorRole,
          action: 'COMPETITION_STARTED',
          entityType: 'Competition',
          entityId: competition.id,
          after: {
            competitionName: competition.name,
            kind: competition.kind,
            seasonId: season.id,
            activeStageId: stage1.id,
            roundsCount,
          },
          ipAddress: request.ipAddress ?? null,
        });

        return {
          competitionId: competition.id,
          status: 'active',
          activeStageId: stage1.id,
          roundsCount,
          matchesCreated,
          participantsCount: divisionClubIds.length,
        };
      });
    }

    // Copa: resolve qualificação dinâmica (CMP-QLF-01/02/03)
    const previousSeason = seasons.find((s) => s.number === season.number - 1);
    const [
      seasonCompetitions,
      seasonStandings,
      seasonFinalTies,
      existingParticipants,
      prevCompetitions,
      prevStandings,
      prevFinalTies,
    ] = await Promise.all([
      this.competitionRepository.findManyBySeason(
        request.federationId,
        season.id,
      ),
      this.standingsRepository.findStandingsBySeason(
        request.federationId,
        season.id,
      ),
      this.standingsRepository.findFinalTiesBySeason(
        request.federationId,
        season.id,
      ),
      this.standingsRepository.findParticipantsByCompetition(
        request.federationId,
        competition.id,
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

    const clubIdsByDivision = new Map<string, string[]>();
    for (const club of seasonClubs) {
      if (!club.divisionCompetitionId) continue;
      const list = clubIdsByDivision.get(club.divisionCompetitionId) ?? [];
      list.push(club.id);
      clubIdsByDivision.set(club.divisionCompetitionId, list);
    }

    const originMaps = buildFinishedOriginMaps({
      currentCompetitions: seasonCompetitions,
      currentStandings: seasonStandings,
      currentFinalTies: seasonFinalTies,
      previousCompetitions: prevCompetitions,
      previousStandings: prevStandings,
      previousFinalTies: prevFinalTies,
    });

    let resolution = resolveCupQualification({
      competition,
      qualificationRules: target.qualificationRules,
      allSeasonClubIds: seasonClubs.map((c) => c.id),
      clubIdsByDivisionCompetitionId: clubIdsByDivision,
      ...originMaps,
      existingParticipants,
    });

    if (resolution.effectiveStatus === 'skipped') {
      throw new CompetitionSkippedError(competition.name);
    }

    // Se contingência RANDOM ainda não foi sorteada e não faltam vagas manuais de manual_invite, sorteia atomicamente
    let extraRandomEntities: CompetitionParticipant[] = [];
    if (
      !resolution.canStart &&
      resolution.needsRandomDraw &&
      resolution.missingManualInviteSlots === 0
    ) {
      const autoDrawSeed = deterministicSha256Hex(
        `${competition.id}:${this.random.uuid()}:auto-start`,
      );
      const alreadySelected = new Set(
        resolution.resolvedSlots.map((s) => s.clubId),
      );
      const drawn = drawRandomContingencyParticipants({
        allSeasonClubIds: seasonClubs.map((c) => c.id),
        alreadySelectedClubIds: alreadySelected,
        neededByeSlots: resolution.missingContingencyBye,
        neededInitialSlots: resolution.missingContingencyInitial,
        drawSeed: autoDrawSeed,
      });
      extraRandomEntities = drawn.map(
        (item, idx) =>
          new CompetitionParticipant(
            {
              federationId: request.federationId,
              seasonId: season.id,
              competitionId: competition.id,
              clubId: item.clubId,
              originType: 'contingency_random',
              manualOrder: idx + 1,
              entryStage: item.entryStage,
              drawSeed: autoDrawSeed,
              confirmedByUserId: request.actorUserId,
              confirmedAt: now,
              createdAt: now,
              updatedAt: now,
            },
            this.random.uuid(),
          ),
      );
      resolution = resolveCupQualification({
        competition,
        qualificationRules: target.qualificationRules,
        allSeasonClubIds: seasonClubs.map((c) => c.id),
        clubIdsByDivisionCompetitionId: clubIdsByDivision,
        ...originMaps,
        existingParticipants: [...existingParticipants, ...extraRandomEntities],
      });
    }

    if (!resolution.canStart) {
      const missingCount = Math.max(
        1,
        competition.clubsCount - resolution.resolvedCount,
      );
      throw new CompetitionParticipantsIncompleteError(
        competition.name,
        missingCount,
        {
          resolvedCount: resolution.resolvedCount,
          totalSlots: competition.clubsCount,
          missingManualInviteSlots: resolution.missingManualInviteSlots,
          missingContingencySlots: resolution.missingContingencySlots,
        },
      );
    }

    const clubNameById = new Map(seasonClubs.map((c) => [c.id, c.name]));
    const generationSeed = deterministicSha256Hex(
      `${competition.id}:${stage1.id}:${this.random.uuid()}`,
    );

    const byeSlots = resolution.resolvedSlots.filter(
      (s) => s.entryStage === 'knockout_bye',
    );
    const initialSlots = resolution.resolvedSlots.filter(
      (s) => s.entryStage === 'initial',
    );

    // Seeds determinísticos para participantes da Stage 1 / Knockout
    const assignedSeedsForKnockout =
      stage1.type === 'KNOCKOUT'
        ? assignKnockoutSeedRanks({
            stageId: stage1.id,
            stage1Type: null,
            tiebreakers: rules.tiebreakers,
            hasCards: matchReporting.resultDetailLevel === 'full_with_cards',
            byeEntries: initialSlots.map((slot, idx) => ({
              clubId: slot.clubId,
              rulePriority: slot.rulePriority,
              originPosition: slot.originPosition,
              manualOrder: slot.manualOrder ?? idx + 1,
              label: clubNameById.get(slot.clubId) ?? `Seed #${idx + 1}`,
            })),
            stage1Qualifiers: [],
          })
        : [];

    // Regra: CMP-FMT-01 — gera a chave antes de montar participants para sincronizar seedRank mesmo em seedingMode='random'
    const precomputedKnockoutBracket =
      stage1.type === 'KNOCKOUT'
        ? generateKnockoutBracket({
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            stageId: stage1.id,
            clubs: assignedSeedsForKnockout.map((s) => ({
              clubId: s.clubId,
              seedRank: s.seedRank,
              seedLabel: s.seedLabel,
            })),
            legsFormat: rules.legsFormat,
            finalLegsFormat: rules.finalLegsFormat,
            thirdPlaceMatch: rules.thirdPlaceMatch,
            seedingMode: rules.seedingMode,
            seed: generationSeed,
            scheduleConfig: competition.scheduleConfig,
            timezone: fed.timezone,
            postRoundGraceHours: matchReporting.postRoundGraceHours,
            startedAt: now,
            now,
            generateId: () => this.random.uuid(),
          })
        : null;

    const effectiveSeeds: ReadonlyArray<{
      readonly clubId: string;
      readonly seedRank: number;
    }> = precomputedKnockoutBracket
      ? precomputedKnockoutBracket.orderedClubs
      : assignedSeedsForKnockout;
    const seedRankByClubId = new Map<string, number>(
      effectiveSeeds.map((s) => [s.clubId, s.seedRank]),
    );

    const persistedParticipants: CompetitionParticipant[] = [
      ...byeSlots,
      ...initialSlots,
    ].map(
      (slot, idx) =>
        new CompetitionParticipant(
          {
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            clubId: slot.clubId,
            qualificationRuleId: slot.qualificationRuleId,
            originType: slot.originType,
            originPosition: slot.originPosition,
            manualOrder: idx + 1,
            seedRank: seedRankByClubId.get(slot.clubId) ?? null,
            entryStage: slot.entryStage,
            drawSeed: slot.drawSeed,
            confirmedByUserId: request.actorUserId,
            confirmedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          this.random.uuid(),
        ),
    );

    return this.transactionManager.execute(async () => {
      // Regra: consistencia-e-concorrencia — valida máquina de estados no domínio e faz transição condicional atômica FIRST na tx
      competition.start(now);
      stage1.start(now);
      const transitioned =
        await this.competitionRepository.updateCompetitionStatus(
          request.federationId,
          competition.id,
          'active',
          now,
          'pending',
        );
      if (!transitioned) {
        throw new CompetitionAlreadyStartedError(competition.name, 'active');
      }
      await this.competitionRepository.updateStageStatus(
        request.federationId,
        stage1.id,
        'active',
        now,
        'pending',
      );

      await this.standingsRepository.replaceAllCompetitionParticipants(
        request.federationId,
        competition.id,
        persistedParticipants,
      );

      let roundsCount = 0;
      let matchesCreated = 0;

      if (precomputedKnockoutBracket) {
        const bracket = precomputedKnockoutBracket;
        await this.standingsRepository.createManyKnockoutRounds(bracket.rounds);
        await this.standingsRepository.createManyKnockoutTies(bracket.ties);
        await this.standingsRepository.createManyRounds(
          bracket.competitionRounds,
        );
        await this.standingsRepository.createManyScheduledMatches(
          bracket.matches.map((m) => ({
            id: m.id,
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            stageId: stage1.id,
            competitionRoundId: m.competitionRoundId,
            groupId: null,
            knockoutTieId: m.knockoutTieId,
            legNumber: m.legNumber,
            roundNumber: m.roundNumber,
            homeClubId: m.homeClubId,
            awayClubId: m.awayClubId,
            createdAt: now,
          })),
        );
        roundsCount = bracket.competitionRounds.length;
        matchesCreated = bracket.matches.length;
      } else if (stage1.type === 'GROUP_STAGE') {
        const groupsData = distributeClubsIntoGroups({
          federationId: request.federationId,
          seasonId: season.id,
          competitionId: competition.id,
          stageId: stage1.id,
          orderedClubIds: initialSlots.map((s) => s.clubId),
          groupsCount: rules.groupsCount,
          seedingMode: rules.seedingMode,
          seed: generationSeed,
          now,
          generateId: () => this.random.uuid(),
        });

        const groupSchedules = groupsData.map((entry) => ({
          entry,
          schedule: generateRoundRobinSchedule({
            clubIds: entry.clubIds,
            matchFormat: rules.matchFormat,
            alternateHomeAway: true,
          }),
        }));

        const maxRounds = groupSchedules.reduce(
          (max, item) => Math.max(max, item.schedule.totalRounds),
          0,
        );
        const timelines = computeStageRoundTimelines({
          totalRounds: maxRounds,
          scheduleConfig: competition.scheduleConfig,
          timezone: fed.timezone,
          postRoundGraceHours: matchReporting.postRoundGraceHours,
          startedAt: now,
        });

        const rounds = timelines.map(
          (tl) =>
            new CompetitionRound(
              {
                federationId: request.federationId,
                seasonId: season.id,
                competitionId: competition.id,
                stageId: stage1.id,
                roundNumber: tl.roundNumber,
                label: `Fase de Grupos — Rodada ${tl.roundNumber}`,
                opensAt: tl.opensAt,
                closesAt: tl.closesAt,
                graceEndsAt: tl.graceEndsAt,
                status: tl.status,
                createdAt: now,
                updatedAt: now,
              },
              this.random.uuid(),
            ),
        );
        const roundByNumber = new Map(rounds.map((r) => [r.roundNumber, r]));

        const standings: StageStanding[] = [];
        const matches: CreateScheduledMatchRecord[] = [];
        for (const { entry, schedule } of groupSchedules) {
          entry.clubIds.forEach((clubId, idx) => {
            standings.push(
              new StageStanding(
                {
                  federationId: request.federationId,
                  seasonId: season.id,
                  competitionId: competition.id,
                  stageId: stage1.id,
                  groupId: entry.group.id,
                  clubId,
                  position: idx + 1,
                  createdAt: now,
                  updatedAt: now,
                },
                this.random.uuid(),
              ),
            );
          });
          for (const fixture of schedule.matches) {
            matches.push({
              id: this.random.uuid(),
              federationId: request.federationId,
              seasonId: season.id,
              competitionId: competition.id,
              stageId: stage1.id,
              competitionRoundId:
                roundByNumber.get(fixture.roundNumber)?.id ?? null,
              groupId: entry.group.id,
              knockoutTieId: null,
              legNumber: null,
              roundNumber: fixture.roundNumber,
              homeClubId: fixture.homeClubId,
              awayClubId: fixture.awayClubId,
              createdAt: now,
            });
          }
        }

        await this.standingsRepository.createManyGroups(
          groupsData.map((g) => g.group),
        );
        await this.standingsRepository.upsertManyStandings(standings);
        await this.standingsRepository.createManyRounds(rounds);
        await this.standingsRepository.createManyScheduledMatches(matches);
        roundsCount = rounds.length;
        matchesCreated = matches.length;
      } else {
        // Copa league_knockout — Stage 1: LEAGUE
        const initialClubIds = initialSlots.map((s) => s.clubId);
        const schedule = generateRoundRobinSchedule({
          clubIds: initialClubIds,
          matchFormat: rules.matchFormat,
          alternateHomeAway: true,
        });
        const timelines = computeStageRoundTimelines({
          totalRounds: schedule.totalRounds,
          scheduleConfig: competition.scheduleConfig,
          timezone: fed.timezone,
          postRoundGraceHours: matchReporting.postRoundGraceHours,
          startedAt: now,
        });
        const rounds = timelines.map(
          (tl) =>
            new CompetitionRound(
              {
                federationId: request.federationId,
                seasonId: season.id,
                competitionId: competition.id,
                stageId: stage1.id,
                roundNumber: tl.roundNumber,
                label: `Fase de Liga — Rodada ${tl.roundNumber}`,
                opensAt: tl.opensAt,
                closesAt: tl.closesAt,
                graceEndsAt: tl.graceEndsAt,
                status: tl.status,
                createdAt: now,
                updatedAt: now,
              },
              this.random.uuid(),
            ),
        );
        const roundByNumber = new Map(rounds.map((r) => [r.roundNumber, r]));

        const standings = initialClubIds.map(
          (clubId, idx) =>
            new StageStanding(
              {
                federationId: request.federationId,
                seasonId: season.id,
                competitionId: competition.id,
                stageId: stage1.id,
                groupId: null,
                clubId,
                position: idx + 1,
                createdAt: now,
                updatedAt: now,
              },
              this.random.uuid(),
            ),
        );
        const matches: CreateScheduledMatchRecord[] = schedule.matches.map(
          (fixture) => ({
            id: this.random.uuid(),
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            stageId: stage1.id,
            competitionRoundId:
              roundByNumber.get(fixture.roundNumber)?.id ?? null,
            groupId: null,
            knockoutTieId: null,
            legNumber: null,
            roundNumber: fixture.roundNumber,
            homeClubId: fixture.homeClubId,
            awayClubId: fixture.awayClubId,
            createdAt: now,
          }),
        );

        await this.standingsRepository.upsertManyStandings(standings);
        await this.standingsRepository.createManyRounds(rounds);
        await this.standingsRepository.createManyScheduledMatches(matches);
        roundsCount = rounds.length;
        matchesCreated = matches.length;
      }

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'COMPETITION_STARTED',
        entityType: 'Competition',
        entityId: competition.id,
        after: {
          competitionName: competition.name,
          kind: competition.kind,
          format: competition.format,
          seasonId: season.id,
          activeStageId: stage1.id,
          participantsCount: persistedParticipants.length,
          roundsCount,
          matchesCreated,
        },
        ipAddress: request.ipAddress ?? null,
      });

      return {
        competitionId: competition.id,
        status: 'active',
        activeStageId: stage1.id,
        roundsCount,
        matchesCreated,
        participantsCount: persistedParticipants.length,
      };
    });
  }
}
