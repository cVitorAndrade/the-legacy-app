import { Injectable } from '@nestjs/common';
import { extractMatchReportingPublicSummary } from '@repo/contracts';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionNotFoundError,
  CompetitionSeasonNotActiveError,
  CompetitionStageNotReadyError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { extractCompetitionStageRules } from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import {
  deterministicSha256Hex,
  generateKnockoutBracket,
} from 'src/modules/competition/domain/services/fixture-generator.service';
import {
  assignKnockoutSeedRanks,
  type KnockoutByeSeedEntry,
  type Stage1QualifierSeedEntry,
} from 'src/modules/competition/domain/services/qualification-resolver.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface AdvanceCompetitionKnockoutStageRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly actorUserId?: string | null;
  readonly actorRole?: FederationMemberRole | null;
  readonly ipAddress?: string | null;
}

export interface AdvanceCompetitionKnockoutStageResult {
  readonly stage2Id: string;
  readonly knockoutClubsCount: number;
  readonly roundsCreated: number;
  readonly tiesCreated: number;
  readonly matchesCreated: number;
}

/**
 * Regra: CMP-FMT-01, CMP-QLF-01, PLT-AUD-01, A06 Decisão #4 (A17-03, A17-04)
 * Promove uma competição de 2 fases (`points_knockout`, `groups_knockout`, `league_knockout`)
 * da Stage 1 encerrada (0 partidas pendentes) para a Stage 2 (`KNOCKOUT`):
 * - Valida temporada ativa, competição ativa, Stage 1 ativa sem jogos pendentes e transição condicional atômica;
 * - Combina `knockout_bye` (`1..B` por `priority ASC`) + classificados da Stage 1 (`B+1..N` por campanha);
 * - Gera chave `2..140` (com byes/preliminares, 3º lugar e cruzamento `fixed_bracket`), persiste `seedRank` e grava `audit_log`.
 */
