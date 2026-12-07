import { Injectable } from '@nestjs/common';
import {
  OptionFileParser,
  ParseOptionFileInput,
} from 'src/modules/option-file/domain/protocols/option-file-parser.protocol';
import { ParsedOptFileResult } from 'src/modules/option-file/domain/types/opt-snapshot.types';
import { parsePes6OptionFile } from '../binary/pes6-opt-payload.parser';

@Injectable()
export class Pes6OptionFileParserAdapter implements OptionFileParser {
  parse(input: ParseOptionFileInput): ParsedOptFileResult {
    return parsePes6OptionFile(input.fileName, input.buffer);
  }
}
