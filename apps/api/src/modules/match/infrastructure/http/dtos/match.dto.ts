import {
  MATCH_CONFLICT_EVIDENCE_TARGET_SIDES,
  MATCH_CONFLICT_SCOPES,
  MATCH_CONFLICT_VERDICTS,
  MATCH_EVENT_TYPES,
  MATCH_GOAL_STYLES,
  MATCH_OUTCOME_KINDS,
  MATCH_PROOF_MAX_BYTES,
  MATCH_PROOF_MIME_TYPES,
  MATCH_REGISTRATION_METHODS,
  MATCH_STATUSES,
  MATCH_WALKOVER_SIDES,
  MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MAX_CONFLICT_JUSTIFICATION_LENGTH,
  MAX_EXPIRE_EXTEND_HOURS,
  MAX_MATCH_EVENT_MINUTE,
  MAX_MATCH_PENALTIES_SCORE,
  MAX_MATCH_SCORE,
  MAX_PLAYER_MATCH_RATING,
  MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  MIN_CONFLICT_JUSTIFICATION_LENGTH,
  MIN_EXPIRE_EXTEND_HOURS,
  MIN_MATCH_EVENT_MINUTE,
  MIN_MATCH_PENALTIES_SCORE,
  MIN_MATCH_SCORE,
  MIN_PLAYER_MATCH_RATING,
  PES6_POSITIONS,
  type ContractMatchEventType,
  type ContractMatchGoalStyle,
  type ContractMatchOutcomeKind,
  type ContractMatchRegistrationMethod,
  type ContractMatchStatus,
  type MatchConflictEvidenceTargetSide,
  type MatchConflictScope,
  type MatchConflictVerdict,
  type MatchProofMimeType,
  type MatchWalkoverSide,
} from '@repo/contracts';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { JsonObject } from 'src/shared/domain/types/json.type';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string') {
    const t = value.trim();
    return t.length === 0 ? undefined : t;
  }
  return value;
}

function toOptionalBoolean(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return value;
}

export class GetMatchesOverviewQueryDto {
  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsUUID()
  seasonId?: string;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsUUID()
  competitionId?: string;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsUUID()
  stageId?: string;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  roundNumber?: number;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsUUID()
  groupId?: string;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsIn(MATCH_STATUSES)
  status?: ContractMatchStatus;

  @Transform(({ value }) => toOptionalBoolean(value))
  @IsOptional()
  @IsBoolean()
  onlyMyClub?: boolean;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;

  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class MatchEventInputDto {
  @IsUUID()
  clubId!: string;

  @IsOptional()
  @IsUUID()
  playerId?: string | null;

  @IsOptional()
  @IsUUID()
  relatedPlayerId?: string | null;

  @IsIn(MATCH_EVENT_TYPES)
  type!: ContractMatchEventType;

  @IsOptional()
  @IsIn(MATCH_GOAL_STYLES)
  goalStyle?: ContractMatchGoalStyle | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_EVENT_MINUTE)
  @Max(MAX_MATCH_EVENT_MINUTE)
  minute?: number | null;
}

export class MatchPlayerAppearanceInputDto {
  @IsUUID()
  clubId!: string;

  @IsUUID()
  playerId!: string;

  @IsBoolean()
  isStarter!: boolean;

  @IsBoolean()
  participated!: boolean;

  @IsOptional()
  @IsIn(PES6_POSITIONS)
  playedPosition?: string | null;

  @IsOptional()
  @IsBoolean()
  isGoalkeeperAppearance?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(MIN_PLAYER_MATCH_RATING)
  @Max(MAX_PLAYER_MATCH_RATING)
  rating?: number | null;

  @IsOptional()
  @IsBoolean()
  isMotm?: boolean;

  @IsIn(['ai', 'manual'])
  source!: 'ai' | 'manual';
}

const STRICT_UTC_ISO_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/;

export class ProposeMatchScheduleRequestDto {
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'scheduledAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  scheduledAt!: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  serverRoom?: string | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(400)
  note?: string | null;

  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class AcceptMatchScheduleRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class SubmitMatchReportRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  homeScore!: number;

  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  awayScore!: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesHome?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesAway?: number | null;

  @IsOptional()
  @IsBoolean()
  wentToExtraTime?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MatchEventInputDto)
  events?: MatchEventInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(44)
  @ValidateNested({ each: true })
  @Type(() => MatchPlayerAppearanceInputDto)
  appearances?: MatchPlayerAppearanceInputDto[] | null;

  @IsOptional()
  @IsUUID()
  motmPlayerId?: string | null;

  @IsOptional()
  @IsObject()
  technicalStats?: JsonObject | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsBoolean()
  isWalkoverRequest?: boolean;

  @IsOptional()
  @IsIn(MATCH_WALKOVER_SIDES)
  walkoverWinnerSide?: MatchWalkoverSide | null;

  @IsIn(MATCH_REGISTRATION_METHODS)
  method!: ContractMatchRegistrationMethod;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];

  @IsOptional()
  @IsBoolean()
  homologateDirectly?: boolean;
}

export class MatchComplementPayloadDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MatchEventInputDto)
  events?: MatchEventInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(44)
  @ValidateNested({ each: true })
  @Type(() => MatchPlayerAppearanceInputDto)
  appearances?: MatchPlayerAppearanceInputDto[] | null;

  @IsOptional()
  @IsUUID()
  motmPlayerId?: string | null;

  @IsOptional()
  @IsObject()
  technicalStats?: JsonObject | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];
}

