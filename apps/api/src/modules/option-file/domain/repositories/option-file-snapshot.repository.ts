import { OptionFileSnapshot } from '../entities/option-file-snapshot.entity';
import {
  OptParseWarning,
  OptionFileCatalogProjection,
  ParsedOptClub,
  ParsedOptFormation,
  ParsedOptPlayer,
  ParsedOptSquad,
} from '../types/opt-snapshot.types';

export interface UpdateOptionFileSnapshotProjectionParams {
  id: string;
  projectionVersion: number;
  clubsCount: number;
  playersCount: number;
  clubs: ParsedOptClub[];
  players: ParsedOptPlayer[];
  squads: ParsedOptSquad[];
  formations: ParsedOptFormation[];
  warnings: OptParseWarning[];
  updatedAt: Date;
}

export abstract class OptionFileSnapshotRepository {
  abstract create(snapshot: OptionFileSnapshot): Promise<void>;
  abstract findById(id: string): Promise<OptionFileSnapshot | null>;
  /** Busca o snapshot completo com checagem de autorização na mesma query (PLT-TEN-01, A03-01). */
  abstract findByIdForUser(
    id: string,
    userId: string,
  ): Promise<OptionFileSnapshot | null>;
  abstract findBySha256(sha256: string): Promise<OptionFileSnapshot | null>;
  abstract findDefaultTemplate(): Promise<OptionFileSnapshot | null>;
  /** Checagem ultraleve (`SELECT id LIMIT 1`) sem carregar JSONBs para verificar existência de template padrão. */
  abstract hasDefaultTemplate(): Promise<boolean>;
  /** Projeção leve sem squadsJson, formationsJson nem containerMeta (A03-12). */
  abstract findDefaultTemplateCatalog(): Promise<OptionFileCatalogProjection | null>;
  /** Projeção leve com checagem de autorização na mesma consulta (A03-01, A03-12). */
  abstract findCatalogByIdForUser(
    id: string,
    userId: string,
  ): Promise<OptionFileCatalogProjection | null>;
  /** Verifica se o usuário pode acessar o snapshot (oficial, uploader, concessão de posse ou membro de federação — A03-01). */
  abstract canUserAccessSnapshot(
    snapshotId: string,
    userId: string,
  ): Promise<boolean>;
  /** Concede acesso idempotente ao usuário que provou posse integral dos bytes do `.opt` (PLT-TEN-01, A03-01). */
  abstract grantUserAccess(params: {
    snapshotId: string;
    userId: string;
    grantedAt: Date;
  }): Promise<void>;
  abstract promoteToOfficialTemplate(params: {
    id: string;
    name: string;
    updatedAt: Date;
  }): Promise<void>;
  abstract promoteToDefaultTemplate(params: {
    id: string;
    name: string;
    updatedAt: Date;
  }): Promise<void>;
  abstract updateStorageKey(params: {
    id: string;
    storageKey: string;
    updatedAt: Date;
  }): Promise<void>;
  abstract updateParsedProjection(
    params: UpdateOptionFileSnapshotProjectionParams,
  ): Promise<void>;
}
