import { CURRENCY_PRESETS, DEFAULT_FEDERATION_TIMEZONE } from '@repo/contracts';
import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { JsonObject } from 'src/shared/domain/types/json.type';
import { Replace } from 'src/utils/replace';
import {
  CLUB_ASSIGNMENT_MODES,
  ClubAssignmentMode,
  ClubAssignmentPolicy,
  FEDERATION_PLAN_TIERS,
  FEDERATION_STATUSES,
  FEDERATION_VISIBILITIES,
  FederationPlanTier,
  FederationStatus,
  FederationVisibility,
} from '../enums/federation.enum';

export const FEDERATION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MIN_FEDERATION_NAME_LENGTH = 3;
export const MAX_FEDERATION_NAME_LENGTH = 60;
export const MIN_FEDERATION_SLUG_LENGTH = 3;
export const MAX_FEDERATION_SLUG_LENGTH = 48;
export const MAX_FEDERATION_DESCRIPTION_LENGTH = 280;

const VALID_VISIBILITIES = new Set<string>(FEDERATION_VISIBILITIES);
const VALID_STATUSES = new Set<string>(FEDERATION_STATUSES);
const VALID_PLAN_TIERS = new Set<string>(FEDERATION_PLAN_TIERS);
const VALID_ASSIGNMENT_MODES = new Set<string>(CLUB_ASSIGNMENT_MODES);
const VALID_CURRENCY_PRESETS = new Set<string>(CURRENCY_PRESETS);

