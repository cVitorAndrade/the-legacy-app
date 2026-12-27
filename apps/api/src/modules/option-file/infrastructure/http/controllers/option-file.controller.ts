import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { decodePes6GrowthType } from '@repo/contracts';
import type { Response } from 'express';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from 'src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { OptionFileCatalogProjection } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import type { AuthenticatedUser } from 'src/shared/application/authorization/types/authenticated-user.type';
import { CurrentUser } from 'src/shared/infrastructure/http/decorators/current-user.decorator';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UploadedOptFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

function buildCatalogEtag(
  snapshot: Pick<
    OptionFileCatalogProjection,
    'sha256' | 'projectionVersion' | 'updatedAt'
  >,
): string {
  return `"opt-${snapshot.sha256}-v${snapshot.projectionVersion}-${snapshot.updatedAt.getTime()}"`;
}

function matchesIfNoneMatch(
  ifNoneMatchHeader: string | undefined,
  etag: string,
): boolean {
  if (!ifNoneMatchHeader) {
    return false;
  }
  const candidates = ifNoneMatchHeader
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return candidates.some(
    (candidate) =>
      candidate === '*' || candidate === etag || candidate === `W/${etag}`,
  );
}

// Regra: A03-05, A03-18 — expõe growthType + curva decodificada + ficha completa; originalClubName nullable e sem logoUrl vazio
export function presentOptionFileCatalog(
  snapshot: OptionFileSnapshot | OptionFileCatalogProjection,
) {
  return {
    snapshot: {
      id: snapshot.id,
      name: snapshot.name,
      fileName: snapshot.fileName,
      platform: snapshot.platform,
      sha256: snapshot.sha256,
      projectionVersion: snapshot.projectionVersion,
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
    })),
    players: snapshot.players.map((player) => ({
      id: String(player.optPlayerId),
      optPlayerId: player.optPlayerId,
      name: player.name,
      shirtName: player.shirtName,
      nationality: player.nationality,
      nationalityCode: player.nationalityCode,
      originalClubName: player.originalClubName ?? null,
      originalClubIndex: player.originalClubIndex,
      overall: player.overall,
      position: player.registeredPosition,
      playablePositions: player.playablePositions,
      age: player.age,
      heightCm: player.heightCm,
      weightKg: player.weightKg,
      preferredFoot: player.preferredFoot,
      favouredSide: player.favouredSide,
      injuryTolerance: player.injuryTolerance,
      growthType: player.growthType ?? null,
      growthCurve: decodePes6GrowthType(player.growthType),
      attributes99: player.attributes99,
      attributes8: player.attributes8,
      specialSkills: player.specialSkills,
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

  // Regra: A03-01, A03-12 — rota autenticada (sem @Public), projeção leve e ETag imutável por sha256
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('catalog')
  @HttpCode(HttpStatus.OK)
  async getDefaultCatalog(
    @Headers('if-none-match') ifNoneMatch?: string,
    @Res({ passthrough: true }) response?: Response,
  ) {
    const snapshot =
      await this.getDefaultOptionFileCatalogUseCase.executeCatalog();

    if (!snapshot) {
      return {
        snapshot: null,
        clubs: [],
        players: [],
      };
    }

    const etag = buildCatalogEtag(snapshot);
    response?.setHeader('ETag', etag);
    response?.setHeader(
      'Cache-Control',
      'private, max-age=300, must-revalidate',
    );

    if (matchesIfNoneMatch(ifNoneMatch, etag)) {
      response?.status(HttpStatus.NOT_MODIFIED);
      return;
    }

    return presentOptionFileCatalog(snapshot);
  }

  // Regra: A03-01, A03-12 — validação UUID na borda, autorização por usuário, projeção leve e ETag
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('snapshots/:snapshotId')
  @HttpCode(HttpStatus.OK)
  async getSnapshot(
    @Param('snapshotId') snapshotId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('if-none-match') ifNoneMatch?: string,
    @Res({ passthrough: true }) response?: Response,
  ) {
    if (!UUID_REGEX.test(snapshotId)) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        code: 'VALIDATION_ERROR',
        message: 'Identificador do Option File inválido.',
        details: [
          {
            field: 'snapshotId',
            code: 'IS_UUID',
            message: 'snapshotId deve ser um UUID válido.',
          },
        ],
      });
    }

    const snapshot = await this.getOptionFileSnapshotUseCase.executeCatalog(
      snapshotId,
      user.id,
    );

    const etag = buildCatalogEtag(snapshot);
    response?.setHeader('ETag', etag);
    response?.setHeader(
      'Cache-Control',
      'private, max-age=300, must-revalidate',
    );

    if (matchesIfNoneMatch(ifNoneMatch, etag)) {
      response?.status(HttpStatus.NOT_MODIFIED);
      return;
    }

    return presentOptionFileCatalog(snapshot);
  }

  // Regra: A03-01 — rate limit dedicado para parsing CPU-bound em worker_threads
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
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
