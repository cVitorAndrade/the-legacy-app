import { Injectable } from '@nestjs/common';
import { type QualificationEntryStage } from '@repo/contracts';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import {
  CompetitionAlreadyStartedError,
  CompetitionFederationNotFoundError,
  CompetitionInvalidParticipantsError,
  CompetitionManagementForbiddenError,
  CompetitionNotFoundError,
  CompetitionSeasonNotFoundError,
  CompetitionSkippedError,
} from 'src/modules/competition/application/errors/competition-standings.errors';
import { CompetitionFederationReadPort } from 'src/modules/competition/application/ports/competition-federation-read.port';
import { buildFinishedOriginMaps } from 'src/modules/competition/application/services/competition-config-reader';
import { CompetitionParticipant } from 'src/modules/competition/domain/entities/competition-participant.entity';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { CompetitionStandingsRepository } from 'src/modules/competition/domain/repositories/competition-standings.repository';
import { resolveCupQualification } from 'src/modules/competition/domain/services/qualification-resolver.service';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface SetCompetitionParticipantInput {
  readonly clubId: string;
  readonly entryStage?: QualificationEntryStage;
  readonly qualificationRuleId?: string | null;
}

export interface SetCompetitionParticipantsRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly actorUserId: string;
  readonly actorRole: FederationMemberRole;
  readonly ipAddress?: string | null;
  readonly participants: readonly SetCompetitionParticipantInput[];
}

export interface SetCompetitionParticipantsResult {
  readonly competitionId: string;
  readonly savedCount: number;
  readonly totalResolvedCount: number;
  readonly totalSlots: number;
  readonly canStart: boolean;
}

function isAdminRole(role: FederationMemberRole): boolean {
  return (
    role === FederationMemberRole.OWNER || role === FederationMemberRole.ADMIN
  );
}

/**
 * Regra: CMP-QLF-01, CMP-QLF-02, MAT-AUT-01, PLT-AUD-01 (A06-07, A17-05)
 * Permite a `owner`/`admin` definir os clubes participantes para vagas manuais
 * (`manual_invite` e/ou contingência inaugural `MANUAL`) de uma copa pendente.
 */
