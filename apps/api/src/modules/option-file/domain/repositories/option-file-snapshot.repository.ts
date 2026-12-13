import { OptionFileSnapshot } from '../entities/option-file-snapshot.entity';

export abstract class OptionFileSnapshotRepository {
  abstract create(snapshot: OptionFileSnapshot): Promise<void>;
  abstract findById(id: string): Promise<OptionFileSnapshot | null>;
  abstract findBySha256(sha256: string): Promise<OptionFileSnapshot | null>;
  abstract findDefaultTemplate(): Promise<OptionFileSnapshot | null>;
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
}
