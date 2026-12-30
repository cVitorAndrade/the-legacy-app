import type {
  DraftRoomConfigSnapshot,
  DraftSimulationResult,
  DraftTurnSlot,
} from '@repo/draft-core';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import {
  DRAFT_MODES,
  DRAFT_SESSION_KINDS,
  DRAFT_SESSION_STATUSES,
  DraftSessionKind,
  DraftSessionMode,
  DraftSessionStatus,
} from '../enums/draft.enum';

export interface DraftSessionProps {
  federationId: string;
  seasonId: string;
  kind: DraftSessionKind;
  mode: DraftSessionMode;
  status: DraftSessionStatus;
  allowVacantClubs: boolean;
  configVersion: number;
  configSnapshot: DraftRoomConfigSnapshot;
  snapshotFingerprint: string;
  serverNonce?: string | null;
  clubOrder: string[];
  schedule: DraftTurnSlot[];
  currentSlotIndex: number;
  turnStartedAt: Date | null;
  turnEndsAt: Date | null;
  pausedRemainingMs: number | null;
  rerollCount: number;
  balancedPreview: DraftSimulationResult | null;
  sequence: number;
  version: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Entidade agregada raiz da Sala de Draft (`draft_sessions`).
 * Enforça imutabilidade de `configSnapshot` após abertura (`DRF-CFG-01`),
 * máquina de estados explícita (`lobby -> live <-> paused -> completed`)
 * e `sequence`/`version` monotônicos (`AUC-RT-01`).
 */
export class DraftSession {
  public readonly id: string;
  private readonly props: DraftSessionProps;

  constructor(props: DraftSessionProps, id: string) {
    if (!id.trim()) {
      throw new DomainError('Identificador da sessão de draft é obrigatório.', {
        code: 'INVALID_DRAFT_SESSION_ID',
      });
    }
    if (!props.federationId.trim() || !props.seasonId.trim()) {
      throw new DomainError(
        'federationId e seasonId são obrigatórios na sessão de draft.',
        { code: 'INVALID_DRAFT_SESSION_SCOPE' },
      );
    }
    if (!DRAFT_SESSION_KINDS.includes(props.kind)) {
      throw new DomainError(`Tipo de sessão de draft inválido: ${props.kind}`, {
        code: 'INVALID_DRAFT_SESSION_KIND',
      });
    }
    if (!DRAFT_MODES.includes(props.mode)) {
      throw new DomainError(`Modo de draft inválido: ${props.mode}`, {
        code: 'INVALID_DRAFT_MODE',
      });
    }
    if (!DRAFT_SESSION_STATUSES.includes(props.status)) {
      throw new DomainError(`Status de draft inválido: ${props.status}`, {
        code: 'INVALID_DRAFT_STATUS',
      });
    }
    if (!Number.isSafeInteger(props.configVersion) || props.configVersion < 1) {
      throw new DomainError('configVersion deve ser >= 1.', {
        code: 'INVALID_DRAFT_CONFIG_VERSION',
      });
    }
    if (
      !Number.isSafeInteger(props.currentSlotIndex) ||
      props.currentSlotIndex < 0
    ) {
      throw new DomainError('currentSlotIndex deve ser >= 0.', {
        code: 'INVALID_DRAFT_SLOT_INDEX',
      });
    }
    if (!Number.isSafeInteger(props.rerollCount) || props.rerollCount < 0) {
      throw new DomainError('rerollCount deve ser >= 0.', {
        code: 'INVALID_DRAFT_REROLL_COUNT',
      });
    }
    if (!Number.isSafeInteger(props.sequence) || props.sequence < 0) {
      throw new DomainError('sequence deve ser >= 0.', {
        code: 'INVALID_DRAFT_SEQUENCE',
      });
    }
    if (!Number.isSafeInteger(props.version) || props.version < 1) {
      throw new DomainError('version deve ser >= 1.', {
        code: 'INVALID_DRAFT_VERSION',
      });
    }
    // Regra: DRF-CFG-01 (A14-05) — serverNonce CSPRNG quando informado nunca pode ser vazio
    if (
      props.serverNonce !== undefined &&
      props.serverNonce !== null &&
      props.serverNonce.trim().length === 0
    ) {
      throw new DomainError(
        'serverNonce não pode ser vazio quando informado.',
        {
          code: 'INVALID_DRAFT_SERVER_NONCE',
        },
      );
    }

    this.id = id;
    this.props = {
      ...props,
      serverNonce:
        props.serverNonce !== undefined && props.serverNonce !== null
          ? props.serverNonce.trim()
          : null,
      clubOrder: [...props.clubOrder],
      schedule: props.schedule.map((slot) => ({ ...slot })),
      configSnapshot: {
        ...props.configSnapshot,
        positionCounts: { ...props.configSnapshot.positionCounts },
        overallRules: props.configSnapshot.overallRules.map((r) => ({
          id: r.id,
          range: { ...r.range },
          quantity: r.quantity,
        })),
        ...(props.configSnapshot.ovrReferenceValueTiers
          ? {
              ovrReferenceValueTiers:
                props.configSnapshot.ovrReferenceValueTiers.map((tier) => ({
                  ...tier,
                })),
            }
          : {}),
        ...(props.configSnapshot.ovrSalaryTiers
          ? {
              ovrSalaryTiers: props.configSnapshot.ovrSalaryTiers.map(
                (tier) => ({ ...tier }),
              ),
            }
          : {}),
      },
    };
  }

