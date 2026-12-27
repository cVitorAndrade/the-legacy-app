import { ParsedOptFileResult } from '../types/opt-snapshot.types';

export interface ParseOptionFileInput {
  fileName: string;
  buffer: Uint8Array;
}

export abstract class OptionFileParser {
  abstract parse(input: ParseOptionFileInput): Promise<ParsedOptFileResult>;
}
