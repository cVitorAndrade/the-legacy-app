import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import {
  OptContainerMeta,
  OptPlatform,
} from 'src/modules/option-file/domain/types/opt-snapshot.types';
import {
  OF_KEY_PC,
  OPT_MAX_CONTAINER_HEADER_BYTES,
  OPT_MAX_MAGIC,
  OPT_MAX_UPLOAD_BYTES,
  OPT_PAYLOAD_LENGTH,
  OPT_PC_HEADER_MAGIC,
  OPT_PSU_GAME_ID_LENGTH,
  OPT_PSU_GAME_ID_OFFSET,
  OPT_SHARKPORT_MAGIC,
  OPT_XPS_GAME_ID_LENGTH,
  OPT_XPS_GAME_ID_OFFSET,
  OPT_XPS_TRAILING_BYTES,
} from './pes6-opt.constants';

export interface ExtractedOptContainer {
  platform: OptPlatform;
  /** Cópia isolada de exatamente 1.191.936 bytes (sem XOR PC, ainda com Camada 2). */
  payload: Uint8Array;
  containerMeta: OptContainerMeta | null;
}

function readAsciiSlice(
  bytes: Uint8Array,
  start: number,
  length: number,
): string {
  const end = Math.min(bytes.length, start + length);
  let output = '';
  for (let i = start; i < end; i++) {
    const code = bytes[i];
    if (code === 0) break;
    output += String.fromCharCode(code);
  }
  return output;
}

