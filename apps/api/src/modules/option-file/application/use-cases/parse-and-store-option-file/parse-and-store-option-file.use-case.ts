import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { RecordAuditLogUseCase } from 'src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { OptionFileSnapshotDuplicateSha256Error } from 'src/modules/option-file/application/errors/option-file-snapshot-duplicate-sha256.error';
import {
  CURRENT_OPT_PROJECTION_VERSION,
  OPT_MAX_UPLOAD_BYTES,
} from 'src/modules/option-file/domain/constants/opt-limits.constants';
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

function needsProjectionUpgrade(snapshot: OptionFileSnapshot): boolean {
  if (snapshot.projectionVersion < CURRENT_OPT_PROJECTION_VERSION) {
    return true;
  }
  if (snapshot.clubsCount > 0 && snapshot.formations.length === 0) {
    return true;
  }
  if (
    snapshot.players.some(
      (player) => player.growthType === undefined || player.growthType === null,
    )
  ) {
    return true;
  }
  return false;
}

@Injectable()
export class ParseAndStoreOptionFileUseCase {
  constructor(
    private readonly optionFileParser: OptionFileParser,
    private readonly playerOverallCalculator: PlayerOverallCalculator,
    private readonly optionFileBinaryStorage: OptionFileBinaryStorage,
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
    private readonly transactionManagerService: TransactionManagerService,
    private readonly recordAuditLogUseCase: RecordAuditLogUseCase,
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
      const maxMb = Math.round(OPT_MAX_UPLOAD_BYTES / (1024 * 1024));
      throw new OptParseError(
        `O arquivo excede o tamanho máximo permitido de ${maxMb} MB.`,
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
      return this.handleCacheHit(existing, request);
    }

    const parsed = await this.optionFileParser.parse({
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
    const isOfficialTemplate =
      request.isOfficialTemplate ?? Boolean(request.setAsDefaultTemplate);
    const snapshotId = this.random.uuid();

    const enrichedPlayers: ParsedOptPlayer[] = parsed.players.map((player) => ({
      ...player,
      overall: this.playerOverallCalculator.calculate({
        registeredPosition: player.registeredPosition,
        attributes99: player.attributes99,
        attributes8: player.attributes8,
        specialSkills: player.specialSkills,
      }),
    }));

    const baseSnapshotProps = {
      sha256: parsed.sha256,
      name: displayName,
      fileName: request.fileName.trim() || 'KONAMI-WIN32PES6OPT',
      platform: parsed.platform,
      storageKey,
      containerMeta: parsed.containerMeta,
      projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
      isOfficialTemplate,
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
    };

    // Regra: OPT-VAL-01 (A03-02) — insere sempre com isDefaultTemplate: false antes de promoteToDefaultTemplate
    // para nunca colidir com o índice único parcial option_file_snapshots_single_default_key
    const snapshotToInsert = new OptionFileSnapshot(
      {
        ...baseSnapshotProps,
        isDefaultTemplate: false,
      },
      snapshotId,
    );

    const finalSnapshot = request.setAsDefaultTemplate
      ? new OptionFileSnapshot(
          {
            ...baseSnapshotProps,
            isOfficialTemplate: true,
            isDefaultTemplate: true,
          },
          snapshotId,
        )
      : snapshotToInsert;

    try {
      await this.transactionManagerService.execute(async () => {
        await this.optionFileSnapshotRepository.create(snapshotToInsert);

        if (request.uploadedByUserId) {
          await this.optionFileSnapshotRepository.grantUserAccess({
            snapshotId,
            userId: request.uploadedByUserId,
            grantedAt: now,
          });
        }

        if (request.setAsDefaultTemplate) {
          await this.optionFileSnapshotRepository.promoteToDefaultTemplate({
            id: snapshotId,
            name: displayName,
            updatedAt: now,
          });
        }

        // Regra: PLT-AUD-01 (A03-02) — registra importação de snapshot OPT em audit_logs
        await this.recordAuditLogUseCase.execute({
          actorUserId: request.uploadedByUserId ?? null,
          action: 'OPT_SNAPSHOT_IMPORTED',
          entityType: 'option_file_snapshot',
          entityId: finalSnapshot.id,
          after: {
            sha256: finalSnapshot.sha256,
            fileName: finalSnapshot.fileName,
            platform: finalSnapshot.platform,
            projectionVersion: finalSnapshot.projectionVersion,
            clubsCount: finalSnapshot.clubsCount,
            playersCount: finalSnapshot.playersCount,
            warningsCount: finalSnapshot.warnings.length,
            isOfficialTemplate: finalSnapshot.isOfficialTemplate,
            isDefaultTemplate: finalSnapshot.isDefaultTemplate,
          },
        });

        if (request.setAsDefaultTemplate) {
          await this.recordAuditLogUseCase.execute({
            actorUserId: request.uploadedByUserId ?? null,
            action: 'OPT_DEFAULT_TEMPLATE_PROMOTED',
            entityType: 'option_file_snapshot',
            entityId: finalSnapshot.id,
            after: {
              name: displayName,
              sha256: finalSnapshot.sha256,
              isDefaultTemplate: true,
            },
          });
        }
      });
    } catch (error) {
      // Regra: OPT-VAL-01 (A03-02) — corrida concorrente traduzida pelo repositório converge idempotentemente para cacheHit
      if (error instanceof OptionFileSnapshotDuplicateSha256Error) {
        const concurrentExisting =
          await this.optionFileSnapshotRepository.findBySha256(sha256);
        if (concurrentExisting) {
          return this.handleCacheHit(concurrentExisting, request);
        }
      }
      throw error;
    }

    return { snapshot: finalSnapshot, cacheHit: false };
  }

  private async handleCacheHit(
    existing: OptionFileSnapshot,
    request: ParseAndStoreOptionFileRequest,
  ): Promise<ParseAndStoreOptionFileResponse> {
    let currentSnapshot = existing;
    const hasBinaryOnStorage = existing.storageKey
      ? await this.optionFileBinaryStorage.exists(existing.storageKey)
      : false;

    // Garante que cache hit nunca deixe snapshot no banco sem o binário base no storage (A03-02)
    let repairedStorageKey: string | null = null;
    if (!hasBinaryOnStorage) {
      repairedStorageKey = await this.optionFileBinaryStorage.save({
        sha256: existing.sha256,
        buffer: request.buffer,
      });
    }

    // Regra: A03-02 — re-parseia projeção legada sem formationsJson/growthType ou projectionVersion defasada
    const shouldUpgradeProjection = needsProjectionUpgrade(existing);
    let upgradedParsed: {
      clubsCount: number;
      playersCount: number;
      clubs: OptionFileSnapshot['clubs'];
      players: ParsedOptPlayer[];
      squads: OptionFileSnapshot['squads'];
      formations: OptionFileSnapshot['formations'];
      warnings: OptionFileSnapshot['warnings'];
    } | null = null;

    if (shouldUpgradeProjection) {
      const parsed = await this.optionFileParser.parse({
        fileName: request.fileName,
        buffer: request.buffer,
      });
      const enrichedPlayers: ParsedOptPlayer[] = parsed.players.map(
        (player) => ({
          ...player,
          overall: this.playerOverallCalculator.calculate({
            registeredPosition: player.registeredPosition,
            attributes99: player.attributes99,
            attributes8: player.attributes8,
            specialSkills: player.specialSkills,
          }),
        }),
      );
      upgradedParsed = {
        clubsCount: parsed.clubs.length,
        playersCount: enrichedPlayers.length,
        clubs: parsed.clubs,
        players: enrichedPlayers,
        squads: parsed.squads,
        formations: parsed.formations ?? [],
        warnings: parsed.warnings,
      };
    }

    const shouldUpdateStorageKey =
      repairedStorageKey !== null && existing.storageKey !== repairedStorageKey;
    const shouldPromoteDefault = Boolean(request.setAsDefaultTemplate);
    const shouldPromoteOfficial =
      !shouldPromoteDefault &&
      Boolean(request.isOfficialTemplate) &&
      !existing.isOfficialTemplate;
    // Regra: PLT-TEN-01 (A03-01) — usuário que enviou o mesmo .opt comunitário provou posse dos bytes e ganha acesso
    const shouldGrantUserAccess =
      Boolean(request.uploadedByUserId) &&
      !existing.isOfficialTemplate &&
      !shouldPromoteDefault &&
      !shouldPromoteOfficial &&
      existing.uploadedByUserId !== request.uploadedByUserId;

    const hasSnapshotMutation =
      shouldUpdateStorageKey ||
      upgradedParsed !== null ||
      shouldPromoteDefault ||
      shouldPromoteOfficial;

    if (hasSnapshotMutation || shouldGrantUserAccess) {
      const now = this.clock.now();
      const promotedName = request.name?.trim() || existing.name;

      await this.transactionManagerService.execute(async () => {
        if (shouldGrantUserAccess && request.uploadedByUserId) {
          await this.optionFileSnapshotRepository.grantUserAccess({
            snapshotId: existing.id,
            userId: request.uploadedByUserId,
            grantedAt: now,
          });
        }

        if (shouldUpdateStorageKey && repairedStorageKey) {
          await this.optionFileSnapshotRepository.updateStorageKey({
            id: existing.id,
            storageKey: repairedStorageKey,
            updatedAt: now,
          });
          await this.recordAuditLogUseCase.execute({
            actorUserId: request.uploadedByUserId ?? null,
            action: 'OPT_BINARY_REPAIRED',
            entityType: 'option_file_snapshot',
            entityId: existing.id,
            before: { storageKey: existing.storageKey },
            after: { storageKey: repairedStorageKey },
          });
        }

        if (upgradedParsed) {
          await this.optionFileSnapshotRepository.updateParsedProjection({
            id: existing.id,
            projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
            clubsCount: upgradedParsed.clubsCount,
            playersCount: upgradedParsed.playersCount,
            clubs: upgradedParsed.clubs,
            players: upgradedParsed.players,
            squads: upgradedParsed.squads,
            formations: upgradedParsed.formations,
            warnings: upgradedParsed.warnings,
            updatedAt: now,
          });
          await this.recordAuditLogUseCase.execute({
            actorUserId: request.uploadedByUserId ?? null,
            action: 'OPT_PROJECTION_UPGRADED',
            entityType: 'option_file_snapshot',
            entityId: existing.id,
            before: {
              projectionVersion: existing.projectionVersion,
              formationsCount: existing.formations.length,
            },
            after: {
              projectionVersion: CURRENT_OPT_PROJECTION_VERSION,
              formationsCount: upgradedParsed.formations.length,
              playersCount: upgradedParsed.playersCount,
            },
          });
        }

        if (shouldPromoteDefault) {
          await this.optionFileSnapshotRepository.promoteToDefaultTemplate({
            id: existing.id,
            name: promotedName,
            updatedAt: now,
          });
          await this.recordAuditLogUseCase.execute({
            actorUserId: request.uploadedByUserId ?? null,
            action: 'OPT_DEFAULT_TEMPLATE_PROMOTED',
            entityType: 'option_file_snapshot',
            entityId: existing.id,
            before: {
              name: existing.name,
              isDefaultTemplate: existing.isDefaultTemplate,
            },
            after: {
              name: promotedName,
              isDefaultTemplate: true,
            },
          });
        } else if (shouldPromoteOfficial) {
          await this.optionFileSnapshotRepository.promoteToOfficialTemplate({
            id: existing.id,
            name: promotedName,
            updatedAt: now,
          });
          await this.recordAuditLogUseCase.execute({
            actorUserId: request.uploadedByUserId ?? null,
            action: 'OPT_OFFICIAL_TEMPLATE_PROMOTED',
            entityType: 'option_file_snapshot',
            entityId: existing.id,
            before: {
              name: existing.name,
              isOfficialTemplate: existing.isOfficialTemplate,
            },
            after: {
              name: promotedName,
              isOfficialTemplate: true,
            },
          });
        }
      });

      if (hasSnapshotMutation) {
        currentSnapshot =
          (await this.optionFileSnapshotRepository.findById(existing.id)) ??
          existing;
      }
    }

    return { snapshot: currentSnapshot, cacheHit: true };
  }
}
