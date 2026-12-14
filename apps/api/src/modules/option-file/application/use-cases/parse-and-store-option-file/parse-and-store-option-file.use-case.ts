import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { OptionFileBinaryStorage } from 'src/modules/option-file/domain/protocols/option-file-binary-storage.protocol';
import { OptionFileParser } from 'src/modules/option-file/domain/protocols/option-file-parser.protocol';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { ParsedOptPlayer } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { TransactionManagerService } from 'src/shared/application/database/protocols/transaction-manager.protocol';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { PlayerOverallCalculator } from 'src/shared/domain/protocols/player-overall-calculator.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';

export interface ParseAndStoreOptionFileRequest {
  fileName: string;
  buffer: Uint8Array;
  name?: string;
  uploadedByUserId?: string | null;
  setAsDefaultTemplate?: boolean;
  isOfficialTemplate?: boolean;
}

export interface ParseAndStoreOptionFileResponse {
  snapshot: OptionFileSnapshot;
  cacheHit: boolean;
}

@Injectable()
export class ParseAndStoreOptionFileUseCase {
  constructor(
    private readonly optionFileParser: OptionFileParser,
    private readonly playerOverallCalculator: PlayerOverallCalculator,
    private readonly optionFileBinaryStorage: OptionFileBinaryStorage,
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  async execute(
    request: ParseAndStoreOptionFileRequest,
  ): Promise<ParseAndStoreOptionFileResponse> {
    if (request.buffer.length === 0) {
      throw new OptParseError('O arquivo Option File enviado está vazio.', {
        code: 'OPT_EMPTY_FILE',
        offset: 0,
        field: 'file',
      });
    }

    if (request.buffer.length > OPT_MAX_UPLOAD_BYTES) {
      throw new OptParseError(
        'O arquivo excede o tamanho máximo permitido de 5 MB.',
        {
          code: 'OPT_FILE_TOO_LARGE',
          offset: 0,
          field: 'fileSize',
          details: {
            maxBytes: OPT_MAX_UPLOAD_BYTES,
            actual: request.buffer.length,
          },
        },
      );
    }

    const sha256 = createHash('sha256').update(request.buffer).digest('hex');
    const existing =
      await this.optionFileSnapshotRepository.findBySha256(sha256);

    if (existing) {
      let currentSnapshot = existing;
      const hasBinaryOnStorage = existing.storageKey
        ? await this.optionFileBinaryStorage.exists(existing.storageKey)
        : false;

      // Garante que cache hit nunca deixe snapshot no banco sem o binário base no storage
      if (!hasBinaryOnStorage) {
        const repairedStorageKey = await this.optionFileBinaryStorage.save({
          sha256: existing.sha256,
          buffer: request.buffer,
        });
        if (existing.storageKey !== repairedStorageKey) {
          const now = this.clock.now();
          await this.optionFileSnapshotRepository.updateStorageKey({
            id: existing.id,
            storageKey: repairedStorageKey,
            updatedAt: now,
          });
          currentSnapshot =
            (await this.optionFileSnapshotRepository.findById(existing.id)) ??
            existing;
        }
      }

      if (request.setAsDefaultTemplate) {
        const now = this.clock.now();
        const promotedName = request.name?.trim() || currentSnapshot.name;
        await this.transactionManagerService.execute(async () => {
          await this.optionFileSnapshotRepository.promoteToDefaultTemplate({
            id: currentSnapshot.id,
            name: promotedName,
            updatedAt: now,
          });
        });
        const reloaded =
          (await this.optionFileSnapshotRepository.findById(
            currentSnapshot.id,
          )) ?? currentSnapshot;
        return { snapshot: reloaded, cacheHit: true };
      }

      return { snapshot: currentSnapshot, cacheHit: true };
    }

    const parsed = this.optionFileParser.parse({
      fileName: request.fileName,
      buffer: request.buffer,
    });

    const storageKey = await this.optionFileBinaryStorage.save({
      sha256: parsed.sha256,
      buffer: request.buffer,
    });

    const now = this.clock.now();
    const displayName =
      request.name?.trim() || request.fileName.trim() || 'Option File PES 6';

    const enrichedPlayers: ParsedOptPlayer[] = parsed.players.map((player) => ({
      ...player,
      overall: this.playerOverallCalculator.calculate({
        registeredPosition: player.registeredPosition,
        attributes99: player.attributes99,
        attributes8: player.attributes8,
        specialSkills: player.specialSkills,
      }),
    }));

    const snapshot = new OptionFileSnapshot(
      {
        sha256: parsed.sha256,
        name: displayName,
        fileName: request.fileName.trim() || 'KONAMI-WIN32PES6OPT',
        platform: parsed.platform,
        storageKey,
        containerMeta: parsed.containerMeta,
        isOfficialTemplate:
          request.isOfficialTemplate ?? Boolean(request.setAsDefaultTemplate),
        isDefaultTemplate: Boolean(request.setAsDefaultTemplate),
        clubsCount: parsed.clubs.length,
        playersCount: enrichedPlayers.length,
        clubs: parsed.clubs,
        players: enrichedPlayers,
        squads: parsed.squads,
        formations: parsed.formations ?? [],
        warnings: parsed.warnings,
        uploadedByUserId: request.uploadedByUserId ?? null,
        createdAt: now,
        updatedAt: now,
      },
      this.random.uuid(),
    );

    await this.transactionManagerService.execute(async () => {
      await this.optionFileSnapshotRepository.create(snapshot);
      if (request.setAsDefaultTemplate) {
        await this.optionFileSnapshotRepository.promoteToDefaultTemplate({
          id: snapshot.id,
          name: displayName,
          updatedAt: now,
        });
      }
    });

    return { snapshot, cacheHit: false };
  }
}