function matchesBytes(
  buffer: Uint8Array,
  expected: readonly number[],
  offset = 0,
): boolean {
  if (buffer.length < offset + expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (buffer[offset + i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

export function isPs2Pes6GameId(gameId: string): boolean {
  const normalized = gameId.trim();
  return (
    (normalized.startsWith('BESLES-') && normalized.endsWith('PES6OPT')) ||
    normalized === 'BASLUS-21464W2K7OPT'
  );
}

function looksLikePs2PsuByContent(buffer: Uint8Array): boolean {
  const headerLength = buffer.length - OPT_PAYLOAD_LENGTH;
  if (headerLength < OPT_PSU_GAME_ID_OFFSET + OPT_PSU_GAME_ID_LENGTH) {
    return false;
  }
  const gameId = readAsciiSlice(
    buffer,
    OPT_PSU_GAME_ID_OFFSET,
    OPT_PSU_GAME_ID_LENGTH,
  );
  return isPs2Pes6GameId(gameId);
}

// Regra: OPT-VAL-01 (A03-04) — valida tamanho exato, magic bytes e preserva buffer de entrada imutável
function extractPcRaw(buffer: Uint8Array): ExtractedOptContainer {
  if (buffer.length !== OPT_PAYLOAD_LENGTH) {
    throw new OptParseError(
      `Tamanho inválido para Option File PC: esperado ${OPT_PAYLOAD_LENGTH} bytes, recebido ${buffer.length} bytes.`,
      {
        code: 'OPT_INVALID_SIZE',
        offset: 0,
        field: 'fileSize',
        details: { expected: OPT_PAYLOAD_LENGTH, actual: buffer.length },
      },
    );
  }

  if (!matchesBytes(buffer, OPT_PC_HEADER_MAGIC, 0)) {
    throw new OptParseError(
      'Assinatura binária (magic bytes) inválida para Option File PES 6 PC.',
      {
        code: 'OPT_INVALID_MAGIC',
        offset: 0,
        field: 'headerMagic',
      },
    );
  }

  const payload = new Uint8Array(OPT_PAYLOAD_LENGTH);
  for (let i = 0; i < OPT_PAYLOAD_LENGTH; i++) {
    payload[i] = buffer[i] ^ OF_KEY_PC[i & 0xff];
  }

  return {
    platform: 'pc_raw',
    payload,
    containerMeta: null,
  };
}

function extractPs2Psu(buffer: Uint8Array): ExtractedOptContainer {
  const headerLength = buffer.length - OPT_PAYLOAD_LENGTH;
  if (headerLength < OPT_PSU_GAME_ID_OFFSET + OPT_PSU_GAME_ID_LENGTH) {
    throw new OptParseError(
      'Arquivo PS2 .psu truncado ou menor que a payload oficial de 1.191.936 bytes.',
      {
        code: 'OPT_INVALID_SIZE',
        offset: 0,
        field: 'fileSize',
      },
    );
  }

  // Regra: OPT-VAL-01 (A03-04) — teto seguro para headerData evita abuso de JSONB em containerMeta
  if (headerLength > OPT_MAX_CONTAINER_HEADER_BYTES) {
    throw new OptParseError(
      `Cabeçalho do container PS2 .psu excede o limite máximo de ${OPT_MAX_CONTAINER_HEADER_BYTES} bytes.`,
      {
        code: 'OPT_INVALID_SIZE',
        offset: 0,
        field: 'headerData',
        details: {
          maxBytes: OPT_MAX_CONTAINER_HEADER_BYTES,
          actual: headerLength,
        },
      },
    );
  }

  const headerData = buffer.subarray(0, headerLength);
  const gameId = readAsciiSlice(
    headerData,
    OPT_PSU_GAME_ID_OFFSET,
    OPT_PSU_GAME_ID_LENGTH,
  );
  if (!isPs2Pes6GameId(gameId)) {
    throw new OptParseError(
      `Game ID PS2 incompatível com PES 6 no container .psu: "${gameId}".`,
      {
        code: 'OPT_INVALID_PS2_GAME_ID',
        offset: OPT_PSU_GAME_ID_OFFSET,
        field: 'gameId',
        details: { gameId },
      },
    );
  }

  const payload = Uint8Array.from(
    buffer.subarray(headerLength, headerLength + OPT_PAYLOAD_LENGTH),
  );

  return {
    platform: 'ps2_psu',
    payload,
    containerMeta: {
      gameId,
      headerDataBase64: Buffer.from(headerData).toString('base64'),
    },
  };
}

function extractPs2Xps(buffer: Uint8Array): ExtractedOptContainer {
  if (!matchesBytes(buffer, OPT_SHARKPORT_MAGIC, 0)) {
    throw new OptParseError(
      'Assinatura SharkPortSave inválida para arquivo PS2 .xps.',
      {
        code: 'OPT_INVALID_MAGIC',
        offset: 0,
        field: 'sharkPortMagic',
      },
    );
  }

  const view = new DataView(
    buffer.buffer,
    buffer.byteOffset,
    buffer.byteLength,
  );

  // 17 bytes magic + 4 bytes reservados = offset 21
  let cursor = OPT_SHARKPORT_MAGIC.length + 4;
  const readLengthPrefixedString = (field: string): string => {
    if (cursor + 4 > buffer.length) {
      throw new OptParseError(`Cabeçalho .xps truncado ao ler ${field}.`, {
        code: 'OPT_INVALID_SIZE',
        offset: cursor,
        field,
      });
    }
    const len = view.getUint32(cursor, true);
    cursor += 4;
    if (len > OPT_MAX_CONTAINER_HEADER_BYTES || cursor + len > buffer.length) {
      throw new OptParseError(
        `String ${field} ultrapassa o fim ou o limite do arquivo .xps.`,
        {
          code: 'OPT_INVALID_SIZE',
          offset: cursor,
          field,
        },
      );
    }
    const value = Buffer.from(buffer.subarray(cursor, cursor + len)).toString(
      'latin1',
    );
    cursor += len;
    return value;
  };

  const gameName = readLengthPrefixedString('gameName');
  const saveName = readLengthPrefixedString('saveName');
  const notes = readLengthPrefixedString('notes');

  const payloadStart =
    buffer.length - OPT_PAYLOAD_LENGTH - OPT_XPS_TRAILING_BYTES;
  if (payloadStart < cursor + OPT_XPS_GAME_ID_OFFSET + OPT_XPS_GAME_ID_LENGTH) {
    throw new OptParseError(
      'Arquivo PS2 .xps não possui tamanho suficiente para headerData e payload.',
      {
        code: 'OPT_INVALID_SIZE',
        offset: cursor,
        field: 'headerData',
      },
    );
  }

  const headerLength = payloadStart - cursor;
  // Regra: OPT-VAL-01 (A03-04) — teto seguro para headerData em .xps
  if (headerLength > OPT_MAX_CONTAINER_HEADER_BYTES) {
    throw new OptParseError(
      `Cabeçalho do container PS2 .xps excede o limite máximo de ${OPT_MAX_CONTAINER_HEADER_BYTES} bytes.`,
      {
        code: 'OPT_INVALID_SIZE',
        offset: cursor,
        field: 'headerData',
        details: {
          maxBytes: OPT_MAX_CONTAINER_HEADER_BYTES,
          actual: headerLength,
        },
      },
    );
  }

  // Regra: OPT-VAL-01 (A03-04) — validar os 4 bytes finais (0x00) do container .xps
  const trailingStart = payloadStart + OPT_PAYLOAD_LENGTH;
  for (let i = 0; i < OPT_XPS_TRAILING_BYTES; i++) {
    if (buffer[trailingStart + i] !== 0x00) {
      throw new OptParseError(
        'Rodapé final de 4 bytes inválido no arquivo PS2 .xps (esperado 0x00000000).',
        {
          code: 'OPT_INVALID_MAGIC',
          offset: trailingStart + i,
          field: 'xpsTrailingBytes',
        },
      );
    }
  }

  const headerData = buffer.subarray(cursor, payloadStart);
  const gameId = readAsciiSlice(
    headerData,
    OPT_XPS_GAME_ID_OFFSET,
    OPT_XPS_GAME_ID_LENGTH,
  );
  if (!isPs2Pes6GameId(gameId)) {
    throw new OptParseError(
      `Game ID PS2 incompatível com PES 6 no container .xps: "${gameId}".`,
      {
        code: 'OPT_INVALID_PS2_GAME_ID',
        offset: cursor + OPT_XPS_GAME_ID_OFFSET,
        field: 'gameId',
        details: { gameId },
      },
    );
  }

  const payload = Uint8Array.from(
    buffer.subarray(payloadStart, payloadStart + OPT_PAYLOAD_LENGTH),
  );

  return {
    platform: 'ps2_xps',
    payload,
    containerMeta: {
      gameId,
      gameName,
      saveName,
      notes,
      headerDataBase64: Buffer.from(headerData).toString('base64'),
    },
  };
}

/**
 * Extrai a payload canônica de 1.191.936 bytes (PC raw, PS2 .psu ou PS2 .xps)
 * sem mutar o buffer original de entrada.
 * Regra: OPT-ISO-01, OPT-VAL-01 (A03-04).
 */
export function extractOptContainer(
  fileName: string,
  buffer: Uint8Array,
): ExtractedOptContainer {
  if (buffer.length === 0) {
    throw new OptParseError('O arquivo Option File enviado está vazio.', {
      code: 'OPT_EMPTY_FILE',
      offset: 0,
      field: 'file',
    });
  }

  if (buffer.length > OPT_MAX_UPLOAD_BYTES) {
    throw new OptParseError(
      'O arquivo excede o tamanho máximo permitido de 5 MB.',
      {
        code: 'OPT_FILE_TOO_LARGE',
        offset: 0,
        field: 'fileSize',
        details: { maxBytes: OPT_MAX_UPLOAD_BYTES, actual: buffer.length },
      },
    );
  }

  const lowerName = fileName.trim().toLowerCase();
  const maxMagicPrefix = readAsciiSlice(buffer, 0, OPT_MAX_MAGIC.length);
  if (lowerName.endsWith('.max') || maxMagicPrefix === OPT_MAX_MAGIC) {
    throw new OptParseError(
      'O container PS2 .max (Action Replay MAX / LZARI) será suportado na Fase 7. Utilize PC (KONAMI-WIN32PES6OPT / .opt) ou PS2 (.psu / .xps).',
      {
        code: 'OPT_PS2_MAX_NOT_YET_SUPPORTED',
        offset: 0,
        field: 'platform',
      },
    );
  }

  if (lowerName.endsWith('.xps') || matchesBytes(buffer, OPT_SHARKPORT_MAGIC)) {
    return extractPs2Xps(buffer);
  }

  // Regra: OPT-VAL-01 (A03-04) — detecta .psu por extensão ou por conteúdo (gameID em headerData[64..82])
  if (lowerName.endsWith('.psu') || looksLikePs2PsuByContent(buffer)) {
    return extractPs2Psu(buffer);
  }

  return extractPcRaw(buffer);
}
