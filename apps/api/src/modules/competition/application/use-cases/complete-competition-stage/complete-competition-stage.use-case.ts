import { Injectable } from '@nestjs/common';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { CompetitionRepository } from 'src/modules/competition/domain/repositories/competition.repository';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

export interface CompleteCompetitionStageRequest {
  readonly federationId: string;
  readonly competitionId: string;
  readonly stageId: string;
  readonly finishCompetitionIfLastStage?: boolean;
  readonly actorUserId: string | null;
  readonly actorRole: FederationMemberRole | null;
  readonly ipAddress?: string | null;
}

export interface CompleteCompetitionStageResult {
  readonly stageFinished: boolean;
  readonly competitionFinished: boolean;
}

/**
 * Regra: CMP-STG-02, PLT-AUD-01, PLT-TEN-01
 * Encerra formalmente uma etapa concluída da competição (e a competição se for a última etapa ativa),
 * passando pelas invariantes das entidades `CompetitionStage.finish()` e `Competition.finish()`
 * e registrando auditoria. Mantém a fronteira limpa entre `modules/match` e `modules/competition`.
 */
@Injectable()
export class CompleteCompetitionStageUseCase {
  constructor(
    private readonly competitionRepository: CompetitionRepository,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(
    request: CompleteCompetitionStageRequest,
  ): Promise<CompleteCompetitionStageResult> {
    const target = await this.competitionRepository.findById(
      request.federationId,
      request.competitionId,
    );
    if (!target) {
      return { stageFinished: false, competitionFinished: false };
    }

    const stage = target.stages.find((s) => s.id === request.stageId);
    if (!stage || stage.status !== 'active') {
      return { stageFinished: false, competitionFinished: false };
    }

    const now = this.clock.now();
    stage.finish(now);
    const stageFinished = await this.competitionRepository.updateStageStatus(
      request.federationId,
      stage.id,
      'finished',
      now,
      'active',
    );

    let competitionFinished = false;
    const shouldFinishCompetition =
      request.finishCompetitionIfLastStage !== false &&
      target.competition.status === 'active' &&
      target.stages.every((s) => s.id === stage.id || s.status === 'finished');

    if (stageFinished && shouldFinishCompetition) {
      target.competition.finish(now);
      competitionFinished =
        await this.competitionRepository.updateCompetitionStatus(
          request.federationId,
          target.competition.id,
          'finished',
          now,
          'active',
        );
    }

    if (stageFinished || competitionFinished) {
      await this.recordAuditLogUseCase.execute({
        federationId: request.federationId,
        actorUserId: request.actorUserId,
        actorRole: request.actorRole,
        action: competitionFinished
          ? 'COMPETITION_FINISHED'
          : 'COMPETITION_STAGE_FINISHED',
        entityType: competitionFinished ? 'Competition' : 'CompetitionStage',
        entityId: competitionFinished ? target.competition.id : stage.id,
        after: {
          competitionId: target.competition.id,
          competitionName: target.competition.name,
          stageId: stage.id,
          stageName: stage.name,
          stageFinished,
          competitionFinished,
        },
        ipAddress: request.ipAddress ?? null,
      });
    }

    return { stageFinished, competitionFinished };
  }
}
