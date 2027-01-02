import {
  CARD_COUNT_SCOPES,
  MAX_PLAYER_SUSPENSION_MATCHES,
  MIN_PLAYER_SUSPENSION_MATCHES,
  PLAYER_SUSPENSION_REASONS,
  PLAYER_SUSPENSION_RESET_RULES,
  PLAYER_SUSPENSION_STATUSES,
  SECOND_YELLOW_SUSPENSION_MATCHES,
  type CardCountScope,
  type PlayerSuspensionReason,
  type PlayerSuspensionResetRule,
  type PlayerSuspensionStatus,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_REASONS = new Set<string>(PLAYER_SUSPENSION_REASONS);
const VALID_SCOPES = new Set<string>(CARD_COUNT_SCOPES);
const VALID_STATUSES = new Set<string>(PLAYER_SUSPENSION_STATUSES);
const VALID_RESET_RULES = new Set<string>(PLAYER_SUSPENSION_RESET_RULES);

export interface PlayerSuspensionProps {
  federationId: string;
  seasonId: string;
  competitionId: string | null;
  playerId: string;
  clubId: string;
  sourceMatchId: string | null;
  sourceEventId: string | null;
  reason: PlayerSuspensionReason;
  cardScopeApplied: CardCountScope;
  matchesRequired: number;
  matchesServed: number;
  status: PlayerSuspensionStatus;
  resetRuleApplied: PlayerSuspensionResetRule | null;
  version: number;
  createdAt: Date;
  resolvedAt: Date | null;
  updatedAt: Date;
}

/**
 * Regra: MAT-DIS-01 (A09-06, A18-07, A18-12, ADR 0005)
 */
export class PlayerSuspension {
  private _id: string;
  private props: PlayerSuspensionProps;

  constructor(
    props: Replace<
      PlayerSuspensionProps,
      {
        competitionId?: string | null;
        sourceMatchId?: string | null;
        sourceEventId?: string | null;
        matchesServed?: number;
        status?: PlayerSuspensionStatus;
        resetRuleApplied?: PlayerSuspensionResetRule | null;
        version?: number;
        createdAt?: Date;
        resolvedAt?: Date | null;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.playerId.trim() ||
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em PlayerSuspension.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_REASONS.has(props.reason)) {
      throw new DomainError(`reason inválido: "${String(props.reason)}".`, {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    if (!VALID_SCOPES.has(props.cardScopeApplied)) {
      throw new DomainError(
        `cardScopeApplied inválido: "${String(props.cardScopeApplied)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const competitionId = props.competitionId?.trim() || null;
    if (
      props.cardScopeApplied === 'per_competition' &&
      competitionId === null
    ) {
      throw new DomainError(
        'Suspensão com escopo per_competition exige competitionId.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (
      props.cardScopeApplied === 'federation_wide' &&
      competitionId !== null
    ) {
      throw new DomainError(
        'Suspensão com escopo federation_wide exige competitionId nulo.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const sourceMatchId = props.sourceMatchId?.trim() || null;
    const sourceEventId = props.sourceEventId?.trim() || null;
    if (props.reason !== 'admin_discipline' && sourceMatchId === null) {
      throw new DomainError(
        'Suspensões geradas por partida exigem sourceMatchId.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (sourceEventId !== null && sourceMatchId === null) {
      throw new DomainError('sourceEventId exige sourceMatchId preenchido.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    if (
      !Number.isInteger(props.matchesRequired) ||
      props.matchesRequired < MIN_PLAYER_SUSPENSION_MATCHES ||
      props.matchesRequired > MAX_PLAYER_SUSPENSION_MATCHES
    ) {
      throw new DomainError(
        `matchesRequired deve estar entre ${MIN_PLAYER_SUSPENSION_MATCHES} e ${MAX_PLAYER_SUSPENSION_MATCHES}.`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    // Regra: MAT-DIS-01 — 2º amarelo gera sempre 1 jogo de suspensão
    if (
      props.reason === 'second_yellow' &&
      props.matchesRequired !== SECOND_YELLOW_SUSPENSION_MATCHES
    ) {
      throw new DomainError(
        'Suspensão por segundo amarelo (second_yellow) exige exatamente 1 jogo.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const matchesServed = props.matchesServed ?? 0;
    if (
      !Number.isInteger(matchesServed) ||
      matchesServed < 0 ||
      matchesServed > props.matchesRequired
    ) {
      throw new DomainError(
        'matchesServed deve estar entre 0 e matchesRequired.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const status = props.status ?? 'active';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError(`status inválido: "${String(status)}".`, {
        code: 'MATCH_STATUS_INVALID',
      });
    }

    const resolvedAt = props.resolvedAt ?? null;
    const resetRuleApplied = props.resetRuleApplied ?? null;
    const now = props.createdAt ?? new Date();

    if ((status === 'active') !== (resolvedAt === null)) {
      throw new DomainError(
        'resolvedAt deve ser nulo exclusivamente quando status === "active".',
        { code: 'MATCH_STATUS_INVALID' },
      );
    }
    if (status === 'served' && matchesServed !== props.matchesRequired) {
      throw new DomainError(
        'Suspensão "served" exige matchesServed === matchesRequired.',
        { code: 'MATCH_STATUS_INVALID' },
      );
    }
    if ((status === 'reset') !== (resetRuleApplied !== null)) {
      throw new DomainError(
        'resetRuleApplied deve ser informado exclusivamente quando status === "reset".',
        { code: 'MATCH_STATUS_INVALID' },
      );
    }
    if (resetRuleApplied !== null && !VALID_RESET_RULES.has(resetRuleApplied)) {
      throw new DomainError(
        `resetRuleApplied inválido: "${String(resetRuleApplied)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (resolvedAt !== null && resolvedAt.getTime() < now.getTime()) {
      throw new DomainError('resolvedAt não pode ser anterior a createdAt.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError(
        'version de PlayerSuspension deve ser inteiro >= 1.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId,
      playerId: props.playerId.trim(),
      clubId: props.clubId.trim(),
      sourceMatchId,
      sourceEventId,
      reason: props.reason,
      cardScopeApplied: props.cardScopeApplied,
      matchesRequired: props.matchesRequired,
      matchesServed,
      status,
      resetRuleApplied,
      version,
      createdAt: now,
      resolvedAt,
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
  get competitionId(): string | null {
    return this.props.competitionId;
  }
  get playerId(): string {
    return this.props.playerId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get sourceMatchId(): string | null {
    return this.props.sourceMatchId;
  }
  get sourceEventId(): string | null {
    return this.props.sourceEventId;
  }
  get reason(): PlayerSuspensionReason {
    return this.props.reason;
  }
  get cardScopeApplied(): CardCountScope {
    return this.props.cardScopeApplied;
  }
  get matchesRequired(): number {
    return this.props.matchesRequired;
  }
  get matchesServed(): number {
    return this.props.matchesServed;
  }
  get status(): PlayerSuspensionStatus {
    return this.props.status;
  }
  get resetRuleApplied(): PlayerSuspensionResetRule | null {
    return this.props.resetRuleApplied;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get resolvedAt(): Date | null {
    return this.props.resolvedAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get remainingMatches(): number {
    if (this.props.status !== 'active') return 0;
    return Math.max(0, this.props.matchesRequired - this.props.matchesServed);
  }

  serveOneMatch(now: Date): PlayerSuspension {
    if (this.props.status !== 'active') {
      return this;
    }
    const nextServed = Math.min(
      this.props.matchesRequired,
      this.props.matchesServed + 1,
    );
    const completed = nextServed >= this.props.matchesRequired;
    return new PlayerSuspension(
      {
        ...this.props,
        matchesServed: nextServed,
        status: completed ? 'served' : 'active',
        resolvedAt: completed ? now : null,
        updatedAt: now,
        version: this.props.version + 1,
      },
      this._id,
    );
  }

  revoke(now: Date): PlayerSuspension {
    if (this.props.status === 'revoked') return this;
    return new PlayerSuspension(
      {
        ...this.props,
        status: 'revoked',
        resetRuleApplied: null,
        resolvedAt: now,
        updatedAt: now,
        version: this.props.version + 1,
      },
      this._id,
    );
  }
}
