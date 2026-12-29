import { randomUUID } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import {
  FEDERATION_INVITE_KINDS,
  FederationInviteKind,
} from '../enums/federation.enum';

const VALID_KINDS = new Set<string>(FEDERATION_INVITE_KINDS);
const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));

export const MIN_INVITE_LABEL_LENGTH = 3;
export const MAX_INVITE_LABEL_LENGTH = 60;
export const MIN_INVITE_MAX_USES = 1;
export const MAX_INVITE_MAX_USES = 500;
export const MIN_INVITE_EXPIRY_HOURS = 1;
export const MAX_INVITE_EXPIRY_HOURS = 2160;

export const FEDERATION_INVITE_EFFECTIVE_STATUSES = [
  'active',
  'revoked',
  'expired',
  'exhausted',
  'club_occupied',
] as const;

export type FederationInviteEffectiveStatus =
  (typeof FEDERATION_INVITE_EFFECTIVE_STATUSES)[number];

export interface FederationInviteProps {
  federationId: string;
  createdByUserId: string;
  revokedByUserId: string | null;
  kind: FederationInviteKind;
  code: string;
  label: string;
  targetRole: FederationMemberRole;
  targetClubId: string | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  revokedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class FederationInvite {
  private _id: string;
  private props: FederationInviteProps;

  constructor(
    props: Replace<
      FederationInviteProps,
      {
        revokedByUserId?: string | null;
        label?: string;
        targetClubId?: string | null;
        maxUses?: number | null;
        usedCount?: number;
        expiresAt?: Date | null;
        revokedAt?: Date | null;
        version?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.createdByUserId.trim()) {
      throw new DomainError(
        'federationId e createdByUserId são obrigatórios no convite.',
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    if (!VALID_KINDS.has(props.kind)) {
      throw new DomainError('Tipo de convite inválido.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const code = props.code.trim().toUpperCase();
    if (code.length < 6) {
      throw new DomainError(
        'Código de convite deve ter ao menos 6 caracteres.',
        {
          code: 'INVALID_FEDERATION_INVITE',
        },
      );
    }

    if (!VALID_ROLES.has(props.targetRole)) {
      throw new DomainError('Papel alvo do convite inválido.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    // Regra: FED-INV-03 — nenhum convite concede OWNER diretamente
    if (props.targetRole === FederationMemberRole.OWNER) {
      throw new DomainError(
        'Convites não podem conceder diretamente o papel de fundador (owner).',
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    const targetClubId = props.targetClubId?.trim() || null;
    const maxUses = props.maxUses ?? (props.kind === 'club_locked' ? 1 : null);

    // Regra: FED-INV-01 — convite club_locked exige clube alvo e uso único
    if (props.kind === 'club_locked') {
      if (!targetClubId) {
        throw new DomainError('Convite direto de clube exige targetClubId.', {
          code: 'INVALID_FEDERATION_INVITE',
        });
      }
      if (maxUses !== 1) {
        throw new DomainError(
          'Convite direto de clube deve ser sempre de uso único (maxUses = 1).',
          { code: 'INVALID_FEDERATION_INVITE' },
        );
      }
    } else if (targetClubId !== null) {
      throw new DomainError(
        'Apenas convites club_locked podem referenciar um clube alvo.',
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    // Regra: FED-INV-03 — convite staff concede apenas commissioner ou admin
    if (
      props.kind === 'staff' &&
      props.targetRole !== FederationMemberRole.COMMISSIONER &&
      props.targetRole !== FederationMemberRole.ADMIN
    ) {
      throw new DomainError(
        'Convites de staff devem conceder papel de commissioner ou admin.',
        { code: 'INVALID_STAFF_ROLE' },
      );
    }

    // Regra: FED-INV-06 (A12-12) — convites general e club_locked concedem exclusivamente member
    if (
      props.kind !== 'staff' &&
      props.targetRole !== FederationMemberRole.MEMBER
    ) {
      throw new DomainError(
        'Convites general e club_locked devem conceder exclusivamente o papel member.',
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    if (
      maxUses !== null &&
      (!Number.isInteger(maxUses) ||
        maxUses < MIN_INVITE_MAX_USES ||
        maxUses > MAX_INVITE_MAX_USES)
    ) {
      throw new DomainError(
        `maxUses deve ser um inteiro entre ${MIN_INVITE_MAX_USES} e ${MAX_INVITE_MAX_USES}.`,
        {
          code: 'INVALID_FEDERATION_INVITE',
        },
      );
    }

    const usedCount = props.usedCount ?? 0;
    // Regra: FED-INV-05 — contador de usos não pode ser negativo nem exceder maxUses
    if (!Number.isInteger(usedCount) || usedCount < 0) {
      throw new DomainError('usedCount não pode ser negativo.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }
    if (maxUses !== null && usedCount > maxUses) {
      throw new DomainError('usedCount não pode ultrapassar maxUses.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('Versão do convite deve ser >= 1.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const label = (props.label ?? 'Convite').trim();
    // Regra: FED-INV-06
    if (
      label.length < MIN_INVITE_LABEL_LENGTH ||
      label.length > MAX_INVITE_LABEL_LENGTH
    ) {
      throw new DomainError(
        `O rótulo do convite deve ter entre ${MIN_INVITE_LABEL_LENGTH} e ${MAX_INVITE_LABEL_LENGTH} caracteres.`,
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    const revokedAt = props.revokedAt ?? null;
    const revokedByUserId = props.revokedByUserId?.trim() || null;
    // Regra: FED-INV-06 — revokedByUserId exige revokedAt preenchido
    if (revokedAt === null && revokedByUserId !== null) {
      throw new DomainError(
        'revokedByUserId não pode ser informado sem revokedAt.',
        { code: 'INVALID_FEDERATION_INVITE' },
      );
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      createdByUserId: props.createdByUserId.trim(),
      revokedByUserId,
      kind: props.kind,
      code,
      label,
      targetRole: props.targetRole,
      targetClubId,
      maxUses,
      usedCount,
      expiresAt: props.expiresAt ?? null,
      revokedAt,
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
  get createdByUserId(): string {
    return this.props.createdByUserId;
  }
  get revokedByUserId(): string | null {
    return this.props.revokedByUserId;
  }
  get kind(): FederationInviteKind {
    return this.props.kind;
  }
  get code(): string {
    return this.props.code;
  }
  get label(): string {
    return this.props.label;
  }
  get targetRole(): FederationMemberRole {
    return this.props.targetRole;
  }
  get targetClubId(): string | null {
    return this.props.targetClubId;
  }
  get maxUses(): number | null {
    return this.props.maxUses;
  }
  get usedCount(): number {
    return this.props.usedCount;
  }
  get expiresAt(): Date | null {
    return this.props.expiresAt;
  }
  get revokedAt(): Date | null {
    return this.props.revokedAt;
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

  // Regra: FED-INV-05
  getEffectiveStatus(params: {
    now: Date;
    targetClubOccupied: boolean;
  }): FederationInviteEffectiveStatus {
    if (this.props.revokedAt !== null) {
      return 'revoked';
    }

    if (
      this.props.expiresAt !== null &&
      this.props.expiresAt.getTime() <= params.now.getTime()
    ) {
      return 'expired';
    }

    if (
      this.props.maxUses !== null &&
      this.props.usedCount >= this.props.maxUses
    ) {
      return 'exhausted';
    }

    if (this.props.kind === 'club_locked' && params.targetClubOccupied) {
      return 'club_occupied';
    }

    return 'active';
  }

  // Regra: FED-INV-04
  revoke(params: { revokedByUserId: string; now: Date }): FederationInvite {
    if (this.props.revokedAt !== null) {
      throw new DomainError('Este convite já foi revogado anteriormente.', {
        code: 'INVITE_ALREADY_REVOKED',
      });
    }

    return new FederationInvite(
      {
        ...this.props,
        revokedAt: params.now,
        revokedByUserId: params.revokedByUserId.trim(),
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }
}
