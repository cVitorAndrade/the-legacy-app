import {
  COMPETITION_PARTICIPANT_ORIGIN_TYPES,
  QUALIFICATION_ENTRY_STAGES,
  type CompetitionParticipantOriginType,
  type QualificationEntryStage,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_ORIGINS = new Set<string>(COMPETITION_PARTICIPANT_ORIGIN_TYPES);
const VALID_ENTRIES = new Set<string>(QUALIFICATION_ENTRY_STAGES);

export interface CompetitionParticipantProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  clubId: string;
  qualificationRuleId: string | null;
  originType: CompetitionParticipantOriginType;
  originPosition: number | null;
  manualOrder: number | null;
  seedRank: number | null;
  entryStage: QualificationEntryStage;
  drawSeed: string | null;
  confirmedByUserId: string | null;
  confirmedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: CMP-QLF-01, CMP-QLF-02, CMP-QLF-03 (A06-07, A17-12)
 * Representa um clube oficialmente inscrito em uma edição de competição (liga ou copa).
 */
export class CompetitionParticipant {
  private _id: string;
  private props: CompetitionParticipantProps;

  constructor(
    props: Replace<
      CompetitionParticipantProps,
      {
        qualificationRuleId?: string | null;
        originPosition?: number | null;
        manualOrder?: number | null;
        seedRank?: number | null;
        entryStage?: QualificationEntryStage;
        drawSeed?: string | null;
        confirmedByUserId?: string | null;
        confirmedAt?: Date;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.competitionId.trim() ||
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId, competitionId e clubId são obrigatórios para inscrever um participante.',
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }

    if (!VALID_ORIGINS.has(props.originType)) {
      throw new DomainError(
        `originType inválido para participante de competição: "${String(props.originType)}".`,
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }

    const entryStage = props.entryStage ?? 'initial';
    if (!VALID_ENTRIES.has(entryStage)) {
      throw new DomainError(
        `entryStage inválido para participante de competição: "${String(entryStage)}".`,
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }

    const originPosition = props.originPosition ?? null;
    if (
      originPosition !== null &&
      (!Number.isInteger(originPosition) || originPosition < 1)
    ) {
      throw new DomainError('originPosition deve ser inteiro >= 1.', {
        code: 'INVALID_COMPETITION_PARTICIPANT',
      });
    }

    const manualOrder = props.manualOrder ?? null;
    if (
      manualOrder !== null &&
      (!Number.isInteger(manualOrder) || manualOrder < 1)
    ) {
      throw new DomainError('manualOrder deve ser inteiro >= 1.', {
        code: 'INVALID_COMPETITION_PARTICIPANT',
      });
    }

    const seedRank = props.seedRank ?? null;
    if (seedRank !== null && (!Number.isInteger(seedRank) || seedRank < 1)) {
      throw new DomainError('seedRank deve ser inteiro >= 1.', {
        code: 'INVALID_COMPETITION_PARTICIPANT',
      });
    }

    const drawSeed =
      props.drawSeed !== undefined && props.drawSeed !== null
        ? props.drawSeed.trim()
        : null;
    if (drawSeed !== null && drawSeed.length === 0) {
      throw new DomainError(
        'drawSeed não pode ser string vazia quando fornecido.',
        { code: 'INVALID_COMPETITION_PARTICIPANT' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      clubId: props.clubId.trim(),
      qualificationRuleId: props.qualificationRuleId?.trim() || null,
      originType: props.originType,
      originPosition,
      manualOrder,
      seedRank,
      entryStage,
      drawSeed,
      confirmedByUserId: props.confirmedByUserId?.trim() || null,
      confirmedAt: props.confirmedAt ?? now,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get seasonId(): string {
    return this.props.seasonId;
  }
  get competitionId(): string {
    return this.props.competitionId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get qualificationRuleId(): string | null {
    return this.props.qualificationRuleId;
  }
  get originType(): CompetitionParticipantOriginType {
    return this.props.originType;
  }
  get originPosition(): number | null {
    return this.props.originPosition;
  }
  get manualOrder(): number | null {
    return this.props.manualOrder;
  }
  get seedRank(): number | null {
    return this.props.seedRank;
  }
  get entryStage(): QualificationEntryStage {
    return this.props.entryStage;
  }
  get drawSeed(): string | null {
    return this.props.drawSeed;
  }
  get confirmedByUserId(): string | null {
    return this.props.confirmedByUserId;
  }
  get confirmedAt(): Date {
    return this.props.confirmedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
