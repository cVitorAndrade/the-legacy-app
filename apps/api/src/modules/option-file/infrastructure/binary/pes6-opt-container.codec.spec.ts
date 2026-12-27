import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { extractOptContainer } from './pes6-opt-container.codec';
import {
  OPT_MAX_CONTAINER_HEADER_BYTES,
  OPT_MAX_UPLOAD_BYTES,
  OPT_PAYLOAD_LENGTH,
  OPT_SHARKPORT_MAGIC,
} from './pes6-opt.constants';
import {
  buildSyntheticPcOptBuffer,
  buildSyntheticPs2PsuBuffer,
  buildSyntheticPs2XpsBuffer,
} from './pes6-opt-synthetic.builder';

describe('extractOptContainer (PC raw & PS2 containers)', () => {
  it('OPT-ISO-01: extrai payload PC raw sem mutar o buffer de entrada', () => {
    const pcBuffer = buildSyntheticPcOptBuffer({});
    const copy = Uint8Array.from(pcBuffer);

    const extracted = extractOptContainer('KONAMI-WIN32PES6OPT', pcBuffer);
    expect(extracted.platform).toBe('pc_raw');
    expect(extracted.payload.length).toBe(OPT_PAYLOAD_LENGTH);
    expect(extracted.containerMeta).toBeNull();
    expect(pcBuffer).toEqual(copy);
  });

  it('OPT-VAL-01: suporta PS2 .psu com gameId WE 2007 US (BASLUS-21464W2K7OPT) e detecta .psu sem extensão pelo gameID', () => {
    const psu = buildSyntheticPs2PsuBuffer({ gameId: 'BASLUS-21464W2K7OPT' });
    const extracted = extractOptContainer('we2007.psu', psu);
    expect(extracted.platform).toBe('ps2_psu');
    expect(extracted.containerMeta?.gameId).toBe('BASLUS-21464W2K7OPT');

    // A03-04: detecção por conteúdo mesmo se renomeado sem extensão .psu
    const extractedRenamed = extractOptContainer('SAVE_RENOMEADO', psu);
    expect(extractedRenamed.platform).toBe('ps2_psu');
    expect(extractedRenamed.containerMeta?.gameId).toBe('BASLUS-21464W2K7OPT');
  });

  it('OPT-VAL-01: rejeita arquivo PS2 .psu truncado (header insuficiente) ou headerData acima de 256 KB', () => {
    const tinyPsu = new Uint8Array(64);
    expect(() => extractOptContainer('broken.psu', tinyPsu)).toThrow(
      OptParseError,
    );

    const validPsu = buildSyntheticPs2PsuBuffer({});
    const giantHeader = new Uint8Array(OPT_MAX_CONTAINER_HEADER_BYTES + 16);
    giantHeader.set(Buffer.from('BESLES-54203PES6OPT', 'ascii'), 64);
    const oversizedHeaderPsu = new Uint8Array(
      giantHeader.length + OPT_PAYLOAD_LENGTH,
    );
    oversizedHeaderPsu.set(giantHeader, 0);
    oversizedHeaderPsu.set(
      validPsu.subarray(validPsu.length - OPT_PAYLOAD_LENGTH),
      giantHeader.length,
    );

    expect(() =>
      extractOptContainer('huge-header.psu', oversizedHeaderPsu),
    ).toThrow(OptParseError);
  });

  it('OPT-VAL-01: rejeita arquivo PS2 .xps com assinatura inválida, string truncada, rodapé != 0x00 ou headerData > 256 KB', () => {
    const fakeXps = new Uint8Array(512);
    expect(() => extractOptContainer('invalid.xps', fakeXps)).toThrow(
      OptParseError,
    );

    // String length-prefixed truncada no cabeçalho .xps
    const truncatedXps = new Uint8Array(OPT_SHARKPORT_MAGIC.length + 4 + 4 + 2);
    truncatedXps.set(OPT_SHARKPORT_MAGIC, 0);
    new DataView(truncatedXps.buffer).setUint32(
      OPT_SHARKPORT_MAGIC.length + 4,
      999,
      true,
    );
    expect(() => extractOptContainer('trunc.xps', truncatedXps)).toThrow(
      OptParseError,
    );

    // Rodapé de 4 bytes finais corrompido (diferente de 0x00)
    const badTrailingXps = Uint8Array.from(buildSyntheticPs2XpsBuffer({}));
    badTrailingXps[badTrailingXps.length - 1] = 0xff;
    expect(() => extractOptContainer('bad-tail.xps', badTrailingXps)).toThrow(
      OptParseError,
    );

    // headerData > 256 KB no .xps
    const validXps = buildSyntheticPs2XpsBuffer({});
    const prefixAndStringsLen = OPT_SHARKPORT_MAGIC.length + 4 + 4 * 3;
    const hugeHeaderXps = new Uint8Array(
      prefixAndStringsLen +
        OPT_MAX_CONTAINER_HEADER_BYTES +
        32 +
        OPT_PAYLOAD_LENGTH +
        4,
    );
    hugeHeaderXps.set(OPT_SHARKPORT_MAGIC, 0);
    hugeHeaderXps.set(
      Buffer.from('BESLES-54203PES6OPT', 'ascii'),
      prefixAndStringsLen + 6,
    );
    hugeHeaderXps.set(
      validXps.subarray(validXps.length - OPT_PAYLOAD_LENGTH - 4),
      hugeHeaderXps.length - OPT_PAYLOAD_LENGTH - 4,
    );
    expect(() => extractOptContainer('huge-header.xps', hugeHeaderXps)).toThrow(
      OptParseError,
    );
  });

  it('OPT-VAL-01: rejeita arquivo PS2 .xps com gameId não reconhecido', () => {
    const xps = buildSyntheticPs2XpsBuffer({ gameId: 'INVALID-GAME-ID' });
    expect(() => extractOptContainer('bad-game.xps', xps)).toThrow(
      OptParseError,
    );
  });

  it('OPT-VAL-01: rejeita arquivo PS2 Action Replay MAX (.max) com código explícito OPT_PS2_MAX_NOT_YET_SUPPORTED', () => {
    const maxBytes = Buffer.from('Ps2PowerSave00000000', 'ascii');
    try {
      extractOptContainer('pes6.max', maxBytes);
      fail('Esperava OptParseError');
    } catch (error) {
      expect(error).toBeInstanceOf(OptParseError);
      expect((error as OptParseError).code).toBe(
        'OPT_PS2_MAX_NOT_YET_SUPPORTED',
      );
      expect((error as OptParseError).kind).toBe('DOMAIN_RULE');
    }
  });

  it('OPT-VAL-01: mapeia ErrorKind corretos para arquivo vazio (BAD_INPUT) e acima de 5 MB (PAYLOAD_TOO_LARGE)', () => {
    try {
      extractOptContainer('empty.opt', new Uint8Array(0));
      fail('Esperava OptParseError');
    } catch (error) {
      expect(error).toBeInstanceOf(OptParseError);
      expect((error as OptParseError).code).toBe('OPT_EMPTY_FILE');
      expect((error as OptParseError).kind).toBe('BAD_INPUT');
    }

    const oversized = new Uint8Array(OPT_MAX_UPLOAD_BYTES + 1);
    try {
      extractOptContainer('huge.opt', oversized);
      fail('Esperava OptParseError');
    } catch (error) {
      expect(error).toBeInstanceOf(OptParseError);
      expect((error as OptParseError).code).toBe('OPT_FILE_TOO_LARGE');
      expect((error as OptParseError).kind).toBe('PAYLOAD_TOO_LARGE');
    }
  });
});
