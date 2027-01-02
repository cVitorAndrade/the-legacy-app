import {
  MATCH_EVENT_TYPES,
  MATCH_GOAL_STYLES,
  MAX_MATCH_EVENT_MINUTE,
  MIN_MATCH_EVENT_MINUTE,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_EVENT_TYPES = new Set<string>(MATCH_EVENT_TYPES);
const VALID_GOAL_STYLES = new Set<string>(MATCH_GOAL_STYLES);

export interface MatchEventProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  clubId: string;
  playerId: string | null;
  relatedPlayerId: string | null;
  type: ContractMatchEventType;
  goalStyle: ContractMatchGoalStyle | null;
  minute: number | null;
  createdAt: Date;
}

/**
 * Regra: MAT-EVT-01, MAT-DIS-01, T04-06, T04-09 (A09-06, A18-04, A18-12)
 * - `playerId` é obrigatório em todos os eventos exceto `own_goal`;
 * - Em `own_goal`, `clubId` é sempre o clube beneficiado pelo gol no placar;
 * - Assistência (`relatedPlayerId`) permitida em `goal` com `goalStyle` `normal` ou `free_kick`, nunca em `penalty` nem igual a `playerId`.
 */
export class MatchEvent {
  private _id: string;
  private props: MatchEventProps;

  constructor(
    props: Replace<
      MatchEventProps,
      {
        playerId?: string | null;
        relatedPlayerId?: string | null;
        goalStyle?: ContractMatchGoalStyle | null;
        minute?: number | null;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.clubId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchEvent.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_EVENT_TYPES.has(props.type)) {
      throw new DomainError(
        `Tipo de evento inválido em MatchEvent: "${String(props.type)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const playerId = props.playerId?.trim() || null;
    if (props.type !== 'own_goal' && playerId === null) {
      throw new DomainError(
        `playerId é obrigatório para eventos do tipo "${props.type}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const goalStyle = props.goalStyle ?? null;
    if (props.type === 'goal') {
      if (goalStyle !== null && !VALID_GOAL_STYLES.has(goalStyle)) {
        throw new DomainError(`goalStyle inválido: "${String(goalStyle)}".`, {
          code: 'MATCH_REPORT_VALIDATION_FAILED',
        });
      }
    } else if (goalStyle !== null) {
      throw new DomainError(
        'goalStyle só pode ser informado em eventos do tipo "goal".',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    // Regra: T04-09, MAT-EVT-01 — assistência liberada em `normal` e `free_kick`, proibida em `penalty` e auto-assistência
    const relatedPlayerId = props.relatedPlayerId?.trim() || null;
    if (relatedPlayerId !== null) {
      if (props.type !== 'goal') {
        throw new DomainError(
          'Assistência (relatedPlayerId) só pode ser vinculada a eventos do tipo "goal".',
          { code: 'MATCH_REPORT_VALIDATION_FAILED' },
        );
      }
      if (goalStyle === 'penalty') {
        throw new DomainError(
          'Gols de pênalti não podem registrar assistência.',
          { code: 'MATCH_REPORT_VALIDATION_FAILED' },
        );
      }
      if (relatedPlayerId === playerId) {
        throw new DomainError(
          'O autor do gol não pode registrar assistência para si mesmo.',
          { code: 'MATCH_REPORT_VALIDATION_FAILED' },
        );
      }
    }

    const minute = props.minute ?? null;
    if (
      minute !== null &&
      (!Number.isInteger(minute) ||
        minute < MIN_MATCH_EVENT_MINUTE ||
        minute > MAX_MATCH_EVENT_MINUTE)
    ) {
      throw new DomainError(
        `minute deve estar entre ${MIN_MATCH_EVENT_MINUTE} e ${MAX_MATCH_EVENT_MINUTE}.`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      clubId: props.clubId.trim(),
      playerId,
      relatedPlayerId,
      type: props.type,
      goalStyle,
      minute,
      createdAt: props.createdAt ?? new Date(),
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
  get matchId(): string {
    return this.props.matchId;
  }
  get clubId(): string {
    return this.props.clubId;
  }
  get playerId(): string | null {
    return this.props.playerId;
  }
  get relatedPlayerId(): string | null {
    return this.props.relatedPlayerId;
  }
  get type(): ContractMatchEventType {
    return this.props.type;
  }
  get goalStyle(): ContractMatchGoalStyle | null {
    return this.props.goalStyle;
  }
  get minute(): number | null {
    return this.props.minute;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
