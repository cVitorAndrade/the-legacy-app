import { randomUUID } from 'crypto';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

const VALID_ROLES = new Set<string>(Object.values(FederationMemberRole));

export interface FederationInviteRedemptionProps {
  federationId: string;
  inviteId: string;
  userId: string;
  memberId: string;
  assignedClubId: string | null;
  assignedRole: FederationMemberRole;
  redeemedAt: Date;
}

// Regra: FED-INV-06
export class FederationInviteRedemption {
  private readonly _id: string;
  private readonly props: FederationInviteRedemptionProps;

  constructor(
    props: Replace<
      FederationInviteRedemptionProps,
      {
        assignedClubId?: string | null;
        redeemedAt?: Date;
      }
    >,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const inviteId = props.inviteId.trim();
    const userId = props.userId.trim();
    const memberId = props.memberId.trim();

    if (!federationId || !inviteId || !userId || !memberId) {
      throw new DomainError(
        'federationId, inviteId, userId e memberId são obrigatórios no resgate de convite.',
        { code: 'INVALID_INVITE_REDEMPTION' },
      );
    }

    if (!VALID_ROLES.has(props.assignedRole)) {
      throw new DomainError('Papel atribuído no resgate de convite inválido.', {
        code: 'INVALID_INVITE_REDEMPTION',
      });
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      inviteId,
      userId,
      memberId,
      assignedClubId: props.assignedClubId?.trim() || null,
      assignedRole: props.assignedRole,
      redeemedAt: props.redeemedAt ?? new Date(),
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get inviteId(): string {
    return this.props.inviteId;
  }
  get userId(): string {
    return this.props.userId;
  }
  get memberId(): string {
    return this.props.memberId;
  }
  get assignedClubId(): string | null {
    return this.props.assignedClubId;
  }
  get assignedRole(): FederationMemberRole {
    return this.props.assignedRole;
  }
  get redeemedAt(): Date {
    return this.props.redeemedAt;
  }
}
