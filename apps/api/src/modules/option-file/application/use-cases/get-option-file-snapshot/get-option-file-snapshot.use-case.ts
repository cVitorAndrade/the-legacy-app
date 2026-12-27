import { Injectable } from '@nestjs/common';
import { OptionFileSnapshotNotFoundError } from 'src/modules/option-file/application/errors/option-file-snapshot-not-found.error';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { OptionFileSnapshotRepository } from 'src/modules/option-file/domain/repositories/option-file-snapshot.repository';
import { OptionFileCatalogProjection } from 'src/modules/option-file/domain/types/opt-snapshot.types';

@Injectable()
export class GetOptionFileSnapshotUseCase {
  constructor(
    private readonly optionFileSnapshotRepository: OptionFileSnapshotRepository,
  ) {}

  /**
   * Busca o snapshot completo (incluindo squads/formations/containerMeta) para fluxos internos como Deploy.
   * Fail-closed por padrão: exige `requesterUserId` e aplica autorização na consulta antes de carregar JSONBs pesados (PLT-TEN-01, A03-01).
   */
  async execute(
    snapshotId: string,
    requesterUserId: string,
  ): Promise<OptionFileSnapshot> {
    const snapshot = await this.optionFileSnapshotRepository.findByIdForUser(
      snapshotId,
      requesterUserId,
    );

    if (!snapshot) {
      throw new OptionFileSnapshotNotFoundError(snapshotId);
    }

    return snapshot;
  }

  /**
   * Projeção leve de catálogo autorizada por usuário na borda HTTP (A03-01, A03-12).
   * Permite acesso somente se `isOfficialTemplate`, `uploadedByUserId === userId`
   * ou membro de federação vinculada ao snapshot; caso contrário retorna 404.
   */
  async executeCatalog(
    snapshotId: string,
    requesterUserId: string,
  ): Promise<OptionFileCatalogProjection> {
    const projection =
      await this.optionFileSnapshotRepository.findCatalogByIdForUser(
        snapshotId,
        requesterUserId,
      );

    if (!projection) {
      throw new OptionFileSnapshotNotFoundError(snapshotId);
    }

    return projection;
  }
}
