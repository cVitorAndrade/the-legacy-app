import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { FEDERATION_STATUSES } from 'src/modules/federation/domain/enums/federation.enum';

export class ListPublicFederationsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @IsIn([...FEDERATION_STATUSES, 'all'])
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  patch?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  format?: string;
}
