import {
  MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES,
  MATCH_CONFLICT_EVIDENCE_TARGET_SIDES,
  MATCH_CONFLICT_SCOPES,
  MATCH_CONFLICT_STATUSES,
  MATCH_CONFLICT_VERDICTS,
  MATCH_PROOF_MAX_BYTES,
  MATCH_PROOF_MIME_TYPES,
  MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MAX_CONFLICT_JUSTIFICATION_LENGTH,
  MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MIN_CONFLICT_JUSTIFICATION_LENGTH,
  type MatchConflictEvidenceRequestStatus,
  type MatchConflictEvidenceTargetSide,
  type MatchConflictScope,
  type MatchConflictStatus,
  type MatchConflictVerdict,
  type MatchProofMimeType,
} from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import { type ProposedMatchEventInput } from './match-report.entity';

const VALID_SCOPES = new Set<string>(MATCH_CONFLICT_SCOPES);
const VALID_STATUSES = new Set<string>(MATCH_CONFLICT_STATUSES);
const VALID_VERDICTS = new Set<string>(MATCH_CONFLICT_VERDICTS);
const VALID_TARGET_SIDES = new Set<string>(
  MATCH_CONFLICT_EVIDENCE_TARGET_SIDES,
);
const VALID_EVIDENCE_REQ_STATUSES = new Set<string>(
  MATCH_CONFLICT_EVIDENCE_REQUEST_STATUSES,
);
const VALID_MIMES = new Set<string>(MATCH_PROOF_MIME_TYPES);
const SHA256_REGEX = /^[a-f0-9]{64}$/;

export interface ConflictDiscrepancyItem {
  readonly layer: 'layer1' | 'layer2';
  readonly field: string;
  readonly summary: string;
}

export interface MatchConflictProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  scope: MatchConflictScope;
  homeReportId: string | null;
  awayReportId: string | null;
  openedByUserId: string;
  openedByClubId: string | null;
  reason: string | null;
  discrepancies: readonly ConflictDiscrepancyItem[];
  status: MatchConflictStatus;
  resolvedByUserId: string | null;
  isSelfArbitration: boolean;
  verdict: MatchConflictVerdict | null;
  officialEvents: readonly ProposedMatchEventInput[] | null;
  justification: string | null;
  version: number;
  openedAt: Date;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Regra: MAT-RPT-01, MAT-AUT-01 (A18-09, A18-12, ADR 0005)
 */
export class MatchConflict {
  private _id: string;
  private props: MatchConflictProps;

