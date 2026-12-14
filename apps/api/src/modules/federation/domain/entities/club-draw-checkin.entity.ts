import { randomUUID } from 'crypto';
import { DomainError } from 'src/shared/domain/errors/domain.error';
import { Replace } from 'src/utils/replace';

export interface ClubDrawCheckinProps {
  federationId: string;
  sessionId: string;
  memberId: string;
  checkedInAt: Date;
}

// Regra: FED-MEM-05
export class ClubDrawCheckin {
  private readonly _id: string;
  private readonly props: ClubDrawCheckinProps;

  constructor(
    props: Replace<ClubDrawCheckinProps, { checkedInAt?: Date }>,
    id?: string,
  ) {
    const federationId = props.federationId.trim();
    const sessionId = props.sessionId.trim();
    const memberId = props.memberId.trim();
    if (!federationId || !sessionId || !memberId) {
      throw new DomainError(
        'federationId, sessionId e memberId são obrigatórios no check-in do sorteio.',
        { code: 'INVALID_CLUB_DRAW_CHECKIN' },
      );
    }

    this._id = id ?? randomUUID();
    this.props = {
      federationId,
      sessionId,
      memberId,
      checkedInAt: props.checkedInAt ?? new Date(),
    };
  }

  get id(): string {
    return this._id;
  }
  get federationId(): string {
    return this.props.federationId;
  }
  get sessionId(): string {
    return this.props.sessionId;
  }
  get memberId(): string {
    return this.props.memberId;
  }
  get checkedInAt(): Date {
    return this.props.checkedInAt;
  }
}
