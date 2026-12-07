import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class OptionFileSnapshotNotFoundError extends ApplicationError {
  constructor(snapshotId: string) {
    super(`Snapshot de Option File "${snapshotId}" não encontrado.`, {
      code: 'OPTION_FILE_SNAPSHOT_NOT_FOUND',
      kind: 'NOT_FOUND',
    });
  }
}