  get federationId(): string {
    return this.props.federationId;
  }

  get seasonId(): string {
    return this.props.seasonId;
  }

  get kind(): DraftSessionKind {
    return this.props.kind;
  }

  get mode(): DraftSessionMode {
    return this.props.mode;
  }

  get status(): DraftSessionStatus {
    return this.props.status;
  }

  get allowVacantClubs(): boolean {
    return this.props.allowVacantClubs;
  }

  get configVersion(): number {
    return this.props.configVersion;
  }

  get configSnapshot(): DraftRoomConfigSnapshot {
    return {
      ...this.props.configSnapshot,
      positionCounts: { ...this.props.configSnapshot.positionCounts },
      overallRules: this.props.configSnapshot.overallRules.map((rule) => ({
        ...rule,
        range: { ...rule.range },
      })),
      ...(this.props.configSnapshot.ovrReferenceValueTiers
        ? {
            ovrReferenceValueTiers:
              this.props.configSnapshot.ovrReferenceValueTiers.map((tier) => ({
                ...tier,
              })),
          }
        : {}),
      ...(this.props.configSnapshot.ovrSalaryTiers
        ? {
            ovrSalaryTiers: this.props.configSnapshot.ovrSalaryTiers.map(
              (tier) => ({ ...tier }),
            ),
          }
        : {}),
    };
  }

  get snapshotFingerprint(): string {
    return this.props.snapshotFingerprint;
  }

  get serverNonce(): string | null {
    return this.props.serverNonce ?? null;
  }

  get clubOrder(): string[] {
    return [...this.props.clubOrder];
  }

  get schedule(): DraftTurnSlot[] {
    return this.props.schedule.map((slot) => ({ ...slot }));
  }

  get currentSlotIndex(): number {
    return this.props.currentSlotIndex;
  }

  get turnStartedAt(): Date | null {
    return this.props.turnStartedAt;
  }

  get turnEndsAt(): Date | null {
    return this.props.turnEndsAt;
  }

  get pausedRemainingMs(): number | null {
    return this.props.pausedRemainingMs;
  }

  get rerollCount(): number {
    return this.props.rerollCount;
  }

  get balancedPreview(): DraftSimulationResult | null {
    return this.props.balancedPreview;
  }

  get sequence(): number {
    return this.props.sequence;
  }

  get version(): number {
    return this.props.version;
  }

  get startedAt(): Date | null {
    return this.props.startedAt;
  }

  get completedAt(): Date | null {
    return this.props.completedAt;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Regra: DRF-CFG-01 — configuração só muda enquanto status === 'lobby'
  changeLobbyMode(params: {
    mode: DraftSessionMode;
    configSnapshot: DraftRoomConfigSnapshot;
    snapshotFingerprint: string;
    schedule: DraftTurnSlot[];
    updatedAt: Date;
  }): number {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'Não é possível alterar o modo do draft após a sala ter sido iniciada.',
        { code: 'DRAFT_CONFIG_IMMUTABLE', kind: 'CONFLICT' },
      );
    }