@Injectable()
export class AdvanceCompetitionKnockoutStageUseCase {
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
    request: AdvanceCompetitionKnockoutStageRequest,
  ): Promise<AdvanceCompetitionKnockoutStageResult> {
    const fed = await this.federationReadPort.findFederationMeta(
      request.federationId,
    );
    const target = await this.competitionRepository.findById(
      request.federationId,
      request.competitionId,
    );
    if (!fed || !target) {
      throw new CompetitionNotFoundError();
    }

    const { competition } = target;
    if (competition.status !== 'active') {
      throw new CompetitionStageNotReadyError(
        `A competição "${competition.name}" precisa estar ativa para avançar à Stage 2 (status atual: "${competition.status}").`,
      );
    }

    const rules = extractCompetitionStageRules(competition, target.stages);
    const stage1 = rules.stage1;
    const stage2 = rules.knockoutStage;

    if (!stage1 || !stage2 || stage1.id === stage2.id) {
      throw new CompetitionStageNotReadyError(
        `A competição "${competition.name}" não possui Stage 2 eliminatória para avançar.`,
      );
    }

    if (stage1.status !== 'active' || stage2.status !== 'pending') {
      throw new CompetitionStageNotReadyError(
        `A Stage 1 de "${competition.name}" precisa estar ativa e a Stage 2 pendente para avançar.`,
      );
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season || season.status !== 'active') {
      throw new CompetitionSeasonNotActiveError(
        'A temporada precisa estar ativa para promover uma competição à fase eliminatória.',
      );
    }
    const matchReporting = extractMatchReportingPublicSummary(
      season.operationsConfig,
    );

    const [
      existingKoRounds,
      unconfirmedStage1Matches,
      stage1Standings,
      participants,
      seasonClubs,
      stage1Groups,
    ] = await Promise.all([
      this.standingsRepository.findKnockoutRoundsByStage(
        request.federationId,
        stage2.id,
      ),
      this.standingsRepository.countUnconfirmedMatchesByStage(
        request.federationId,
        stage1.id,
      ),
      this.standingsRepository.findStandingsByStage(
        request.federationId,
        stage1.id,
      ),
      this.standingsRepository.findParticipantsByCompetition(
        request.federationId,
        competition.id,
      ),
      this.federationReadPort.listSeasonClubs(
        request.federationId,
        competition.seasonId,
      ),
      stage1.type === 'GROUP_STAGE'
        ? this.standingsRepository.findGroupsByStage(
            request.federationId,
            stage1.id,
          )
        : Promise.resolve([]),
    ]);

    if (existingKoRounds.length > 0) {
      throw new CompetitionStageNotReadyError(
        `A Stage 2 eliminatória de "${competition.name}" já foi gerada.`,
      );
    }

    if (unconfirmedStage1Matches > 0) {
      throw new CompetitionStageNotReadyError(
        `Ainda restam ${unconfirmedStage1Matches} partida(s) não confirmada(s) na Stage 1 de "${competition.name}".`,
      );
    }

    const clubNameById = new Map(seasonClubs.map((c) => [c.id, c.name]));
    const rulePriorityById = new Map(
      target.qualificationRules.map((r) => [r.id, r.priority]),
    );

    // 1. Clubes com knockout_bye (seeds 1..B por priority ASC -> originPosition -> manualOrder)
    const byeEntries: KnockoutByeSeedEntry[] = participants
      .filter((p) => p.entryStage === 'knockout_bye')
      .map((p) => ({
        clubId: p.clubId,
        rulePriority: p.qualificationRuleId
          ? (rulePriorityById.get(p.qualificationRuleId) ?? 999)
          : 999,
        originPosition: p.originPosition,
        manualOrder: p.manualOrder,
        label: `${clubNameById.get(p.clubId) ?? 'Clube'} (Bye)`,
      }));

    // 2. Classificados da Stage 1 (seeds B+1..N) + metadados de grupo para fixed_bracket
    const stage1Qualifiers: Stage1QualifierSeedEntry[] = [];
    const groupMetaByClubId = new Map<
      string,
      { groupOrder: number; rankInGroup: number }
    >();
    if (stage1.type === 'GROUP_STAGE') {
      const groupNameById = new Map(
        stage1Groups.map((g) => [g.id, g.shortName]),
      );
      for (const group of stage1Groups) {
        const rows = stage1Standings
          .filter((s) => s.groupId === group.id)
          .sort((a, b) => a.position - b.position)
          .slice(0, rules.advancePerGroup);
        for (const row of rows) {
          groupMetaByClubId.set(row.clubId, {
            groupOrder: group.order,
            rankInGroup: row.position,
          });
          stage1Qualifiers.push({
            clubId: row.clubId,
            rankInGroupOrLeague: row.position,
            points: row.points,
            won: row.won,
            goalDifference: row.goalDifference,
            goalsFor: row.goalsFor,
            goalsAgainst: row.goalsAgainst,
            yellowCards: row.yellowCards,
            secondYellowCards: row.secondYellowCards,
            redCards: row.redCards,
            label: `${row.position}º Grupo ${groupNameById.get(group.id) ?? group.order}`,
          });
        }
      }
    } else {
      const rows = [...stage1Standings]
        .sort((a, b) => a.position - b.position)
        .slice(0, rules.leagueStageQualifiers);
      for (const row of rows) {
        stage1Qualifiers.push({
          clubId: row.clubId,
          rankInGroupOrLeague: row.position,
          points: row.points,
          won: row.won,
          goalDifference: row.goalDifference,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          yellowCards: row.yellowCards,
          secondYellowCards: row.secondYellowCards,
          redCards: row.redCards,
          label: `${row.position}º Fase Classificatória`,
        });
      }
    }

    const seededClubs = assignKnockoutSeedRanks({
      stageId: stage2.id,
      stage1Type: stage1.type === 'GROUP_STAGE' ? 'GROUP_STAGE' : 'LEAGUE',
      tiebreakers: rules.tiebreakers,
      hasCards: matchReporting.resultDetailLevel === 'full_with_cards',
      byeEntries,
      stage1Qualifiers,
    });

    if (seededClubs.length < 2) {
      throw new CompetitionStageNotReadyError(
        `Classificados insuficientes (${seededClubs.length}) para gerar a Stage 2 eliminatória de "${competition.name}".`,
      );
    }

    const now = this.clock.now();
    const generationSeed = deterministicSha256Hex(
      `${competition.id}:${stage2.id}:${this.random.uuid()}`,
    );
    const bracket = generateKnockoutBracket({
      federationId: request.federationId,
      seasonId: competition.seasonId,
      competitionId: competition.id,
      stageId: stage2.id,
      clubs: seededClubs.map((s) => {
        const gm = groupMetaByClubId.get(s.clubId);
        return {
          clubId: s.clubId,
          seedRank: s.seedRank,
          seedLabel: s.seedLabel,
          groupOrder: gm?.groupOrder ?? null,
          rankInGroup: gm?.rankInGroup ?? null,
        };
      }),
      legsFormat: rules.legsFormat,
      finalLegsFormat: rules.finalLegsFormat,
      thirdPlaceMatch: rules.thirdPlaceMatch,
      seedingMode:
        competition.kind === 'league' ? 'seeded_ranking' : rules.seedingMode,
      seed: generationSeed,
      scheduleConfig: competition.scheduleConfig,
      timezone: fed.timezone,
      postRoundGraceHours: matchReporting.postRoundGraceHours,
      startedAt: now,
      now,
      generateId: () => this.random.uuid(),
    });

    await this.transactionManager.execute(async () => {
      // Regra: consistencia-e-concorrencia — valida máquina de estados no domínio e faz transições condicionais FIRST na tx
      stage1.finish(now);
      stage2.start(now);
      const finishedStage1 = await this.competitionRepository.updateStageStatus(
        request.federationId,
        stage1.id,
        'finished',
        now,
        'active',
      );
      const activatedStage2 =
        await this.competitionRepository.updateStageStatus(
          request.federationId,
          stage2.id,
          'active',
          now,
          'pending',
        );
      if (!finishedStage1 || !activatedStage2) {
        throw new CompetitionStageNotReadyError(
          `A Stage 2 eliminatória de "${competition.name}" já foi iniciada concorrentemente.`,
        );
      }

      await this.standingsRepository.updateParticipantSeedRanks(
        request.federationId,
        competition.id,
        bracket.orderedClubs.map((club) => ({
          clubId: club.clubId,
          seedRank: club.seedRank,
        })),
        now,
      );
      await this.standingsRepository.createManyKnockoutRounds(bracket.rounds);
      await this.standingsRepository.createManyKnockoutTies(bracket.ties);
      await this.standingsRepository.createManyRounds(
        bracket.competitionRounds,
      );
      await this.standingsRepository.createManyScheduledMatches(
        bracket.matches.map((m) => ({
          id: m.id,
          federationId: request.federationId,
          seasonId: competition.seasonId,
          competitionId: competition.id,
          stageId: stage2.id,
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

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId ?? null,
        actorRole: request.actorRole ?? null,
        action: 'COMPETITION_STAGE_ADVANCED',
        entityType: 'Competition',
        entityId: competition.id,
        after: {
          competitionName: competition.name,
          seasonId: competition.seasonId,
          finishedStageId: stage1.id,
          activeStageId: stage2.id,
          knockoutClubsCount: bracket.orderedClubs.length,
          tiesCreated: bracket.ties.length,
          matchesCreated: bracket.matches.length,
        },
        ipAddress: request.ipAddress ?? null,
      });
    });

    return {
      stage2Id: stage2.id,
      knockoutClubsCount: bracket.orderedClubs.length,
      roundsCreated: bracket.rounds.length,
      tiesCreated: bracket.ties.length,
      matchesCreated: bracket.matches.length,
    };
  }
}
