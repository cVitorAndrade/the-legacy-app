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
  priority: number;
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
        priority?: number;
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

    // Regra: CMP-QLF-03 — ordem de precedência para desempate de vaga duplicada
    const priority = props.priority ?? 0;
    if (!Number.isInteger(priority) || priority < 0) {
      throw new DomainError('priority deve ser inteiro >= 0.', {
        code: 'INVALID_QUALIFICATION_RULE',
      });
    }

    // Regra: CMP-QLF-01, CMP-QLF-02 (A06-02, A06-11) — espelha CHECKs SQL de consistência e anti-auto-referência
    const targetCompetitionId = props.targetCompetitionId.trim();
    const sourceCompetitionId = props.sourceCompetitionId?.trim() || null;

    if (
      sourceCompetitionId !== null &&
      sourceCompetitionId === targetCompetitionId
    ) {
      throw new DomainError(
        'Uma competição não pode se auto-referenciar em regra de classificação.',
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    const requiresSourceCompetition =
      props.sourceType === 'league_positions' ||
      props.sourceType === 'league_all' ||
      props.sourceType === 'cup_champion';

    if (requiresSourceCompetition && sourceCompetitionId === null) {
      throw new DomainError(
        `A origem "${props.sourceType}" exige sourceCompetitionId preenchido.`,
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    if (!requiresSourceCompetition && sourceCompetitionId !== null) {
      throw new DomainError(
        `A origem "${props.sourceType}" não pode definir sourceCompetitionId.`,
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    if (props.sourceType !== 'league_positions' && positionFrom !== 1) {
      throw new DomainError(
        `positionFrom deve ser 1 para origem "${props.sourceType}".`,
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    if (props.sourceType === 'cup_champion' && props.slotsCount > 2) {
      throw new DomainError(
        'A origem "cup_champion" aceita no máximo 2 vagas (campeão e vice).',
        { code: 'INVALID_QUALIFICATION_RULE' },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      targetCompetitionId,
      sourceCompetitionId,
      sourceSeriesId: props.sourceSeriesId?.trim() || null,
      sourceType: props.sourceType,
      positionFrom,
      slotsCount: props.slotsCount,
      entryStage: props.entryStage,
      targetStageOrder,
      priority,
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
  get priority(): number {
    return this.props.priority;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