  constructor(
    props: Replace<
      MatchConflictProps,
      {
        homeReportId?: string | null;
        awayReportId?: string | null;
        openedByClubId?: string | null;
        reason?: string | null;
        discrepancies?: readonly ConflictDiscrepancyItem[];
        status?: MatchConflictStatus;
        resolvedByUserId?: string | null;
        isSelfArbitration?: boolean;
        verdict?: MatchConflictVerdict | null;
        officialEvents?: readonly ProposedMatchEventInput[] | null;
        justification?: string | null;
        version?: number;
        openedAt?: Date;
        resolvedAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.openedByUserId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchConflict.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_SCOPES.has(props.scope)) {
      throw new DomainError(`scope inválido: "${String(props.scope)}".`, {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const status = props.status ?? 'open';
    if (!VALID_STATUSES.has(status)) {
      throw new DomainError(`status inválido: "${String(status)}".`, {
        code: 'MATCH_STATUS_INVALID',
      });
    }

    const homeReportId = props.homeReportId?.trim() || null;
    const awayReportId = props.awayReportId?.trim() || null;
    if (
      homeReportId !== null &&
      awayReportId !== null &&
      homeReportId === awayReportId
    ) {
      throw new DomainError(
        'homeReportId e awayReportId não podem referenciar a mesma súmula.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const verdict = props.verdict ?? null;
    if (verdict !== null && !VALID_VERDICTS.has(verdict)) {
      throw new DomainError(`verdict inválido: "${String(verdict)}".`, {
        code: 'MATCH_CONFLICT_VERDICT_FORBIDDEN',
      });
    }
    if (
      verdict === 'homologate_without_complement' &&
      props.scope !== 'layer2'
    ) {
      throw new DomainError(
        'O veredito "homologate_without_complement" é exclusivo para conflitos de Layer 2.',
        { code: 'MATCH_CONFLICT_VERDICT_FORBIDDEN' },
      );
    }

    const resolvedByUserId = props.resolvedByUserId?.trim() || null;
    const resolvedAt = props.resolvedAt ?? null;
    const isSelfArbitration = props.isSelfArbitration ?? false;
    const justification = props.justification?.trim() || null;

    if (
      justification !== null &&
      justification.length > MAX_CONFLICT_JUSTIFICATION_LENGTH
    ) {
      throw new DomainError(
        `A justificativa da arbitragem não pode exceder ${MAX_CONFLICT_JUSTIFICATION_LENGTH} caracteres.`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (status === 'open') {
      if (
        resolvedByUserId !== null ||
        resolvedAt !== null ||
        verdict !== null ||
        isSelfArbitration
      ) {
        throw new DomainError(
          'Conflito aberto não pode conter veredito, resolvedor nem marcação de auto-arbitragem.',
          { code: 'MATCH_STATUS_INVALID' },
        );
      }
    } else if (status === 'resolved') {
      if (
        resolvedByUserId === null ||
        resolvedAt === null ||
        verdict === null ||
        justification === null ||
        justification.length < MIN_CONFLICT_JUSTIFICATION_LENGTH
      ) {
        throw new DomainError(
          `Conflito resolvido exige veredito, resolvedor e justificativa (${MIN_CONFLICT_JUSTIFICATION_LENGTH}..${MAX_CONFLICT_JUSTIFICATION_LENGTH} caracteres).`,
          { code: 'MATCH_REPORT_VALIDATION_FAILED' },
        );
      }
    } else if (status === 'dismissed') {
      if (
        resolvedByUserId === null ||
        resolvedAt === null ||
        verdict !== null
      ) {
        throw new DomainError(
          'Conflito dispensado exige resolvedor/data e não pode carregar veredito.',
          { code: 'MATCH_STATUS_INVALID' },
        );
      }
    }

    const openedAt = props.openedAt ?? props.createdAt ?? new Date();
    if (resolvedAt !== null && resolvedAt.getTime() < openedAt.getTime()) {
      throw new DomainError('resolvedAt não pode ser anterior a openedAt.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('version de MatchConflict deve ser inteiro >= 1.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    const now = props.createdAt ?? openedAt;
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      scope: props.scope,
      homeReportId,
      awayReportId,
      openedByUserId: props.openedByUserId.trim(),
      openedByClubId: props.openedByClubId?.trim() || null,
      reason: props.reason?.trim() || null,
      discrepancies: props.discrepancies ? [...props.discrepancies] : [],
      status,
      resolvedByUserId,
      isSelfArbitration,
      verdict,
      officialEvents: props.officialEvents ? [...props.officialEvents] : null,
      justification,
      version,
      openedAt,
      resolvedAt,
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
  get matchId(): string {
    return this.props.matchId;
  }
  get scope(): MatchConflictScope {
    return this.props.scope;
  }
  get homeReportId(): string | null {
    return this.props.homeReportId;
  }
  get awayReportId(): string | null {
    return this.props.awayReportId;
  }
  get openedByUserId(): string {
    return this.props.openedByUserId;
  }
  get openedByClubId(): string | null {
    return this.props.openedByClubId;
  }
  get reason(): string | null {
    return this.props.reason;
  }
  get discrepancies(): readonly ConflictDiscrepancyItem[] {
    return this.props.discrepancies;
  }
  get status(): MatchConflictStatus {
    return this.props.status;
  }
  get resolvedByUserId(): string | null {
    return this.props.resolvedByUserId;
  }
  get isSelfArbitration(): boolean {
    return this.props.isSelfArbitration;
  }
  get verdict(): MatchConflictVerdict | null {
    return this.props.verdict;
  }
  get officialEvents(): readonly ProposedMatchEventInput[] | null {
    return this.props.officialEvents;
  }
  get justification(): string | null {
    return this.props.justification;
  }
  get version(): number {
    return this.props.version;
  }
  get openedAt(): Date {
    return this.props.openedAt;
  }
  get resolvedAt(): Date | null {
    return this.props.resolvedAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  resolve(params: {
    resolvedByUserId: string;
    isSelfArbitration: boolean;
    verdict: MatchConflictVerdict;
    justification: string;
    officialEvents: readonly ProposedMatchEventInput[] | null;
    now: Date;
  }): MatchConflict {
    if (this.props.status !== 'open') {
      throw new DomainError('Este conflito já foi encerrado.', {
        code: 'MATCH_STATUS_INVALID',
      });
    }
    return new MatchConflict(
      {
        ...this.props,
        status: 'resolved',
        resolvedByUserId: params.resolvedByUserId,
        isSelfArbitration: params.isSelfArbitration,
        verdict: params.verdict,
        justification: params.justification,
        officialEvents: params.officialEvents,
        resolvedAt: params.now,
        updatedAt: params.now,
        version: this.props.version + 1,
      },
      this._id,
    );
  }
}

export interface MatchConflictEvidenceRequestProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  conflictId: string;
  requestedByUserId: string;
  targetClubId: string | null;
  targetSide: MatchConflictEvidenceTargetSide;
  message: string;
  status: MatchConflictEvidenceRequestStatus;
  dueAt: Date | null;
  fulfilledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class MatchConflictEvidenceRequest {
  private _id: string;
  private props: MatchConflictEvidenceRequestProps;

  constructor(
    props: Replace<
      MatchConflictEvidenceRequestProps,
      {
        targetClubId?: string | null;
        status?: MatchConflictEvidenceRequestStatus;
        dueAt?: Date | null;
        fulfilledAt?: Date | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.conflictId.trim() ||
      !props.requestedByUserId.trim()
    ) {
      throw new DomainError(
        'Identificadores obrigatórios ausentes em MatchConflictEvidenceRequest.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    if (!VALID_TARGET_SIDES.has(props.targetSide)) {
      throw new DomainError(
        `targetSide inválido: "${String(props.targetSide)}".`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    const targetClubId = props.targetClubId?.trim() || null;
    if (props.targetSide === 'both' && targetClubId !== null) {
      throw new DomainError(
        'Quando targetSide === "both", targetClubId deve ser nulo.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }
    if (props.targetSide !== 'both' && targetClubId === null) {
      throw new DomainError(
        'Quando targetSide é "home" ou "away", targetClubId é obrigatório.',
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const message = props.message.trim();
    if (
      message.length < MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH ||
      message.length > MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH
    ) {
      throw new DomainError(
        `A mensagem de solicitação de prova deve ter entre ${MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH} e ${MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH} caracteres.`,
        { code: 'MATCH_REPORT_VALIDATION_FAILED' },
      );
    }

    const status = props.status ?? 'pending';
    if (!VALID_EVIDENCE_REQ_STATUSES.has(status)) {
      throw new DomainError(`status inválido: "${String(status)}".`, {
        code: 'MATCH_STATUS_INVALID',
      });
    }

    const now = props.createdAt ?? new Date();
    const dueAt = props.dueAt ?? null;
    const fulfilledAt = props.fulfilledAt ?? null;
    if ((status === 'fulfilled') !== (fulfilledAt !== null)) {
      throw new DomainError(
        'fulfilledAt deve ser preenchido exclusivamente quando status === "fulfilled".',
        { code: 'MATCH_STATUS_INVALID' },
      );
    }
    if (dueAt !== null && dueAt.getTime() <= now.getTime()) {
      throw new DomainError('dueAt deve ser posterior a createdAt.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }
    if (fulfilledAt !== null && fulfilledAt.getTime() < now.getTime()) {
      throw new DomainError('fulfilledAt não pode ser anterior a createdAt.', {
        code: 'MATCH_REPORT_VALIDATION_FAILED',
      });
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      conflictId: props.conflictId.trim(),
      requestedByUserId: props.requestedByUserId.trim(),
      targetClubId,
      targetSide: props.targetSide,
      message,
      status,
      dueAt,
      fulfilledAt,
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
  get matchId(): string {
    return this.props.matchId;
  }
  get conflictId(): string {
    return this.props.conflictId;
  }
  get requestedByUserId(): string {
    return this.props.requestedByUserId;
  }
  get targetClubId(): string | null {
    return this.props.targetClubId;
  }
  get targetSide(): MatchConflictEvidenceTargetSide {
    return this.props.targetSide;
  }
  get message(): string {
    return this.props.message;
  }
  get status(): MatchConflictEvidenceRequestStatus {
    return this.props.status;
  }
  get dueAt(): Date | null {
    return this.props.dueAt;
  }
  get fulfilledAt(): Date | null {
    return this.props.fulfilledAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}

export interface MatchConflictAttachmentProps {
  federationId: string;
  seasonId: string;
  matchId: string;
  conflictId: string;
  evidenceRequestId: string | null;
  uploadedByUserId: string;
  uploadedByClubId: string | null;
  storageKey: string;
  mimeType: MatchProofMimeType;
  sizeBytes: number;
  sha256: string;
  originalFileName: string | null;
  note: string | null;
  createdAt: Date;
}

export class MatchConflictAttachment {
  private _id: string;
  private props: MatchConflictAttachmentProps;

  constructor(
    props: Replace<
      MatchConflictAttachmentProps,
      {
        evidenceRequestId?: string | null;
        uploadedByClubId?: string | null;
        originalFileName?: string | null;
        note?: string | null;
        createdAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (
      !props.federationId.trim() ||
      !props.seasonId.trim() ||
      !props.matchId.trim() ||
      !props.conflictId.trim() ||
      !props.uploadedByUserId.trim() ||
      !props.storageKey.trim()
    ) {
      throw new DomainError(
        'Campos obrigatórios ausentes em MatchConflictAttachment.',
        { code: 'MATCH_ATTACHMENT_INVALID' },
      );
    }
    if (!VALID_MIMES.has(props.mimeType)) {
      throw new DomainError(`mimeType inválido: "${String(props.mimeType)}".`, {
        code: 'MATCH_ATTACHMENT_INVALID',
      });
    }
    if (
      !Number.isInteger(props.sizeBytes) ||
      props.sizeBytes < 1 ||
      props.sizeBytes > MATCH_PROOF_MAX_BYTES
    ) {
      throw new DomainError(
        `sizeBytes deve estar entre 1 e ${MATCH_PROOF_MAX_BYTES}.`,
        { code: 'MATCH_ATTACHMENT_INVALID' },
      );
    }
    const sha256 = props.sha256.trim().toLowerCase();
    if (!SHA256_REGEX.test(sha256)) {
      throw new DomainError('sha256 inválido em MatchConflictAttachment.', {
        code: 'MATCH_ATTACHMENT_INVALID',
      });
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      seasonId: props.seasonId.trim(),
      matchId: props.matchId.trim(),
      conflictId: props.conflictId.trim(),
      evidenceRequestId: props.evidenceRequestId?.trim() || null,
      uploadedByUserId: props.uploadedByUserId.trim(),
      uploadedByClubId: props.uploadedByClubId?.trim() || null,
      storageKey: props.storageKey.trim(),
      mimeType: props.mimeType,
      sizeBytes: props.sizeBytes,
      sha256,
      originalFileName: props.originalFileName?.trim() || null,
      note: props.note?.trim() || null,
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
  get conflictId(): string {
    return this.props.conflictId;
  }
  get evidenceRequestId(): string | null {
    return this.props.evidenceRequestId;
  }
  get uploadedByUserId(): string {
    return this.props.uploadedByUserId;
  }
  get uploadedByClubId(): string | null {
    return this.props.uploadedByClubId;
  }
  get storageKey(): string {
    return this.props.storageKey;
  }
  get mimeType(): MatchProofMimeType {
    return this.props.mimeType;
  }
  get sizeBytes(): number {
    return this.props.sizeBytes;
  }
  get sha256(): string {
    return this.props.sha256;
  }
  get originalFileName(): string | null {
    return this.props.originalFileName;
  }
  get note(): string | null {
    return this.props.note;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
