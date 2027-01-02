import {
  KNOCKOUT_DECIDED_BY_VALUES,
  KNOCKOUT_LEGS_FORMATS,
  KNOCKOUT_ROUND_TYPES,
  KNOCKOUT_TIE_SLOTS,
  KNOCKOUT_TIE_STATUSES,
  MAX_MATCH_PENALTIES_SCORE,
  MIN_MATCH_PENALTIES_SCORE,
  type KnockoutDecidedBy,
  type KnockoutLegsFormat,
  type KnockoutRoundType,
  type KnockoutTieSlot,
  type KnockoutTieStatus,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_ROUND_TYPES = new Set<string>(KNOCKOUT_ROUND_TYPES);
const VALID_LEGS_FORMATS = new Set<string>(KNOCKOUT_LEGS_FORMATS);
const VALID_TIE_STATUSES = new Set<string>(KNOCKOUT_TIE_STATUSES);
const VALID_TIE_SLOTS = new Set<string>(KNOCKOUT_TIE_SLOTS);
const VALID_DECIDED_BY = new Set<string>(KNOCKOUT_DECIDED_BY_VALUES);

export interface KnockoutRoundProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  name: string;
  shortName: string;
  roundOrder: number;
  roundType: KnockoutRoundType;
  legsFormat: KnockoutLegsFormat;
  isThirdPlace: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: CMP-FMT-01 (A17-12)
 */
export class KnockoutRound {
  private _id: string;
  private props: KnockoutRoundProps;

  constructor(
    props: Replace<
      KnockoutRoundProps,
      {
        isThirdPlace?: boolean;
        version?: number;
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
      !props.stageId.trim()
    ) {
      throw new DomainError(
        'federationId, seasonId, competitionId e stageId são obrigatórios para KnockoutRound.',
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }

    const name = props.name.trim();
    const shortName = props.shortName.trim();
    if (name.length < 1 || name.length > 80) {
      throw new DomainError(
        'O nome da rodada eliminatória deve ter entre 1 e 80 caracteres.',
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }
    if (shortName.length < 1 || shortName.length > 20) {
      throw new DomainError(
        'A sigla da rodada eliminatória deve ter entre 1 e 20 caracteres.',
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }
    if (!Number.isInteger(props.roundOrder) || props.roundOrder < 1) {
      throw new DomainError('roundOrder deve ser inteiro >= 1.', {
        code: 'INVALID_KNOCKOUT_ROUND',
      });
    }
    if (!VALID_ROUND_TYPES.has(props.roundType)) {
      throw new DomainError(
        `roundType inválido em KnockoutRound: "${String(props.roundType)}".`,
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }
    if (!VALID_LEGS_FORMATS.has(props.legsFormat)) {
      throw new DomainError(
        `legsFormat inválido em KnockoutRound: "${String(props.legsFormat)}".`,
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }

    const expectedThirdPlace = props.roundType === 'third_place';
    const isThirdPlace = props.isThirdPlace ?? expectedThirdPlace;
    if (isThirdPlace !== expectedThirdPlace) {
      throw new DomainError(
        'isThirdPlace deve coincidir exatamente com roundType === "third_place".',
        { code: 'INVALID_KNOCKOUT_ROUND' },
      );
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version deve ser inteiro >= 1.', {
        code: 'INVALID_KNOCKOUT_ROUND',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      name,
      shortName,
      roundOrder: props.roundOrder,
      roundType: props.roundType,
      legsFormat: props.legsFormat,
      isThirdPlace,
      version,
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
  get stageId(): string {
    return this.props.stageId;
  }
  get name(): string {
    return this.props.name;
  }
  get shortName(): string {
    return this.props.shortName;
  }
  get roundOrder(): number {
    return this.props.roundOrder;
  }
  get roundType(): KnockoutRoundType {
    return this.props.roundType;
  }
  get legsFormat(): KnockoutLegsFormat {
    return this.props.legsFormat;
  }
  get isThirdPlace(): boolean {
    return this.props.isThirdPlace;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}

export interface KnockoutTieProps {
  federationId: string;
  seasonId: string;
  competitionId: string;
  stageId: string;
  roundId: string;
  tieCode: string;
  slotOrder: number;
  status: KnockoutTieStatus;
  isBye: boolean;
  homeClubId: string | null;
  awayClubId: string | null;
  homeSeedLabel: string;
  awaySeedLabel: string;
  nextTieId: string | null;
  nextTieSlot: KnockoutTieSlot | null;
  loserNextTieId: string | null;
  loserNextTieSlot: KnockoutTieSlot | null;
  aggregateHome: number | null;
  aggregateAway: number | null;
  penaltiesHome: number | null;
  penaltiesAway: number | null;
  winnerClubId: string | null;
  loserClubId: string | null;
  decidedBy: KnockoutDecidedBy | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: CMP-FMT-01, MAT-WO-01 (A17-12)
 * Espelha estritamente as constraints SQL de `knockout_ties` (M10).
 */
export class KnockoutTie {
  private _id: string;
  private props: KnockoutTieProps;

  constructor(
    props: Replace<
      KnockoutTieProps,
      {
        status?: KnockoutTieStatus;
        isBye?: boolean;
        homeClubId?: string | null;
        awayClubId?: string | null;
        nextTieId?: string | null;
        nextTieSlot?: KnockoutTieSlot | null;
        loserNextTieId?: string | null;
        loserNextTieSlot?: KnockoutTieSlot | null;
        aggregateHome?: number | null;
        aggregateAway?: number | null;
        penaltiesHome?: number | null;
        penaltiesAway?: number | null;
        winnerClubId?: string | null;
        loserClubId?: string | null;
        decidedBy?: KnockoutDecidedBy | null;
        version?: number;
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
      !props.stageId.trim() ||
      !props.roundId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em KnockoutTie.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }

    const resolvedId = id ?? randomUUID();
    const tieCode = props.tieCode.trim();
    const homeSeedLabel = props.homeSeedLabel.trim();
    const awaySeedLabel = props.awaySeedLabel.trim();
    if (tieCode.length < 1 || tieCode.length > 24) {
      throw new DomainError('tieCode deve ter entre 1 e 24 caracteres.', {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }
    if (
      homeSeedLabel.length < 1 ||
      homeSeedLabel.length > 80 ||
      awaySeedLabel.length < 1 ||
      awaySeedLabel.length > 80
    ) {
      throw new DomainError(
        'homeSeedLabel e awaySeedLabel devem ter entre 1 e 80 caracteres.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (!Number.isInteger(props.slotOrder) || props.slotOrder < 1) {
      throw new DomainError('slotOrder deve ser inteiro >= 1.', {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }

    const status = props.status ?? 'tbd';
    if (!VALID_TIE_STATUSES.has(status)) {
      throw new DomainError(`status inválido em KnockoutTie: "${status}".`, {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }

    const isBye = props.isBye ?? false;
    const homeClubId = props.homeClubId?.trim() || null;
    const awayClubId = props.awayClubId?.trim() || null;
    const nextTieId = props.nextTieId?.trim() || null;
    const nextTieSlot = props.nextTieSlot ?? null;
    const loserNextTieId = props.loserNextTieId?.trim() || null;
    const loserNextTieSlot = props.loserNextTieSlot ?? null;
    const aggregateHome = props.aggregateHome ?? null;
    const aggregateAway = props.aggregateAway ?? null;
    const penaltiesHome = props.penaltiesHome ?? null;
    const penaltiesAway = props.penaltiesAway ?? null;
    const winnerClubId = props.winnerClubId?.trim() || null;
    const loserClubId = props.loserClubId?.trim() || null;
    const decidedBy = props.decidedBy ?? null;
    const version = props.version ?? 1;

    if (
      homeClubId !== null &&
      awayClubId !== null &&
      homeClubId === awayClubId
    ) {
      throw new DomainError(
        'Um confronto eliminatório não pode ter o mesmo clube como mandante e visitante.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      winnerClubId !== null &&
      loserClubId !== null &&
      winnerClubId === loserClubId
    ) {
      throw new DomainError(
        'winnerClubId e loserClubId devem ser clubes distintos.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      winnerClubId !== null &&
      winnerClubId !== homeClubId &&
      winnerClubId !== awayClubId
    ) {
      throw new DomainError(
        'winnerClubId deve pertencer ao confronto eliminatório.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      loserClubId !== null &&
      loserClubId !== homeClubId &&
      loserClubId !== awayClubId
    ) {
      throw new DomainError(
        'loserClubId deve pertencer ao confronto eliminatório.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }

    if (nextTieId === resolvedId || loserNextTieId === resolvedId) {
      throw new DomainError(
        'Um confronto eliminatório não pode apontar para si mesmo.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      (nextTieId === null) !== (nextTieSlot === null) ||
      (nextTieSlot !== null && !VALID_TIE_SLOTS.has(nextTieSlot)) ||
      (loserNextTieId === null) !== (loserNextTieSlot === null) ||
      (loserNextTieSlot !== null && !VALID_TIE_SLOTS.has(loserNextTieSlot))
    ) {
      throw new DomainError(
        'nextTieId/nextTieSlot e loserNextTieId/loserNextTieSlot devem estar em par consistente.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }

    if (decidedBy !== null && !VALID_DECIDED_BY.has(decidedBy)) {
      throw new DomainError(`decidedBy inválido: "${String(decidedBy)}".`, {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }

    if (status === 'finished') {
      if (
        winnerClubId === null ||
        decidedBy === null ||
        (!isBye &&
          (homeClubId === null || awayClubId === null || loserClubId === null))
      ) {
        throw new DomainError(
          'Confronto eliminatório finalizado exige winnerClubId, decidedBy e (quando não-bye) ambos os clubes e loserClubId.',
          { code: 'INVALID_KNOCKOUT_TIE' },
        );
      }
    } else if (
      winnerClubId !== null ||
      loserClubId !== null ||
      decidedBy !== null
    ) {
      throw new DomainError(
        'Confronto eliminatório não finalizado não pode definir winnerClubId, loserClubId ou decidedBy.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }

    if (isBye) {
      if (
        (homeClubId !== null && awayClubId !== null) ||
        loserClubId !== null ||
        (decidedBy !== null && decidedBy !== 'bye')
      ) {
        throw new DomainError(
          'Confronto com isBye = true deve possuir no máximo 1 clube, sem loserClubId e decidedBy "bye".',
          { code: 'INVALID_KNOCKOUT_TIE' },
        );
      }
    } else if (decidedBy === 'bye') {
      throw new DomainError('decidedBy = "bye" exige isBye = true.', {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }

    if ((aggregateHome === null) !== (aggregateAway === null)) {
      throw new DomainError(
        'aggregateHome e aggregateAway devem ser preenchidos ou nulos em conjunto.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      aggregateHome !== null &&
      aggregateAway !== null &&
      (!Number.isInteger(aggregateHome) ||
        !Number.isInteger(aggregateAway) ||
        aggregateHome < 0 ||
        aggregateAway < 0)
    ) {
      throw new DomainError(
        'aggregateHome e aggregateAway devem ser inteiros >= 0.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }

    if ((penaltiesHome === null) !== (penaltiesAway === null)) {
      throw new DomainError(
        'penaltiesHome e penaltiesAway devem ser preenchidos ou nulos em conjunto.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      penaltiesHome !== null &&
      penaltiesAway !== null &&
      (!Number.isInteger(penaltiesHome) ||
        !Number.isInteger(penaltiesAway) ||
        penaltiesHome < MIN_MATCH_PENALTIES_SCORE ||
        penaltiesHome > MAX_MATCH_PENALTIES_SCORE ||
        penaltiesAway < MIN_MATCH_PENALTIES_SCORE ||
        penaltiesAway > MAX_MATCH_PENALTIES_SCORE ||
        penaltiesHome === penaltiesAway)
    ) {
      throw new DomainError(
        'Placar de pênaltis inválido em KnockoutTie (deve estar em 0..50 e sem empate).',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (
      decidedBy === 'penalties' &&
      (penaltiesHome === null || penaltiesAway === null)
    ) {
      throw new DomainError(
        'decidedBy = "penalties" exige placar de pênaltis preenchido.',
        { code: 'INVALID_KNOCKOUT_TIE' },
      );
    }
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version deve ser inteiro >= 1.', {
        code: 'INVALID_KNOCKOUT_TIE',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = resolvedId;
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      competitionId: props.competitionId.trim(),
      stageId: props.stageId.trim(),
      roundId: props.roundId.trim(),
      tieCode,
      slotOrder: props.slotOrder,
      status,
      isBye,
      homeClubId,
      awayClubId,
      homeSeedLabel,
      awaySeedLabel,
      nextTieId,
      nextTieSlot,
      loserNextTieId,
      loserNextTieSlot,
      aggregateHome,
      aggregateAway,
      penaltiesHome,
      penaltiesAway,
      winnerClubId,
      loserClubId,
      decidedBy,
      version,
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
  get stageId(): string {
    return this.props.stageId;
  }
  get roundId(): string {
    return this.props.roundId;
  }
  get tieCode(): string {
    return this.props.tieCode;
  }
  get slotOrder(): number {
    return this.props.slotOrder;
  }
  get status(): KnockoutTieStatus {
    return this.props.status;
  }
  get isBye(): boolean {
    return this.props.isBye;
  }
  get homeClubId(): string | null {
    return this.props.homeClubId;
  }
  get awayClubId(): string | null {
    return this.props.awayClubId;
  }
  get homeSeedLabel(): string {
    return this.props.homeSeedLabel;
  }
  get awaySeedLabel(): string {
    return this.props.awaySeedLabel;
  }
  get nextTieId(): string | null {
    return this.props.nextTieId;
  }
  get nextTieSlot(): KnockoutTieSlot | null {
    return this.props.nextTieSlot;
  }
  get loserNextTieId(): string | null {
    return this.props.loserNextTieId;
  }
  get loserNextTieSlot(): KnockoutTieSlot | null {
    return this.props.loserNextTieSlot;
  }
  get aggregateHome(): number | null {
    return this.props.aggregateHome;
  }
  get aggregateAway(): number | null {
    return this.props.aggregateAway;
  }
  get penaltiesHome(): number | null {
    return this.props.penaltiesHome;
  }
  get penaltiesAway(): number | null {
    return this.props.penaltiesAway;
  }
  get winnerClubId(): string | null {
    return this.props.winnerClubId;
  }
  get loserClubId(): string | null {
    return this.props.loserClubId;
  }
  get decidedBy(): KnockoutDecidedBy | null {
    return this.props.decidedBy;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
