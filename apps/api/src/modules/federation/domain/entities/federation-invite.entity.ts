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

export interface FederationInviteProps {
  federationId: string;
  createdByUserId: string;
  kind: FederationInviteKind;
  code: string;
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

    const targetClubId = props.targetClubId?.trim() || null;
    const maxUses = props.maxUses ?? (props.kind === 'club_locked' ? 1 : null);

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
    }

    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
      throw new DomainError('maxUses deve ser um inteiro >= 1.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const usedCount = props.usedCount ?? 0;
    if (!Number.isInteger(usedCount) || usedCount < 0) {
      throw new DomainError('usedCount não pode ser negativo.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('Versão do convite deve ser >= 1.', {
        code: 'INVALID_FEDERATION_INVITE',
      });
    }

    const now = props.createdAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      createdByUserId: props.createdByUserId.trim(),
      kind: props.kind,
      code,
      targetRole: props.targetRole,
      targetClubId,
      maxUses,
      usedCount,
      expiresAt: props.expiresAt ?? null,
      revokedAt: props.revokedAt ?? null,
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
  get kind(): FederationInviteKind {
    return this.props.kind;
  }
  get code(): string {
    return this.props.code;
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
}
