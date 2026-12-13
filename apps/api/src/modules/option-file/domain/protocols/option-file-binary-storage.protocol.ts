export interface SaveOptionFileBinaryInput {
  sha256: string;
  buffer: Uint8Array;
}

export abstract class OptionFileBinaryStorage {
  abstract save(input: SaveOptionFileBinaryInput): Promise<string>;
  abstract exists(storageKey: string): Promise<boolean>;
  abstract read(storageKey: string): Promise<Uint8Array>;
}
