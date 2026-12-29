import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_CLUB_CHANGE_REASON_LENGTH } from 'src/modules/federation/domain/entities/club-change-request.entity';
import {
  MAX_CLUB_PREFERENCES,
  MAX_PREFERENCE_NOTE_LENGTH,
} from 'src/modules/federation/domain/entities/club-preference-request.entity';
import { MAX_JOIN_REQUEST_MESSAGE_LENGTH } from 'src/modules/federation/domain/entities/federation-join-request.entity';
import {
  CLUB_DRAW_MODES,
  type ClubDrawMode,
} from 'src/modules/federation/domain/enums/federation.enum';
import { MAX_CLUB_DRAW_SEED_LENGTH } from 'src/modules/federation/domain/services/club-draw.service';

// eslint-disable-next-line no-control-regex
const NO_CONTROL_CHARS_REGEX = /^[^\x00-\x1f\x7f]*$/;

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
  @IsUUID(undefined, { each: true })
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
  @IsUUID()
  clubId?: string | null;
}

export class AssignClubToMemberRequestDto {
  @IsUUID()
  clubId!: string;
}

export class OpenClubDrawRoundRequestDto {
  @IsOptional()
  @IsIn(CLUB_DRAW_MODES)
  drawMode?: ClubDrawMode;
}

export class UpdateClubDrawModeRequestDto {
  @IsIn(CLUB_DRAW_MODES)
  drawMode!: ClubDrawMode;
}

export class SetClubDrawParticipantCheckinRequestDto {
  @IsBoolean()
  checkedIn!: boolean;

  @IsOptional()
  @IsUUID()
  potDivisionId?: string | null;
}

export class SetClubDrawParticipantPotRequestDto {
  @IsOptional()
  @IsUUID()
  potDivisionId?: string | null;
}

export class LockClubDrawRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_CLUB_DRAW_SEED_LENGTH)
  @Matches(NO_CONTROL_CHARS_REGEX, {
    message: 'A tag do sorteio não pode conter caracteres de controle.',
  })
  adminTag?: string;
}

export class SubmitClubChangeRequestDto {
  @IsOptional()
  @IsUUID()
  requestedClubId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_CLUB_CHANGE_REASON_LENGTH)
  reason?: string | null;
}
