import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MAX_CLUB_CHANGE_REASON_LENGTH } from 'src/modules/federation/domain/entities/club-change-request.entity';
import {
  MAX_CLUB_PREFERENCES,
  MAX_PREFERENCE_NOTE_LENGTH,
} from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { MAX_JOIN_REQUEST_MESSAGE_LENGTH } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import { MAX_CLUB_DRAW_SEED_LENGTH } from 'src/modules/federation/domain/services/club-draw.service';

export class SubmitJoinRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_JOIN_REQUEST_MESSAGE_LENGTH)
  message?: string | null;
}

export class ReviewDecisionDto {
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';
}

export class ClaimClubRequestDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  expectedVersion?: number;
}

export class SubmitClubPreferenceRequestDto {
  @IsArray()
  @ArrayMaxSize(MAX_CLUB_PREFERENCES)
  @IsString({ each: true })
  preferredClubIds!: string[];

  @IsBoolean()
  anyAvailableClub!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_PREFERENCE_NOTE_LENGTH)
  note?: string | null;
}

export class ReviewClubPreferenceRequestDto {
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  @MinLength(1)
  clubId?: string | null;
}

export class AssignClubToMemberRequestDto {
  @IsString()
  @MinLength(1)
  clubId!: string;
}

export class UpdateClubDrawSeedRequestDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_CLUB_DRAW_SEED_LENGTH)
  seed?: string;

  @IsOptional()
  @IsBoolean()
  reroll?: boolean;
}

export class LockClubDrawRequestDto {
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(MAX_CLUB_DRAW_SEED_LENGTH)
  expectedFingerprint?: string;
}

export class SubmitClubChangeRequestDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  requestedClubId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_CLUB_CHANGE_REASON_LENGTH)
  reason?: string | null;
}
