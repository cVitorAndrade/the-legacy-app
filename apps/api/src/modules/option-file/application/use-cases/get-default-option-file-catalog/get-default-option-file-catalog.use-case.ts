import { Injectable } from '@nestjs/common';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { OptionFileCatalogProjection } from 'src/modules/option-file/domain/types/opt-snapshot.types';

@Injectable()
export class GetDefaultOptionFileCatalogUseCase {
  constructor(
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
  ) {}

  async execute(): Promise<OptionFileSnapshot | null> {
    return this.optionFileSnapshotRepository.findDefaultTemplate();
  }

  /** Checagem leve (`SELECT id LIMIT 1`) sem carregar JSONBs. */
  async hasDefaultTemplate(): Promise<boolean> {
    return this.optionFileSnapshotRepository.hasDefaultTemplate();
  }

  /** Retorna projeção leve do template padrão para a borda HTTP (A03-12). */
  async executeCatalog(): Promise<OptionFileCatalogProjection | null> {
    return this.optionFileSnapshotRepository.findDefaultTemplateCatalog();
  }
}
