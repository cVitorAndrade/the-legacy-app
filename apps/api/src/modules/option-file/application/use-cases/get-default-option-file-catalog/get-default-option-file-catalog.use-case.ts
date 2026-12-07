import { Injectable } from '@nestjs/common';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';

@Injectable()
export class GetDefaultOptionFileCatalogUseCase {
  constructor(
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
  ) {}

  async execute(): Promise<OptionFileSnapshot | null> {
    return this.optionFileSnapshotRepository.findDefaultTemplate();
  }
}
