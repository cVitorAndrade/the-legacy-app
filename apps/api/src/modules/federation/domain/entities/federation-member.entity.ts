import { randomUUID } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';
import {
  CLUB_BINDING_ORIGINS,
  ClubBindingOrigin,
  FEDERATION_MEMBER_STATUSES,
  FederationMemberStatus,
} from '../enums/federation.enum';

const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));
const VALID_STATUSES = new Set<string>(FEDERATION_MEMBER_STATUSES);
const VALID_ORIGINS = new Set<string>(CLUB_BINDING_ORIGINS);

export interface FederationMemberProps {
  federationId: string;
  userId: string;
  clubId: string | null;
  role: FederationMemberRole;
  status: FederationMemberStatus;
  bindingOrigin: ClubBindingOrigin | null;
  waitlistPosition: number | null;
  joinedAt: Date;
  updatedAt: Date;
}

export class FederationMember {
  private _id: string;
  private props: FederationMemberProps;

  constructor(
    props: Replace<
      FederationMemberProps,
      {
        clubId?: string | null;
        bindingOrigin?: ClubBindingOrigin | null;
        waitlistPosition?: number | null;
        joinedAt?: Date;
        updatedAt?: Date;
      }
    >,
    id?: string,
  ) {
    if (!props.federationId.trim() || !props.userId.trim()) {
      throw new DomainError(
        'federationId e userId são obrigatórios no vínculo de membro.',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    if (!VALID_ROLES.has(props.role)) {
      throw new DomainError('Papel de membro na federação inválido.', {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }

    if (!VALID_STATUSES.has(props.status)) {
      throw new DomainError('Status de membro na federação inválido.', {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }

    const bindingOrigin = props.bindingOrigin ?? null;
    if (bindingOrigin !== null && !VALID_ORIGINS.has(bindingOrigin)) {
      throw new DomainError('Origem de vínculo de clube inválida.', {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }

    // Regra: FED-MEM-09 — role administrativo (owner/admin/commissioner) é independente de comandar clube;
    // qualquer membro com clubId tem status "bound", e "staff" é exclusivo para staff sem clube.
    const clubId = props.clubId?.trim() || null;
    if (props.status === 'bound' && !clubId) {
      throw new DomainError(
        'Membro com status "bound" deve possuir um clubId vinculado.',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    if (props.status !== 'bound' && clubId !== null) {
      throw new DomainError(
        'Membro vinculado a um clube deve possuir status "bound", mantendo seu role administrativo.',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    if (
      props.status === 'staff' &&
      props.role === FederationMemberRole.MEMBER
    ) {
      throw new DomainError(
        'Status "staff" é exclusivo para papéis administrativos (owner, admin ou commissioner).',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    const waitlistPosition = props.waitlistPosition ?? null;
    if (
      waitlistPosition !== null &&
      (!Number.isInteger(waitlistPosition) || waitlistPosition < 1)
    ) {
      throw new DomainError('Posição na fila de espera deve ser >= 1.', {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }

    const now = props.joinedAt ?? new Date();
    this._id = id ?? randomUUID();
    this.props = {
      federationId: props.federationId.trim(),
      userId: props.userId.trim(),
      clubId,
      role: props.role,
      status: props.status,
      bindingOrigin,
      waitlistPosition,
      joinedAt: now,
      updatedAt: props.updatedAt ?? now,
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get userId(): string {
    return this.props.userId;
  }
  get clubId(): string | null {
    return this.props.clubId;
  }
  get role(): FederationMemberRole {
    return this.props.role;
  }
  get status(): FederationMemberStatus {
    return this.props.status;
  }
  get bindingOrigin(): ClubBindingOrigin | null {
    return this.props.bindingOrigin;
  }
  get waitlistPosition(): number | null {
    return this.props.waitlistPosition;
  }
  get joinedAt(): Date {
    return this.props.joinedAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