@Injectable()
export class SetCompetitionParticipantsUseCase {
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
    request: SetCompetitionParticipantsRequest,
  ): Promise<SetCompetitionParticipantsResult> {
    // Regra: MAT-AUT-01 — gestão de participantes de copa exclusiva de owner/admin (vedada a commissioner)
    if (!isAdminRole(request.actorRole)) {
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
      throw new CompetitionInvalidParticipantsError(
        'Apenas copas suportam definição manual de participantes.',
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

    const seasons = await this.federationReadPort.listSeasonsByFederation(
      request.federationId,
    );
    const season = seasons.find((s) => s.id === competition.seasonId);
    if (!season) {
      throw new CompetitionSeasonNotFoundError();
    }
    if (season.status === 'finished') {
      throw new CompetitionInvalidParticipantsError(
        'Não é possível alterar participantes em uma temporada encerrada.',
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

    const seasonClubIdSet = new Set(seasonClubs.map((c) => c.id));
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

    // Resolve apenas regras automáticas (sem participantes manuais anteriores) para validar vagas disponíveis
    const baseline = resolveCupQualification({
      competition,
      qualificationRules: target.qualificationRules,
      allSeasonClubIds: seasonClubs.map((c) => c.id),
      clubIdsByDivisionCompetitionId: clubIdsByDivision,
      ...originMaps,
      existingParticipants: [],
    });

    if (baseline.effectiveStatus === 'skipped') {
      throw new CompetitionSkippedError(competition.name);
    }

    const manualInviteRules = [...target.qualificationRules]
      .filter((r) => r.sourceType === 'manual_invite')
      .sort((a, b) => a.priority - b.priority);
    const manualInviteRuleById = new Map(
      manualInviteRules.map((r) => [r.id, r]),
    );

    const manualInviteInitialSlots = manualInviteRules
      .filter((r) => r.entryStage === 'initial')
      .reduce((acc, r) => acc + r.slotsCount, 0);
    const manualInviteByeSlots = manualInviteRules
      .filter((r) => r.entryStage === 'knockout_bye')
      .reduce((acc, r) => acc + r.slotsCount, 0);

    const allowManualContingency =
      baseline.missingOriginContingency === 'MANUAL' ||
      (!baseline.hasPendingOrigins &&
        baseline.missingOriginContingency !== 'RANDOM' &&
        baseline.missingContingencySlots > 0);
    const maxManualInitial = allowManualContingency
      ? baseline.missingInitialSlots
      : Math.min(baseline.missingInitialSlots, manualInviteInitialSlots);
    const maxManualBye = allowManualContingency
      ? baseline.missingByeSlots
      : Math.min(baseline.missingByeSlots, manualInviteByeSlots);
    const maxManualTotal = maxManualInitial + maxManualBye;

    if (maxManualTotal === 0) {
      throw new CompetitionInvalidParticipantsError(
        baseline.missingOriginContingency === 'RANDOM'
          ? `A copa "${competition.name}" usa contingência RANDOM — utilize o sorteio auditável em vez de seleção manual.`
          : baseline.hasPendingOrigins
            ? `A copa "${competition.name}" aguarda o encerramento das competições de origem e não possui vagas manuais configuradas.`
            : `Todas as vagas da copa "${competition.name}" já estão preenchidas automaticamente pelas regras de classificação.`,
      );
    }

    if (request.participants.length > maxManualTotal) {
      throw new CompetitionInvalidParticipantsError(
        `Número de participantes enviados (${request.participants.length}) excede as ${maxManualTotal} vagas manuais disponíveis.`,
      );
    }

    const preservedRandom = allowManualContingency
      ? []
      : existingParticipants.filter(
          (p) => p.originType === 'contingency_random',
        );
    const autoClubIds = new Set(baseline.resolvedSlots.map((s) => s.clubId));
    const preservedRandomClubIds = new Set(
      preservedRandom.map((p) => p.clubId),
    );
    const seenInputClubs = new Set<string>();

    // Capacidade restante individual por regra manual_invite (evita concentrar tudo na 1ª regra quando há 2+ regras no mesmo entryStage)
    const remainingByManualRuleId = new Map<string, number>(
      manualInviteRules.map((r) => [r.id, r.slotsCount]),
    );

    const selectedCountByStage: Record<QualificationEntryStage, number> = {
      initial: 0,
      knockout_bye: 0,
    };

    const now = this.clock.now();
    const nextEntities: CompetitionParticipant[] = [];
    // Regra: M10 (competitionId, manualOrder) — continua acima dos contingency_random preservados para jamais colidir
    let manualOrderCounter = preservedRandom.reduce(
      (max, p) => Math.max(max, p.manualOrder ?? 0),
      0,
    );

    for (const item of request.participants) {
      const clubId = item.clubId.trim();
      if (!seasonClubIdSet.has(clubId)) {
        throw new CompetitionInvalidParticipantsError(
          `Clube "${clubId}" não pertence à temporada desta competição.`,
          { clubId },
        );
      }
      if (seenInputClubs.has(clubId)) {
        throw new CompetitionInvalidParticipantsError(
          `Clube "${clubId}" enviado em duplicidade na lista de participantes.`,
          { clubId },
        );
      }
      if (autoClubIds.has(clubId)) {
        throw new CompetitionInvalidParticipantsError(
          `Clube "${clubId}" já está classificado automaticamente para esta copa.`,
          { clubId },
        );
      }
      if (preservedRandomClubIds.has(clubId)) {
        throw new CompetitionInvalidParticipantsError(
          `Clube "${clubId}" já foi sorteado na contingência RANDOM desta copa.`,
          { clubId },
        );
      }
      seenInputClubs.add(clubId);

      const entryStage: QualificationEntryStage = item.entryStage ?? 'initial';
      if (entryStage === 'knockout_bye' && competition.format === 'knockout') {
        throw new CompetitionInvalidParticipantsError(
          'Entrada "knockout_bye" só é permitida em copas de 2 fases.',
        );
      }

      selectedCountByStage[entryStage] += 1;
      if (
        entryStage === 'initial' &&
        selectedCountByStage.initial > maxManualInitial
      ) {
        throw new CompetitionInvalidParticipantsError(
          `Excesso de clubes na fase inicial: máximo de ${maxManualInitial} vaga(s) manual(is).`,
        );
      }
      if (
        entryStage === 'knockout_bye' &&
        selectedCountByStage.knockout_bye > maxManualBye
      ) {
        throw new CompetitionInvalidParticipantsError(
          `Excesso de clubes em knockout_bye: máximo de ${maxManualBye} vaga(s) manual(is).`,
        );
      }

      let originType: 'manual_invite' | 'contingency_manual' =
        'contingency_manual';
      let ruleId: string | null = null;

      if (item.qualificationRuleId) {
        const explicitRule = manualInviteRuleById.get(item.qualificationRuleId);
        if (!explicitRule) {
          throw new CompetitionInvalidParticipantsError(
            `Regra manual_invite "${item.qualificationRuleId}" não existe nesta copa.`,
            { qualificationRuleId: item.qualificationRuleId },
          );
        }
        if (explicitRule.entryStage !== entryStage) {
          throw new CompetitionInvalidParticipantsError(
            `Regra manual_invite "${item.qualificationRuleId}" pertence à fase "${explicitRule.entryStage}", incompatível com "${entryStage}".`,
            { qualificationRuleId: item.qualificationRuleId, entryStage },
          );
        }
        const remaining = remainingByManualRuleId.get(explicitRule.id) ?? 0;
        if (remaining <= 0) {
          throw new CompetitionInvalidParticipantsError(
            `A regra manual_invite "${explicitRule.id}" já atingiu o limite de ${explicitRule.slotsCount} vaga(s).`,
            { qualificationRuleId: explicitRule.id },
          );
        }
        originType = 'manual_invite';
        ruleId = explicitRule.id;
        remainingByManualRuleId.set(explicitRule.id, remaining - 1);
      } else {
        const availableRule = manualInviteRules.find(
          (r) =>
            r.entryStage === entryStage &&
            (remainingByManualRuleId.get(r.id) ?? 0) > 0,
        );
        if (availableRule) {
          originType = 'manual_invite';
          ruleId = availableRule.id;
          remainingByManualRuleId.set(
            availableRule.id,
            (remainingByManualRuleId.get(availableRule.id) ?? 1) - 1,
          );
        } else if (!allowManualContingency) {
          throw new CompetitionInvalidParticipantsError(
            `Não restam vagas de convite manual na fase "${entryStage}".`,
          );
        }
      }

      manualOrderCounter += 1;
      nextEntities.push(
        new CompetitionParticipant(
          {
            federationId: request.federationId,
            seasonId: season.id,
            competitionId: competition.id,
            clubId,
            qualificationRuleId: ruleId,
            originType,
            manualOrder: manualOrderCounter,
            entryStage,
            confirmedByUserId: request.actorUserId,
            confirmedAt: now,
            createdAt: now,
            updatedAt: now,
          },
          this.random.uuid(),
        ),
      );
    }

    const beforeClubIds = existingParticipants.map((p) => ({
      clubId: p.clubId,
      originType: p.originType,
      entryStage: p.entryStage,
    }));

    const originTypesToReplace: Array<
      'manual_invite' | 'contingency_manual' | 'contingency_random'
    > = allowManualContingency
      ? ['manual_invite', 'contingency_manual', 'contingency_random']
      : ['manual_invite', 'contingency_manual'];

    await this.transactionManager.execute(async () => {
      await this.standingsRepository.replaceParticipantsByOriginTypes(
        request.federationId,
        competition.id,
        originTypesToReplace,
        nextEntities,
      );

      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: 'COMPETITION_PARTICIPANTS_UPDATED',
        entityType: 'Competition',
        entityId: competition.id,
        before: { participants: beforeClubIds },
        after: {
          competitionName: competition.name,
          seasonId: season.id,
          participants: nextEntities.map((p) => ({
            clubId: p.clubId,
            originType: p.originType,
            entryStage: p.entryStage,
            manualOrder: p.manualOrder,
          })),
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
      existingParticipants: [...preservedRandom, ...nextEntities],
    });

    return {
      competitionId: competition.id,
      savedCount: nextEntities.length,
      totalResolvedCount: afterResolution.resolvedCount,
      totalSlots: competition.clubsCount,
      canStart: afterResolution.canStart,
    };
  }
}
