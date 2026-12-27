import { ApplicationError } from 'src/shared/domain/errors/application.error';

export class OptionFileSnapshotDuplicateSha256Error extends ApplicationError {
  constructor(sha256: string) {
    super('Já existe um snapshot de Option File registrado com este SHA-256.', {
      code: 'OPT_SNAPSHOT_DUPLICATE_SHA256',
      kind: 'CONFLICT',
      details: { sha256 },
    });
  }
}
