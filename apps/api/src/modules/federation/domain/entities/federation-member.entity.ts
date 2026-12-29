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
  version: number;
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
        version?: number;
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
    // qualquer membro com clubId tem status "bound", "staff" é exclusivo para staff sem clube e
    // "spectator" é exclusivo para member sem clube.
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

    if (props.status !== 'bound' && bindingOrigin !== null) {
      throw new DomainError(
        'bindingOrigin só pode ser definido quando o membro estiver vinculado a um clube (status "bound").',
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

    if (
      props.status === 'spectator' &&
      props.role !== FederationMemberRole.MEMBER
    ) {
      throw new DomainError(
        'Status "spectator" é exclusivo para membros comuns (member); staff sem clube utiliza status "staff".',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    // Regra: FED-MEM-06 (A12-12) — status "waitlist" <-> waitlistPosition >= 1
    const waitlistPosition = props.waitlistPosition ?? null;
    if (
      waitlistPosition !== null &&
      (!Number.isInteger(waitlistPosition) || waitlistPosition < 1)
    ) {
      throw new DomainError('Posição na fila de espera deve ser >= 1.', {
        code: 'INVALID_FEDERATION_MEMBER',
      });
    }

    if (props.status === 'waitlist' && waitlistPosition === null) {
      throw new DomainError(
        'Membro na fila de espera (status "waitlist") exige waitlistPosition >= 1.',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    if (props.status !== 'waitlist' && waitlistPosition !== null) {
      throw new DomainError(
        'waitlistPosition só pode ser informado quando status = "waitlist".',
        { code: 'INVALID_FEDERATION_MEMBER' },
      );
    }

    // Regra: A12-04 — controle otimista de versão
    const version = props.version ?? 1;
    if (!Number.isInteger(version) || version < 1) {
      throw new DomainError('Versão do membro na federação deve ser >= 1.', {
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
      version,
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
  get version(): number {
    return this.props.version;
  }
  get joinedAt(): Date {
    return this.props.joinedAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get isStaffRole(): boolean {
    return this.props.role !== FederationMemberRole.MEMBER;
  }

  // Regra: FED-MEM-09 — mantém o role administrativo ao assumir clube
  bindClub(params: {
    clubId: string;
    bindingOrigin: ClubBindingOrigin;
    now: Date;
  }): FederationMember {
    if (this.props.clubId !== null) {
      throw new DomainError('Este membro já está vinculado a um clube.', {
        code: 'ALREADY_HAS_CLUB',
      });
    }

    return new FederationMember(
      {
        ...this.props,
        clubId: params.clubId,
        status: 'bound',
        bindingOrigin: params.bindingOrigin,
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-09, FED-MEM-10 — ao liberar clube, preserva papel staff se aplicável
  unbindClub(params: { now: Date }): FederationMember {
    if (this.props.clubId === null) {
      throw new DomainError('Este membro não possui clube vinculado.', {
        code: 'MEMBER_HAS_NO_CLUB',
      });
    }

    return new FederationMember(
      {
        ...this.props,
        clubId: null,
        status: this.isStaffRole ? 'staff' : 'unassigned',
        bindingOrigin: null,
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-09, FED-MEM-10 — troca atômica de clube preservando role e incrementando version 1x
  rebindClub(params: {
    clubId: string;
    bindingOrigin: ClubBindingOrigin;
    now: Date;
  }): FederationMember {
    if (this.props.clubId === null) {
      throw new DomainError('Este membro não possui clube vinculado.', {
        code: 'MEMBER_HAS_NO_CLUB',
      });
    }

    return new FederationMember(
      {
        ...this.props,
        clubId: params.clubId,
        status: 'bound',
        bindingOrigin: params.bindingOrigin,
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-09, FED-INV-03 — promove papel sem rebaixar OWNER/ADMIN e sem perder clube
  promoteStaffRole(params: {
    targetRole: FederationMemberRole.ADMIN | FederationMemberRole.COMMISSIONER;
    now: Date;
  }): FederationMember {
    const nextRole =
      this.props.role === FederationMemberRole.OWNER ||
      this.props.role === FederationMemberRole.ADMIN
        ? this.props.role
        : params.targetRole;

    const nextStatus: FederationMemberStatus =
      this.props.clubId !== null ? 'bound' : 'staff';

    return new FederationMember(
      {
        ...this.props,
        role: nextRole,
        status: nextStatus,
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-06
  enterWaitlist(params: { position: number; now: Date }): FederationMember {
    if (this.props.clubId !== null) {
      throw new DomainError(
        'Membro com clube vinculado não pode entrar na fila de espera.',
        { code: 'ALREADY_HAS_CLUB' },
      );
    }

    return new FederationMember(
      {
        ...this.props,
        status: 'waitlist',
        waitlistPosition: params.position,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-06
  leaveWaitlist(params: { now: Date }): FederationMember {
    if (this.props.status !== 'waitlist') {
      return this;
    }

    return new FederationMember(
      {
        ...this.props,
        status: this.isStaffRole ? 'staff' : 'unassigned',
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }

  // Regra: FED-MEM-09 (A12-07) — persiste modo espectador para member sem clube; staff permanece em "staff"
  enterSpectatorMode(params: { now: Date }): FederationMember {
    if (this.props.clubId !== null) {
      throw new DomainError(
        'Membro vinculado a um clube não pode entrar em modo espectador.',
        { code: 'ALREADY_HAS_CLUB' },
      );
    }

    const nextStatus: FederationMemberStatus = this.isStaffRole
      ? 'staff'
      : 'spectator';

    return new FederationMember(
      {
        ...this.props,
        status: nextStatus,
        waitlistPosition: null,
        version: this.props.version + 1,
        updatedAt: params.now,
      },
      this._id,
    );
  }
}
