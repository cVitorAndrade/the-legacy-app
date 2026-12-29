import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import { CLUB_DRAW_MODES, ClubDrawMode } from '../enums/federation.enum';
import {
  CLUB_DRAW_SESSION_STATUSES,
  ClubDrawPairRecord,
  ClubDrawSessionStatus,
  MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH,
  MAX_CLUB_DRAW_SEED_LENGTH,
  MAX_CLUB_DRAW_SERVER_NONCE_LENGTH,
  MIN_CLUB_DRAW_SERVER_NONCE_LENGTH,
} from '../services/club-draw.service';

export { CLUB_DRAW_SESSION_STATUSES, type ClubDrawSessionStatus };

const VALID_STATUSES = new Set<string>(CLUB_DRAW_SESSION_STATUSES);
const VALID_DRAW_MODES = new Set<string>(CLUB_DRAW_MODES);
const MIN_FINGERPRINT_LENGTH = 12;

export interface ClubDrawSessionProps {
  federationId: string;
  seasonId: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  seed: string;
  serverNonce: string | null;
  fingerprint: string | null;
  respectDivisions: boolean;
  status: ClubDrawSessionStatus;
  pairs: ClubDrawPairRecord[];
  unassignedClubIds: string[];
  unassignedMemberIds: string[];
  executedByUserId: string | null;
  executedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function normalizeIdList(values: readonly string[], field: string): string[] {
  const result: string[] = [];
  for (const item of values) {
    const trimmed = item.trim();
    if (!trimmed) {
      throw new DomainError(
        `Lista ${field} da sessão de sorteio não pode conter IDs vazios.`,
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }
    result.push(trimmed);
  }
  return result;
}

// Regra: FED-MEM-05 (A13-02, A13-03, A13-04, A13-11)
export class ClubDrawSession {
  private readonly _id: string;
  private readonly props: ClubDrawSessionProps;

  constructor(
    props: Replace<
      ClubDrawSessionProps,
      {
        roundNumber?: number;
        drawMode?: ClubDrawMode;
        serverNonce?: string | null;
        fingerprint?: string | null;
        respectDivisions?: boolean;
        status?: ClubDrawSessionStatus;
        pairs?: ClubDrawPairRecord[];
        unassignedClubIds?: string[];
        unassignedMemberIds?: string[];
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

    const roundNumber = props.roundNumber ?? 1;
    if (!Number.isInteger(roundNumber) || roundNumber < 1) {
      throw new DomainError(
        'Número da rodada do sorteio (roundNumber) deve ser um inteiro >= 1.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    const drawMode: ClubDrawMode =
      props.drawMode ??
      (props.respectDivisions === false ? 'random_all' : 'top_down_divisions');
    if (!VALID_DRAW_MODES.has(drawMode)) {
      throw new DomainError('Modo de sorteio (drawMode) inválido.', {
        code: 'INVALID_CLUB_DRAW_SESSION',
      });
    }

    const derivedRespectDivisions = drawMode !== 'random_all';
    if (
      props.drawMode !== undefined &&
      props.respectDivisions !== undefined &&
      props.respectDivisions !== derivedRespectDivisions
    ) {
      throw new DomainError(
        'respectDivisions contradiz drawMode na sessão de sorteio.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    const seed = props.seed.trim();
    if (seed.length < 1 || seed.length > MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH) {
      throw new DomainError(
        `A seed do sorteio deve ter entre 1 e ${MAX_CLUB_DRAW_EFFECTIVE_SEED_LENGTH} caracteres.`,
        { code: 'INVALID_CLUB_DRAW_SEED' },
      );
    }

    const status = props.status ?? 'lobby';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError('Status de sessão de sorteio inválido.', {
        code: 'INVALID_CLUB_DRAW_SESSION',
      });
    }

    let serverNonce: string | null = null;
    if (props.serverNonce !== undefined && props.serverNonce !== null) {
      const trimmedNonce = props.serverNonce.trim();
      if (
        trimmedNonce.length < MIN_CLUB_DRAW_SERVER_NONCE_LENGTH ||
        trimmedNonce.length > MAX_CLUB_DRAW_SERVER_NONCE_LENGTH
      ) {
        throw new DomainError(
          `serverNonce deve ter entre ${MIN_CLUB_DRAW_SERVER_NONCE_LENGTH} e ${MAX_CLUB_DRAW_SERVER_NONCE_LENGTH} caracteres.`,
          { code: 'INVALID_CLUB_DRAW_SESSION' },
        );
      }
      serverNonce = trimmedNonce;
    }

    const fingerprint = props.fingerprint?.trim() || null;
    const executedByUserId = props.executedByUserId?.trim() || null;
    const executedAt = props.executedAt ?? null;
    const pairs = (props.pairs ?? []).map((pair) => ({ ...pair }));
    const unassignedClubIds = normalizeIdList(
      props.unassignedClubIds ?? [],
      'unassignedClubIds',
    );
    const unassignedMemberIds = normalizeIdList(
      props.unassignedMemberIds ?? [],
      'unassignedMemberIds',
    );

    if (status === 'locked') {
      if (
        !fingerprint ||
        fingerprint.length < MIN_FINGERPRINT_LENGTH ||
        executedAt === null ||
        !executedByUserId ||
        pairs.length < 1
      ) {
        throw new DomainError(
          'Sessão de sorteio travada exige fingerprint válido, executedByUserId, executedAt e ao menos 1 par sorteado.',
          { code: 'INVALID_CLUB_DRAW_SESSION' },
        );
      }
    } else if (
      fingerprint !== null ||
      serverNonce !== null ||
      executedAt !== null ||
      executedByUserId !== null ||
      pairs.length > 0 ||
      unassignedClubIds.length > 0 ||
      unassignedMemberIds.length > 0
    ) {
      throw new DomainError(
        'Sessão de sorteio não travada não pode possuir fingerprint, serverNonce, pares, excedentes ou dados de execução.',
        { code: 'INVALID_CLUB_DRAW_SESSION' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      seasonId,
      roundNumber,
      drawMode,
      seed,
      serverNonce,
      fingerprint,
      respectDivisions: derivedRespectDivisions,
      status,
      pairs,
      unassignedClubIds,
      unassignedMemberIds,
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
  get roundNumber(): number {
    return this.props.roundNumber;
  }
  get drawMode(): ClubDrawMode {
    return this.props.drawMode;
  }
  get seed(): string {
    return this.props.seed;
  }
  get serverNonce(): string | null {
    return this.props.serverNonce;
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
  get unassignedClubIds(): string[] {
    return [...this.props.unassignedClubIds];
  }
  get unassignedMemberIds(): string[] {
    return [...this.props.unassignedMemberIds];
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

    const trimmedSeed = params.seed.trim();
    if (
      trimmedSeed.length < 1 ||
      trimmedSeed.length > MAX_CLUB_DRAW_SEED_LENGTH
    ) {
      throw new DomainError(
        `A seed do sorteio deve ter entre 1 e ${MAX_CLUB_DRAW_SEED_LENGTH} caracteres.`,
        { code: 'INVALID_CLUB_DRAW_SEED' },
      );
    }

    return new ClubDrawSession(
      {
        ...this.props,
        seed: trimmedSeed,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  updateDrawMode(params: {
    drawMode: ClubDrawMode;
    now: Date;
  }): ClubDrawSession {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'Não é possível alterar o modo de uma sessão de sorteio já encerrada.',
        { code: 'CLUB_DRAW_ALREADY_LOCKED' },
      );
    }

    return new ClubDrawSession(
      {
        ...this.props,
        drawMode: params.drawMode,
        respectDivisions: params.drawMode !== 'random_all',
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-05 (A13-11) — cancelamento explícito de sessão em lobby
  cancel(params: { now: Date }): ClubDrawSession {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'Apenas sessões de sorteio em lobby podem ser canceladas.',
        { code: 'CLUB_DRAW_ALREADY_LOCKED' },
      );
    }

    return new ClubDrawSession(
      {
        ...this.props,
        status: 'cancelled',
        updatedAt: params.now,
      },
      this._id,
    );
  }

  lock(params: {
    seed?: string;
    serverNonce?: string | null;
    fingerprint: string;
    pairs: ClubDrawPairRecord[];
    unassignedClubIds?: string[];
    unassignedMemberIds?: string[];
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
        seed: params.seed !== undefined ? params.seed.trim() : this.props.seed,
        serverNonce: params.serverNonce ?? null,
        status: 'locked',
        fingerprint: params.fingerprint,
        pairs: params.pairs,
        unassignedClubIds: params.unassignedClubIds ?? [],
        unassignedMemberIds: params.unassignedMemberIds ?? [],
        executedByUserId: params.executedByUserId.trim(),
        executedAt: params.now,
        updatedAt: params.now,
      },
      this._id,
    );
  }
}