function isValidIanaTimezone(timezone: string): boolean {
  if (
    timezone.length < 1 ||
    timezone.length > 64 ||
    !/^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/.test(timezone)
  ) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export interface FederationProps {
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  planTier: FederationPlanTier;
  visibility: FederationVisibility;
  isPublic: boolean;
  status: FederationStatus;
  verified: boolean;
  formatLabel: string | null;
  connectionType: string | null;
  economyModel: string | null;
  scheduleCadence: string | null;
  clubAssignmentMode: ClubAssignmentMode;
  clubAssignmentPolicy: ClubAssignmentPolicy;
  patchUsed: string;
  optSnapshotId: string | null;
  baseOptPlatform: string | null;
  baseOptStorageKey: string | null;
  baseOptSha256: string | null;
  baseOptContainerMeta: JsonObject | null;
  currencySymbol: string;
  currencyPreset: string;
  timezone: string;
  manifestFingerprint: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Federation {
  private _id: string;
  private props: FederationProps;

  constructor(
    props: Replace<
      FederationProps,
      {
        description?: string | null;
        logoUrl?: string | null;
        coverImageUrl?: string | null;
        planTier?: FederationPlanTier;
        isPublic?: boolean;
        verified?: boolean;
        formatLabel?: string | null;
        connectionType?: string | null;
        economyModel?: string | null;
        scheduleCadence?: string | null;
        patchUsed?: string;
        optSnapshotId?: string | null;
        baseOptPlatform?: string | null;
        baseOptStorageKey?: string | null;
        baseOptSha256?: string | null;
        baseOptContainerMeta?: JsonObject | null;
        currencySymbol?: string;
        currencyPreset?: string;
        timezone?: string;
        manifestFingerprint?: string | null;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const ownerId = props.ownerId.trim();
    if (!ownerId) {
      throw new DomainError('ownerId é obrigatório na federação.', {
        code: 'INVALID_FEDERATION',
      });
    }

    const name = props.name.trim();
    if (
      name.length < MIN_FEDERATION_NAME_LENGTH ||
      name.length > MAX_FEDERATION_NAME_LENGTH
    ) {
      throw new DomainError(
        `O nome da federação deve ter entre ${MIN_FEDERATION_NAME_LENGTH} e ${MAX_FEDERATION_NAME_LENGTH} caracteres.`,
        { code: 'INVALID_FEDERATION' },
      );
    }

    const slug = props.slug.trim().toLowerCase();
    if (
      slug.length < MIN_FEDERATION_SLUG_LENGTH ||
      slug.length > MAX_FEDERATION_SLUG_LENGTH ||
      !FEDERATION_SLUG_PATTERN.test(slug)
    ) {
      throw new DomainError(
        'O slug da federação deve usar apenas letras minúsculas, números e hifens (3 a 48 caracteres).',
        { code: 'INVALID_FEDERATION' },
      );
    }

    const description = props.description?.trim() || null;
    if (description && description.length > MAX_FEDERATION_DESCRIPTION_LENGTH) {
      throw new DomainError(
        `A descrição da federação deve ter no máximo ${MAX_FEDERATION_DESCRIPTION_LENGTH} caracteres.`,
        { code: 'INVALID_FEDERATION' },
      );
    }

    if (!VALID_VISIBILITIES.has(props.visibility)) {
      throw new DomainError('Visibilidade da federação inválida.', {
        code: 'INVALID_FEDERATION',
      });
    }

    if (!VALID_STATUSES.has(props.status)) {
      throw new DomainError('Status da federação inválido.', {
        code: 'INVALID_FEDERATION',
      });
    }

    const planTier = props.planTier ?? 'free';
    if (!VALID_PLAN_TIERS.has(planTier)) {
      throw new DomainError('Plano da federação inválido.', {
        code: 'INVALID_FEDERATION',
      });
    }

    if (!VALID_ASSIGNMENT_MODES.has(props.clubAssignmentMode)) {
      throw new DomainError('Modo de vínculo de clube inválido.', {
        code: 'INVALID_FEDERATION',
      });
    }

    // Regra: FED-OPT-01, FIN-MOE-01 — patch base e moeda imutáveis na federação
    const patchUsed =
      props.patchUsed === undefined ? 'PES 6 Vanilla' : props.patchUsed.trim();
    if (!patchUsed) {
      throw new DomainError(
        'O nome do patch/OPT base da federação não pode ser vazio.',
        { code: 'INVALID_FEDERATION' },
      );
    }

    const currencySymbol =
      props.currencySymbol === undefined ? '€' : props.currencySymbol.trim();
    if (currencySymbol.length < 1 || currencySymbol.length > 10) {
      throw new DomainError(
        'O símbolo da moeda da federação deve ter entre 1 e 10 caracteres.',
        {
          code: 'INVALID_FEDERATION',
        },
      );
    }

    const currencyPreset =
      props.currencyPreset === undefined ? 'EUR' : props.currencyPreset.trim();
    if (!VALID_CURRENCY_PRESETS.has(currencyPreset)) {
      throw new DomainError(
        'O código da moeda (currencyPreset) da federação é inválido.',
        {
          code: 'INVALID_FEDERATION',
        },
      );
    }

    // Regra: PLT-TIM-01 — fuso horário IANA real validado via Intl.DateTimeFormat
    const timezone =
      props.timezone === undefined
        ? DEFAULT_FEDERATION_TIMEZONE
        : props.timezone.trim();
    if (!isValidIanaTimezone(timezone)) {
      throw new DomainError(
        'O fuso horário (timezone IANA) da federação é inválido.',
        { code: 'INVALID_FEDERATION' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      ownerId,
      name,
      slug,
      description,
      logoUrl: props.logoUrl?.trim() || null,
      coverImageUrl: props.coverImageUrl?.trim() || null,
      planTier,
      visibility: props.visibility,
      isPublic: props.isPublic ?? props.visibility !== 'private',
      status: props.status,
      verified: props.verified ?? false,
      formatLabel: props.formatLabel?.trim() || null,
      connectionType: props.connectionType?.trim() || null,
      economyModel: props.economyModel?.trim() || null,
      scheduleCadence: props.scheduleCadence?.trim() || null,
      clubAssignmentMode: props.clubAssignmentMode,
      clubAssignmentPolicy: { ...props.clubAssignmentPolicy },
      patchUsed,
      optSnapshotId: props.optSnapshotId?.trim() || null,
      baseOptPlatform: props.baseOptPlatform?.trim() || null,
      baseOptStorageKey: props.baseOptStorageKey?.trim() || null,
      baseOptSha256: props.baseOptSha256?.trim().toLowerCase() || null,
      baseOptContainerMeta: props.baseOptContainerMeta ?? null,
      currencySymbol,
      currencyPreset,
      timezone,
      manifestFingerprint: props.manifestFingerprint?.trim() || null,
      createdAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get ownerId(): string {
    return this.props.ownerId;
  }
  get name(): string {
    return this.props.name;
  }
  get slug(): string {
    return this.props.slug;
  }
  get description(): string | null {
    return this.props.description;
  }
  get logoUrl(): string | null {
    return this.props.logoUrl;
  }
  get coverImageUrl(): string | null {
    return this.props.coverImageUrl;
  }
  get planTier(): FederationPlanTier {
    return this.props.planTier;
  }
  get visibility(): FederationVisibility {
    return this.props.visibility;
  }
  get isPublic(): boolean {
    return this.props.isPublic;
  }
  get status(): FederationStatus {
    return this.props.status;
  }
  get verified(): boolean {
    return this.props.verified;
  }
  get formatLabel(): string | null {
    return this.props.formatLabel;
  }
  get connectionType(): string | null {
    return this.props.connectionType;
  }
  get economyModel(): string | null {
    return this.props.economyModel;
  }
  get scheduleCadence(): string | null {
    return this.props.scheduleCadence;
  }
  get clubAssignmentMode(): ClubAssignmentMode {
    return this.props.clubAssignmentMode;
  }
  get clubAssignmentPolicy(): ClubAssignmentPolicy {
    return { ...this.props.clubAssignmentPolicy };
  }
  get patchUsed(): string {
    return this.props.patchUsed;
  }
  get optSnapshotId(): string | null {
    return this.props.optSnapshotId;
  }
  get baseOptPlatform(): string | null {
    return this.props.baseOptPlatform;
  }
  get baseOptStorageKey(): string | null {
    return this.props.baseOptStorageKey;
  }
  get baseOptSha256(): string | null {
    return this.props.baseOptSha256;
  }
  get baseOptContainerMeta(): JsonObject | null {
    return this.props.baseOptContainerMeta;
  }
  get currencySymbol(): string {
    return this.props.currencySymbol;
  }
  get currencyPreset(): string {
    return this.props.currencyPreset;
  }
  get timezone(): string {
    return this.props.timezone;
  }
  get manifestFingerprint(): string | null {
    return this.props.manifestFingerprint;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