    this.props.mode = params.mode;
    this.props.configVersion += 1;
    this.props.configSnapshot = {
      ...params.configSnapshot,
      configVersion: this.props.configVersion,
      draftMode: params.mode,
    };
    this.props.snapshotFingerprint = params.snapshotFingerprint;
    this.props.schedule = params.schedule.map((s) => ({ ...s }));
    this.props.currentSlotIndex = 0;
    this.props.balancedPreview = null;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.updatedAt;
    return this.props.sequence;
  }

  // Regra: DRF-CFG-01 / DRF-FIN-01 (A14-02) — permite ajustes de leilão apenas no Lobby
  updateLobbyConfig(params: {
    configSnapshot: DraftRoomConfigSnapshot;
    snapshotFingerprint: string;
    clubOrder?: string[];
    schedule?: DraftTurnSlot[];
    updatedAt: Date;
  }): number {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'Não é possível ajustar parâmetros do leilão após a sala ter sido iniciada.',
        { code: 'DRAFT_CONFIG_IMMUTABLE', kind: 'CONFLICT' },
      );
    }

    this.props.configVersion += 1;
    this.props.configSnapshot = {
      ...params.configSnapshot,
      configVersion: this.props.configVersion,
      draftMode: this.props.mode,
    };
    this.props.snapshotFingerprint = params.snapshotFingerprint;
    if (params.clubOrder) {
      this.props.clubOrder = [...params.clubOrder];
    }
    if (params.schedule) {
      this.props.schedule = params.schedule.map((s) => ({ ...s }));
    }
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.updatedAt;
    return this.props.sequence;
  }

  start(params: {
    allowVacantClubs: boolean;
    configSnapshot: DraftRoomConfigSnapshot;
    snapshotFingerprint: string;
    serverNonce?: string | null;
    clubOrder: string[];
    schedule: DraftTurnSlot[];
    currentSlotIndex: number;
    turnStartedAt: Date | null;
    turnEndsAt: Date | null;
    balancedPreview: DraftSimulationResult | null;
    startedAt: Date;
  }): number {
    if (this.props.status !== 'lobby') {
      throw new DomainError(
        'A sala de draft só pode ser iniciada a partir do estado de lobby.',
        { code: 'DRAFT_ALREADY_STARTED', kind: 'CONFLICT' },
      );
    }
    if (
      params.serverNonce !== undefined &&
      params.serverNonce !== null &&
      params.serverNonce.trim().length === 0
    ) {
      throw new DomainError(
        'serverNonce não pode ser vazio quando informado.',
        { code: 'INVALID_DRAFT_SERVER_NONCE' },
      );
    }

    this.props.status = 'live';
    this.props.allowVacantClubs = params.allowVacantClubs;
    this.props.configSnapshot = params.configSnapshot;
    this.props.snapshotFingerprint = params.snapshotFingerprint;
    this.props.serverNonce =
      params.serverNonce !== undefined && params.serverNonce !== null
        ? params.serverNonce.trim()
        : null;
    this.props.clubOrder = [...params.clubOrder];
    this.props.schedule = params.schedule.map((s) => ({ ...s }));
    this.props.currentSlotIndex = params.currentSlotIndex;
    this.props.turnStartedAt = params.turnStartedAt;
    this.props.turnEndsAt = params.turnEndsAt;
    this.props.pausedRemainingMs = null;
    this.props.balancedPreview = params.balancedPreview;
    this.props.startedAt = params.startedAt;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.startedAt;
    return this.props.sequence;
  }

  pause(params: { remainingMs: number; pausedAt: Date }): number {
    // Regra: DRF-CFG-01 (A14-14) — balanced_auto não possui relógio de turno
    if (this.props.mode === 'balanced_auto') {
      throw new DomainError(
        'O modo Sorteio Balanceado não possui relógio e não pode ser pausado.',
        { code: 'DRAFT_PAUSE_UNSUPPORTED_MODE', kind: 'CONFLICT' },
      );
    }
    if (this.props.status !== 'live') {
      throw new DomainError(
        'Somente uma sala de draft ao vivo pode ser pausada.',
        { code: 'DRAFT_NOT_LIVE', kind: 'CONFLICT' },
      );
    }

    this.props.status = 'paused';
    this.props.pausedRemainingMs = Math.max(0, Math.trunc(params.remainingMs));
    this.props.turnEndsAt = null;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.pausedAt;
    return this.props.sequence;
  }

  resume(params: {
    turnStartedAt: Date | null;
    turnEndsAt: Date | null;
    resumedAt: Date;
  }): number {
    if (this.props.status !== 'paused') {
      throw new DomainError('Somente uma sala pausada pode ser retomada.', {
        code: 'DRAFT_NOT_PAUSED',
        kind: 'CONFLICT',
      });
    }

    this.props.status = 'live';
    this.props.pausedRemainingMs = null;
    this.props.turnStartedAt = params.turnStartedAt;
    this.props.turnEndsAt = params.turnEndsAt;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.resumedAt;
    return this.props.sequence;
  }

  advanceSchedule(params: {
    schedule: DraftTurnSlot[];
    currentSlotIndex: number;
    turnStartedAt: Date | null;
    turnEndsAt: Date | null;
    updatedAt: Date;
  }): number {
    if (this.props.status !== 'live') {
      throw new DomainError(
        'Não é possível avançar turno fora do estado ao vivo.',
        { code: 'DRAFT_NOT_LIVE', kind: 'CONFLICT' },
      );
    }

    this.props.schedule = params.schedule.map((s) => ({ ...s }));
    this.props.currentSlotIndex = params.currentSlotIndex;
    this.props.turnStartedAt = params.turnStartedAt;
    this.props.turnEndsAt = params.turnEndsAt;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.updatedAt;
    return this.props.sequence;
  }

  recordEventMutation(updatedAt: Date): number {
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = updatedAt;
    return this.props.sequence;
  }

  applyBalancedReroll(params: {
    nextSeed: string;
    nextFingerprint: string;
    serverNonce: string;
    preview: DraftSimulationResult;
    updatedAt: Date;
  }): number {
    if (this.props.status !== 'live' || this.props.mode !== 'balanced_auto') {
      throw new DomainError(
        'Re-sorteio só é permitido em modo Sorteio Balanceado ao vivo.',
        { code: 'DRAFT_REROLL_UNSUPPORTED', kind: 'CONFLICT' },
      );
    }
    const trimmedNonce = params.serverNonce.trim();
    if (!trimmedNonce) {
      throw new DomainError(
        'serverNonce é obrigatório ao re-sortear em modo Sorteio Balanceado.',
        { code: 'INVALID_DRAFT_SERVER_NONCE' },
      );
    }

    this.props.rerollCount += 1;
    this.props.configVersion += 1;
    this.props.configSnapshot = {
      ...this.props.configSnapshot,
      configVersion: this.props.configVersion,
      seed: params.nextSeed,
      snapshotFingerprint: params.nextFingerprint,
    };
    this.props.snapshotFingerprint = params.nextFingerprint;
    this.props.serverNonce = trimmedNonce;
    // Regra: T01-05 — mantém clubOrder sincronizado à ordem sorteada no re-sorteio (ex.: random_seed)
    this.props.clubOrder = [...params.preview.orderedClubIds];
    this.props.balancedPreview = params.preview;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.updatedAt;
    return this.props.sequence;
  }

  complete(params: {
    schedule?: DraftTurnSlot[];
    currentSlotIndex?: number;
    completedAt: Date;
  }): number {
    if (this.props.status === 'completed') {
      return this.props.sequence;
    }

    if (params.schedule) {
      this.props.schedule = params.schedule.map((s) => ({ ...s }));
    }
    if (params.currentSlotIndex !== undefined) {
      this.props.currentSlotIndex = params.currentSlotIndex;
    }
    this.props.status = 'completed';
    this.props.turnStartedAt = null;
    this.props.turnEndsAt = null;
    this.props.pausedRemainingMs = null;
    this.props.startedAt ??= params.completedAt;
    this.props.completedAt = params.completedAt;
    this.props.sequence += 1;
    this.props.version += 1;
    this.props.updatedAt = params.completedAt;
    return this.props.sequence;
  }
}
