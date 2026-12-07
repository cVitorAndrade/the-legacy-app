import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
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
