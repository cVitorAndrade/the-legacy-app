import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';
import { Public } from 'src/shared/infrastructure/http/decorators/public.decorator';

export interface UploadedOptFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

export function presentOptionFileCatalog(snapshot: OptionFileSnapshot) {
  return {
    snapshot: {
      id: snapshot.id,
      name: snapshot.name,
      fileName: snapshot.fileName,
      platform: snapshot.platform,
      sha256: snapshot.sha256,
      isOfficialTemplate: snapshot.isOfficialTemplate,
      isDefaultTemplate: snapshot.isDefaultTemplate,
      clubsCount: snapshot.clubsCount,
      playersCount: snapshot.playersCount,
      warnings: snapshot.warnings,
      createdAt: snapshot.createdAt.toISOString(),
    },
    clubs: snapshot.clubs.map((club) => ({
      id: String(club.optClubIndex),
      optClubIndex: club.optClubIndex,
      name: club.name,
      abbreviation: club.abbreviation,
      primaryColorHex: club.primaryColorHex,
      secondaryColorHex: club.secondaryColorHex,
      logoUrl: '',
    })),
    players: snapshot.players.map((player) => ({
      id: String(player.optPlayerId),
      optPlayerId: player.optPlayerId,
      name: player.name,
      nationality: player.nationality,
      originalClub: player.originalClubName ?? 'Sem Clube',
      originalClubIndex: player.originalClubIndex,
      overall: player.overall,
      position: player.registeredPosition,
      playablePositions: player.playablePositions,
      age: player.age,
      attributes8: player.attributes8,
    })),
  };
}

@Controller('option-file')
export class OptionFileController {
  constructor(
    private readonly getDefaultOptionFileCatalogUseCase: GetDefaultOptionFileCatalogUseCase,
    private readonly getOptionFileSnapshotUseCase: GetOptionFileSnapshotUseCase,
    private readonly parseAndStoreOptionFileUseCase: ParseAndStoreOptionFileUseCase,
  ) {}

  @Public()
  @Get('catalog')
  @HttpCode(HttpStatus.OK)
  async getDefaultCatalog() {
    const snapshot = await this.getDefaultOptionFileCatalogUseCase.execute();

    if (!snapshot) {
      return {
        snapshot: null,
        clubs: [],
        players: [],
      };
    }

    return presentOptionFileCatalog(snapshot);
  }

  @Get('snapshots/:snapshotId')
  @HttpCode(HttpStatus.OK)
  async getSnapshot(@Param('snapshotId') snapshotId: string) {
    const snapshot =
      await this.getOptionFileSnapshotUseCase.execute(snapshotId);
    return presentOptionFileCatalog(snapshot);
  }

  @Post('parse')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: OPT_MAX_UPLOAD_BYTES,
      },
    }),
  )
  async parseOptionFile(
    @UploadedFile() file: UploadedOptFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new OptParseError(
        'Envie um arquivo Option File válido no campo "file".',
        {
          code: 'OPT_EMPTY_FILE',
          field: 'file',
        },
      );
    }

    const { snapshot, cacheHit } =
      await this.parseAndStoreOptionFileUseCase.execute({
        fileName: file.originalname,
        buffer: file.buffer,
        uploadedByUserId: user.id,
      });

    return {
      ...presentOptionFileCatalog(snapshot),
      cacheHit,
    };
  }
}
