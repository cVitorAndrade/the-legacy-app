import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import {
  QUALIFICATION_ENTRY_STAGES,
  QUALIFICATION_SOURCE_TYPES,
  QualificationEntryStage,
  QualificationSourceType,
} from '../enums/competition.enum';

const VALID_SOURCES = new Set<string>(QUALIFICATION_SOURCE_TYPES);
const VALID_ENTRIES = new Set<string>(QUALIFICATION_ENTRY_STAGES);

export interface CompetitionQualificationRuleProps {
  federationId: string;
  targetCompetitionId: string;
  sourceCompetitionId: string | null;
  sourceSeriesId: string | null;
  sourceType: QualificationSourceType;
  positionFrom: number;
  slotsCount: number;
  entryStage: QualificationEntryStage;
  targetStageOrder: number;
  createdAt: Date;
}

export class CompetitionQualificationRule {
  private _id: string;
  private props: CompetitionQualificationRuleProps;

  constructor(
    props: Replace<
      CompetitionQualificationRuleProps,
      {
        sourceCompetitionId?: string | null;
        sourceSeriesId?: string | null;
        positionFrom?: number;
        targetStageOrder?: number;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.targetCompetitionId.trim()) {
      throw new DomainError(
        'federationId e targetCompetitionId são obrigatórios na regra de classificação.',
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    if (!VALID_SOURCES.has(props.sourceType)) {
      throw new DomainError('Origem de classificação inválida.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    if (!VALID_ENTRIES.has(props.entryStage)) {
      throw new DomainError('Etapa de entrada na competição inválida.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    const positionFrom = props.positionFrom ?? 1;
    if (!Number.isInteger(positionFrom) || positionFrom < 1) {
      throw new DomainError('positionFrom deve ser inteiro >= 1.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    if (!Number.isInteger(props.slotsCount) || props.slotsCount < 1) {
      throw new DomainError('slotsCount deve ser inteiro >= 1.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    const targetStageOrder = props.targetStageOrder ?? 1;
    if (!Number.isInteger(targetStageOrder) || targetStageOrder < 1) {
      throw new DomainError('targetStageOrder deve ser inteiro >= 1.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      targetCompetitionId: props.targetCompetitionId.trim(),
      sourceCompetitionId: props.sourceCompetitionId?.trim() || null,
      sourceSeriesId: props.sourceSeriesId?.trim() || null,
      sourceType: props.sourceType,
      positionFrom,
      slotsCount: props.slotsCount,
      entryStage: props.entryStage,
      targetStageOrder,
      createdAt: props.createdAt ?? new Date(),
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get targetCompetitionId(): string {
    return this.props.targetCompetitionId;
  }
  get sourceCompetitionId(): string | null {
    return this.props.sourceCompetitionId;
  }
  get sourceSeriesId(): string | null {
    return this.props.sourceSeriesId;
  }
  get sourceType(): QualificationSourceType {
    return this.props.sourceType;
  }
  get positionFrom(): number {
    return this.props.positionFrom;
  }
  get slotsCount(): number {
    return this.props.slotsCount;
  }
  get entryStage(): QualificationEntryStage {
    return this.props.entryStage;
  }
  get targetStageOrder(): number {
    return this.props.targetStageOrder;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
