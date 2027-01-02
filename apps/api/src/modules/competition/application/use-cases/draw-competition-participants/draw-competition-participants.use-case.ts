import { Injectable } from '@nestjs/common';
import { MAX_COMPETITION_DRAW_TAG_LENGTH } from '@repo/contracts';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionAlreadyStartedError,
  CompetitionDrawNotAvailableError,
  CompetitionFederationNotFoundError,
  CompetitionManagementForbiddenError,
  CompetitionNotFoundError,
  CompetitionSeasonNotFoundError,
  CompetitionSkippedError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import {
  buildFinishedOriginMaps,
  extractCompetitionStageRules,
} from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { deterministicSha256Hex } from 'src/modules/competition/domain/services/fixture-generator.service';
import {
  drawRandomContingencyParticipants,
  resolveCupQualification,
} from 'src/modules/competition/domain/services/qualification-resolver.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface DrawCompetitionParticipantsRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly ipAddress?: string | null;
  readonly adminTag?: string | null;
}

export interface DrawCompetitionParticipantsResult {
  readonly competitionId: string;
  readonly drawSeed: string;
  readonly drawnClubIds: readonly string[];
  readonly totalResolvedCount: number;
  readonly totalSlots: number;
  readonly canStart: boolean;
}

/**
 * Regra: CMP-QLF-02, MAT-AUT-01, PLT-AUD-01 (A06-01, A17-05)
 * Executa sorteio determinístico auditável (`RANDOM`) para preencher as vagas de
 * origens pendentes de uma copa sem duplicar clubes já resolvidos automaticamente.
 */
@Injectable()
export class DrawCompetitionParticipantsUseCase {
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
    request: DrawCompetitionParticipantsRequest,
  ): Promise<DrawCompetitionParticipantsResult> {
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
    if (competition.kind !== 'cup') {
      throw new CompetitionDrawNotAvailableError(
        'Sorteio de contingência aplica-se exclusivamente a copas.',
      );
    }
    if (competition.status === 'skipped') {
      throw new CompetitionSkippedError(competition.name);
    }
    if (competition.status !== 'pending') {
      throw new CompetitionAlreadyStartedError(
        competition.name,
        competition.status,
      );
    }

    const rules = extractCompetitionStageRules(competition, target.stages);
    if (rules.missingOriginContingency !== 'RANDOM') {
      throw new CompetitionDrawNotAvailableError(
        `A copa "${competition.name}" não está configurada com contingência "RANDOM".`,
      );
    }

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season) {
      throw new CompetitionSeasonNotFoundError();
    }
    if (season.status === 'finished') {
      throw new CompetitionDrawNotAvailableError(
        'Não é possível sortear participantes em uma temporada encerrada.',
      );
    }

    const previousSeason = seasons.find((s) => s.number === season.number - 1);

    const [
      seasonClubs,
      seasonCompetitions,
      seasonStandings,
      seasonFinalTies,
      existingParticipants,
      prevCompetitions,
      prevStandings,
      prevFinalTies,
    ] = await Promise.all([
      this.federationReadPort.listSeasonClubs(request.federationId, season.id),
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

    // Mantém manual_invite já gravado, mas ignora contingency_random anterior para permitir novo sorteio pré-início
    const keptManualInvites = existingParticipants.filter(
      (p) => p.originType === 'manual_invite',
    );
    const baseline = resolveCupQualification({
      competition,
      qualificationRules: target.qualificationRules,
      allSeasonClubIds: seasonClubs.map((c) => c.id),
      clubIdsByDivisionCompetitionId: clubIdsByDivision,
      ...originMaps,
      existingParticipants: keptManualInvites,
    });

    if (baseline.missingContingencySlots <= 0) {
      throw new CompetitionDrawNotAvailableError(
        `A copa "${competition.name}" não possui vagas pendentes de contingência para sorteio.`,
      );
    }

    const alreadySelected = new Set(
      baseline.resolvedSlots.map((slot) => slot.clubId),
    );
    const neededByeSlots = baseline.missingContingencyBye;
    const neededInitialSlots = baseline.missingContingencyInitial;

    // Entropia server-side auditável (Random.uuid + tag opcional -> SHA-256)
    const serverNonce = this.random.uuid();
    const sanitizedTag =
      request.adminTag?.trim().slice(0, MAX_COMPETITION_DRAW_TAG_LENGTH) ?? '';
    const drawSeed = deterministicSha256Hex(
      `${competition.id}:${serverNonce}:${sanitizedTag}`,
    );

    const drawn = drawRandomContingencyParticipants({
      allSeasonClubIds: seasonClubs.map((c) => c.id),
      alreadySelectedClubIds: alreadySelected,
      neededByeSlots,
      neededInitialSlots,
      drawSeed,
    });

    if (drawn.length < baseline.missingContingencySlots) {
      throw new CompetitionDrawNotAvailableError(
        `Clubes elegíveis insuficientes na temporada para sortear ${baseline.missingContingencySlots} vaga(s).`,
      );
    }

    const now = this.clock.now();
    const maxManualOrder = keptManualInvites.reduce(
      (max, p) => Math.max(max, p.manualOrder ?? 0),
      0,
    );
    const drawnEntities = drawn.map(
      (item, idx) =>
        new CompetitionParticipant(
          {
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            clubId: item.clubId,
            originType: 'contingency_random',
            manualOrder: maxManualOrder + idx + 1,
            entryStage: item.entryStage,
            drawSeed,
            confirmedByUserId: request.actorUserId,
            confirmedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          this.random.uuid(),
        ),
    );

    await this.transactionManager.execute(async () => {
      await this.standingsRepository.replaceParticipantsByOriginTypes(
        request.federationId,
        competition.id,
        ['contingency_random', 'contingency_manual'],
        drawnEntities,
      );

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'COMPETITION_PARTICIPANTS_DRAWN',
        entityType: 'Competition',
        entityId: competition.id,
        after: {
          competitionName: competition.name,
          seasonId: season.id,
          drawSeed,
          adminTag: sanitizedTag || null,
          drawnClubIds: drawnEntities.map((e) => e.clubId),
        },
        ipAddress: request.ipAddress ?? null,
      });
    });

    const afterResolution = resolveCupQualification({
      competition,
      qualificationRules: target.qualificationRules,
      allSeasonClubIds: seasonClubs.map((c) => c.id),
      clubIdsByDivisionCompetitionId: clubIdsByDivision,
      ...originMaps,
      existingParticipants: [...keptManualInvites, ...drawnEntities],
    });

    return {
      competitionId: competition.id,
      drawSeed,
      drawnClubIds: drawnEntities.map((e) => e.clubId),
      totalResolvedCount: afterResolution.resolvedCount,
      totalSlots: competition.clubsCount,
      canStart: afterResolution.canStart,
    };
  }
}
