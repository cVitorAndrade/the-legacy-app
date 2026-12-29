import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  MAX_INVITE_EXPIRY_HOURS,
  MAX_INVITE_LABEL_LENGTH,
  MAX_INVITE_MAX_USES,
  MIN_INVITE_EXPIRY_HOURS,
  MIN_INVITE_LABEL_LENGTH,
  MIN_INVITE_MAX_USES,
} from 'src/modules/federation/domain/entities/federation-invite.entity';
import {
  FEDERATION_INVITE_KINDS,
  type FederationInviteKind,
} from 'src/modules/federation/domain/enums/federation.enum';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';

export class CreateFederationInviteRequestDto {
  @IsIn(FEDERATION_INVITE_KINDS)
  kind!: FederationInviteKind;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(MIN_INVITE_LABEL_LENGTH)
  @MaxLength(MAX_INVITE_LABEL_LENGTH)
  label!: string;

  @IsOptional()
  @IsIn([
    FederationMemberRole.MEMBER,
    FederationMemberRole.COMMISSIONER,
    FederationMemberRole.ADMIN,
  ])
  targetRole?: FederationMemberRole;

  @IsOptional()
  @IsUUID()
  targetClubId?: string | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_INVITE_MAX_USES)
  @Max(MAX_INVITE_MAX_USES)
  maxUses?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_INVITE_EXPIRY_HOURS)
  @Max(MAX_INVITE_EXPIRY_HOURS)
  expiresInHours?: number | null;
}

export class InviteVersionRequestDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  expectedVersion?: number;
}
