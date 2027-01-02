import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';
import {
  COMPETITION_STAGE_TYPES,
  COMPETITION_STATUSES,
  CompetitionStageType,
  CompetitionStatus,
} from '../enums/competition.enum';

const VALID_TYPES = new Set<string>(COMPETITION_STAGE_TYPES);
const VALID_STATUSES = new Set<string>(COMPETITION_STATUSES);

export interface CompetitionStageProps {
  federationId: string;
  competitionId: string;
  order: number;
  name: string;
  type: CompetitionStageType;
  status: CompetitionStatus;
  config: JsonObject;
  createdAt: Date;
  updatedAt: Date;
}

export class CompetitionStage {
  private _id: string;
  private props: CompetitionStageProps;

  constructor(
    props: Replace<
      CompetitionStageProps,
      {
        status?: CompetitionStatus;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.competitionId.trim()) {
      throw new DomainError(
        'federationId e competitionId são obrigatórios para criar uma fase.',
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }

    if (!Number.isInteger(props.order) || props.order < 1) {
      throw new DomainError('A ordem da fase deve ser um inteiro >= 1.', {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }

    if (!VALID_TYPES.has(props.type)) {
      throw new DomainError('Tipo de fase inválido.', {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }

    const name = props.name.trim();
    if (!name) {
      throw new DomainError('O nome da fase é obrigatório.', {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }

    const status = props.status ?? 'pending';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de fase inválido.', {
        code: 'INVALID_COMPETITION_STAGE',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      competitionId: props.competitionId.trim(),
      order: props.order,
      name,
      type: props.type,
      status,
      config: props.config,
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
  get competitionId(): string {
    return this.props.competitionId;
  }
  get order(): number {
    return this.props.order;
  }
  get name(): string {
    return this.props.name;
  }
  get type(): CompetitionStageType {
    return this.props.type;
  }
  get status(): CompetitionStatus {
    return this.props.status;
  }
  get config(): JsonObject {
    return this.props.config;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  start(now: Date): void {
    if (this.props.status === 'skipped') {
      throw new DomainError(
        `A fase "${this.props.name}" está marcada como pulada e não pode ser iniciada.`,
        { code: 'COMPETITION_SKIPPED' },
      );
    }
    if (this.props.status !== 'pending') {
      throw new DomainError(
        `A fase "${this.props.name}" já está com status "${this.props.status}".`,
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }
    this.props.status = 'active';
    this.props.updatedAt = now;
  }

  finish(now: Date): void {
    if (this.props.status !== 'active') {
      throw new DomainError(
        `A fase "${this.props.name}" precisa estar ativa para ser encerrada.`,
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }
    this.props.status = 'finished';
    this.props.updatedAt = now;
  }

  markSkipped(now: Date): void {
    if (this.props.status !== 'pending' && this.props.status !== 'skipped') {
      throw new DomainError(
        `A fase "${this.props.name}" não pode ser marcada como pulada no status "${this.props.status}".`,
        { code: 'INVALID_COMPETITION_STAGE' },
      );
    }
    this.props.status = 'skipped';
    this.props.updatedAt = now;
  }
}