export class ConfirmMatchReportRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsIn(['confirm', 'confirm_and_complement'])
  mode!: 'confirm' | 'confirm_and_complement';

  @IsOptional()
  @ValidateNested()
  @Type(() => MatchComplementPayloadDto)
  complement?: MatchComplementPayloadDto;
}

export class CounterReportPayloadDto {
  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  homeScore!: number;

  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  awayScore!: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesHome?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesAway?: number | null;

  @IsOptional()
  @IsBoolean()
  wentToExtraTime?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MatchEventInputDto)
  events?: MatchEventInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(44)
  @ValidateNested({ each: true })
  @Type(() => MatchPlayerAppearanceInputDto)
  appearances?: MatchPlayerAppearanceInputDto[] | null;

  @IsOptional()
  @IsUUID()
  motmPlayerId?: string | null;

  @IsOptional()
  @IsObject()
  technicalStats?: JsonObject | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsIn(MATCH_REGISTRATION_METHODS)
  method!: ContractMatchRegistrationMethod;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  attachmentIds?: string[];
}

export class OpenMatchConflictRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(MIN_CONFLICT_JUSTIFICATION_LENGTH, MAX_CONFLICT_JUSTIFICATION_LENGTH)
  reason!: string;

  @IsOptional()
  @IsIn(MATCH_CONFLICT_SCOPES)
  scopeOverride?: MatchConflictScope;

  @IsOptional()
  @ValidateNested()
  @Type(() => CounterReportPayloadDto)
  counterReport?: CounterReportPayloadDto;
}

export class CustomArbitrationScoreDto {
  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  homeScore!: number;

  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  awayScore!: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesHome?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesAway?: number | null;

  @IsOptional()
  @IsBoolean()
  wentToExtraTime?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MatchEventInputDto)
  events?: MatchEventInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(44)
  @ValidateNested({ each: true })
  @Type(() => MatchPlayerAppearanceInputDto)
  appearances?: MatchPlayerAppearanceInputDto[] | null;

  @IsOptional()
  @IsUUID()
  motmPlayerId?: string | null;

  @IsOptional()
  @IsObject()
  technicalStats?: JsonObject | null;
}

export class ResolveMatchConflictRequestDto {
  @IsInt()
  @Min(1)
  expectedMatchVersion!: number;

  @IsInt()
  @Min(1)
  expectedConflictVersion!: number;

  @IsIn(MATCH_CONFLICT_VERDICTS)
  verdict!: MatchConflictVerdict;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(MIN_CONFLICT_JUSTIFICATION_LENGTH, MAX_CONFLICT_JUSTIFICATION_LENGTH)
  justification!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CustomArbitrationScoreDto)
  customScore?: CustomArbitrationScoreDto;
}

export class RequestConflictEvidenceDto {
  @IsIn(MATCH_CONFLICT_EVIDENCE_TARGET_SIDES)
  targetSide!: MatchConflictEvidenceTargetSide;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(
    MIN_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
    MAX_CONFLICT_EVIDENCE_MESSAGE_LENGTH,
  )
  message!: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'dueAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  dueAt?: string | null;
}

export class AddConflictAttachmentDto {
  @IsOptional()
  @IsUUID()
  evidenceRequestId?: string | null;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(1, 255)
  storageKey!: string;

  @IsIn(MATCH_PROOF_MIME_TYPES)
  mimeType!: MatchProofMimeType;

  @IsInt()
  @Min(1)
  @Max(MATCH_PROOF_MAX_BYTES)
  sizeBytes!: number;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Matches(/^[a-fA-F0-9]{64}$/)
  sha256!: string;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(180)
  originalFileName?: string | null;

  @Transform(({ value }) => trimString(value))
  @IsOptional()
  @IsString()
  @MaxLength(400)
  note?: string | null;
}

export class ApplyWalkoverRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsIn(['wo_home', 'wo_away', 'wo_double', 'not_played'])
  outcomeKind!: 'wo_home' | 'wo_away' | 'wo_double' | 'not_played';

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(MIN_CONFLICT_JUSTIFICATION_LENGTH, MAX_CONFLICT_JUSTIFICATION_LENGTH)
  justification!: string;
}

export class RectifyMatchRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(MIN_CONFLICT_JUSTIFICATION_LENGTH, MAX_CONFLICT_JUSTIFICATION_LENGTH)
  justification!: string;

  @IsIn(MATCH_OUTCOME_KINDS)
  outcomeKind!: ContractMatchOutcomeKind;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  homeScore?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_SCORE)
  @Max(MAX_MATCH_SCORE)
  awayScore?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesHome?: number | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MATCH_PENALTIES_SCORE)
  @Max(MAX_MATCH_PENALTIES_SCORE)
  penaltiesAway?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MatchEventInputDto)
  events?: MatchEventInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(44)
  @ValidateNested({ each: true })
  @Type(() => MatchPlayerAppearanceInputDto)
  appearances?: MatchPlayerAppearanceInputDto[] | null;

  @IsOptional()
  @IsUUID()
  motmPlayerId?: string | null;

  @IsOptional()
  @IsObject()
  technicalStats?: JsonObject | null;
}

export class OpenCompetitionRoundRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'opensAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  opensAt?: string | null;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'closesAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  closesAt?: string | null;
}

export class UpdateCompetitionRoundRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'opensAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  opensAt?: string | null;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(STRICT_UTC_ISO_REGEX, {
    message: 'closesAt deve estar em ISO-8601 UTC com sufixo Z.',
  })
  closesAt?: string | null;
}

export class ExtendCompetitionRoundRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_EXPIRE_EXTEND_HOURS)
  @Max(MAX_EXPIRE_EXTEND_HOURS)
  extendHours?: number;
}

export class CloseCompetitionRoundRequestDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}
