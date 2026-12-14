import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import {
  ClubDrawPairRecord,
  MAX_CLUB_DRAW_SEED_LENGTH,
} from '../services/club-draw.service';

export const CLUB_DRAW_SESSION_STATUSES = [
  'lobby',
  'locked',
  'cancelled',
] as const;

export type ClubDrawSessionStatus = (typeof CLUB_DRAW_SESSION_STATUSES)[number];

const VALID_STATUSES = new Set<string>(CLUB_DRAW_SESSION_STATUSES);

export interface ClubDrawSessionProps {
  federationId: string;
  seasonId: string;
  seed: string;
  fingerprint: string | null;
  respectDivisions: boolean;
  status: ClubDrawSessionStatus;
  pairs: ClubDrawPairRecord[];
  executedByUserId: string | null;
  executedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Regra: FED-MEM-05
export class ClubDrawSession {
  private readonly _id: string;
  private readonly props: ClubDrawSessionProps;

  constructor(
    props: Replace<
      ClubDrawSessionProps,
      {
        fingerprint?: string | null;
        respectDivisions?: boolean;
        status?: ClubDrawSessionStatus;
        pairs?: ClubDrawPairRecord[];
        executedByUserId?: string | null;
        executedAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const seasonId = props.seasonId.trim();
    if (!federationId || !seasonId) {
      throw new DomainError(
        'federationId e seasonId são obrigatórios na sessão de sorteio.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    const seed = props.seed.trim();
    if (seed.length < 1 || seed.length > MAX_CLUB_DRAW_SEED_LENGTH) {
      throw new DomainError(
        `A seed do sorteio deve ter entre 1 e ${MAX_CLUB_DRAW_SEED_LENGTH} caracteres.`,
        { code: 'INVALID_CLUB_DRAW_SEED' },
      );
    }

    const status = props.status ?? 'lobby';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de sessão de sorteio inválido.', {
        code: 'INVALID_CLUB_DRAW_SESSION',
      });
    }

    const fingerprint = props.fingerprint?.trim() || null;
    const executedByUserId = props.executedByUserId?.trim() || null;
    const executedAt = props.executedAt ?? null;

    if (status === 'locked' && (!fingerprint || executedAt === null)) {
      throw new DomainError(
        'Sessão de sorteio travada exige fingerprint e executedAt.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }
    if (
      status !== 'locked' &&
      (executedAt !== null || executedByUserId !== null)
    ) {
      throw new DomainError(
        'Sessão de sorteio não travada não pode possuir dados de execução.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      seasonId,
      seed,
      fingerprint,
      respectDivisions: props.respectDivisions ?? true,
      status,
      pairs: (props.pairs ?? []).map((pair) => ({ ...pair })),
      executedByUserId,
      executedAt,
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
  get seed(): string {
    return this.props.seed;
  }
  get fingerprint(): string | null {
    return this.props.fingerprint;
  }
  get respectDivisions(): boolean {
    return this.props.respectDivisions;
  }
  get status(): ClubDrawSessionStatus {
    return this.props.status;
  }
  get pairs(): ClubDrawPairRecord[] {
    return this.props.pairs.map((pair) => ({ ...pair }));
  }
  get executedByUserId(): string | null {
    return this.props.executedByUserId;
  }
  get executedAt(): Date | null {
    return this.props.executedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  updateSeed(params: { seed: string; now: Date }): ClubDrawSession {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'Não é possível alterar a seed de uma sessão de sorteio já encerrada.',
        { code: 'CLUB_DRAW_ALREADY_LOCKED' },
      );
    }

    return new ClubDrawSession(
      {
        ...this.props,
        seed: params.seed.trim(),
        updatedAt: params.now,
      },
      this._id,
    );
  }

  lock(params: {
    fingerprint: string;
    pairs: ClubDrawPairRecord[];
    executedByUserId: string;
    now: Date;
  }): ClubDrawSession {
    if (this.props.status !== 'lobby') {
      throw new DomainError('Esta sessão de sorteio já foi encerrada.', {
        code: 'CLUB_DRAW_ALREADY_LOCKED',
      });
    }

    return new ClubDrawSession(
      {
        ...this.props,
        status: 'locked',
        fingerprint: params.fingerprint,
        pairs: params.pairs,
        executedByUserId: params.executedByUserId.trim(),
        executedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }
}
