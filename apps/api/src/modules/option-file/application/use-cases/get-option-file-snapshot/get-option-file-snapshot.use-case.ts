import { Injectable } from '@nestjs/common';
import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';

@Injectable()
export class GetOptionFileSnapshotUseCase {
  constructor(
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
  ) {}

  async execute(snapshotId: string): Promise<OptionFileSnapshot> {
    const snapshot =
      await this.optionFileSnapshotRepository.findById(snapshotId);

    if (!snapshot) {
      throw new OptionFileSnapshotNotFoundError(snapshotId);
    }

    return snapshot;
  }
}
