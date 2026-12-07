import { OptParseError } from 'src/modules/option-file/domain/errors/opt-parse.error';
import { extractOptContainer } from './pes6-opt-container.codec';
import { OPT_MAX_UPLOAD_BYTES } from './pes6-opt.constants';
import {
  buildSyntheticPcOptBuffer,
  buildSyntheticPs2PsuBuffer,
  buildSyntheticPs2XpsBuffer,
} from './pes6-opt-synthetic.builder';

describe('extractOptContainer (PC raw & PS2 containers)', () => {
  it('extrai payload PC raw sem mutar o buffer de entrada', () => {
    const pcBuffer = buildSyntheticPcOptBuffer({});
    const copy = Uint8Array.from(pcBuffer);

    const extracted = extractOptContainer('KONAMI-WIN32PES6OPT', pcBuffer);
    expect(extracted.platform).toBe('pc_raw');
    expect(extracted.payload.length).toBe(1_191_936);
    expect(extracted.containerMeta).toBeNull();
    expect(pcBuffer).toEqual(copy);
  });

  it('suporta PS2 .psu com gameId WE 2007 US (BASLUS-21464W2K7OPT)', () => {
    const psu = buildSyntheticPs2PsuBuffer({ gameId: 'BASLUS-21464W2K7OPT' });
    const extracted = extractOptContainer('we2007.psu', psu);
    expect(extracted.platform).toBe('ps2_psu');
    expect(extracted.containerMeta?.gameId).toBe('BASLUS-21464W2K7OPT');
  });

  it('rejeita arquivo PS2 .psu truncado (header insuficiente)', () => {
    const tinyPsu = new Uint8Array(64);
    expect(() => extractOptContainer('broken.psu', tinyPsu)).toThrow(
      OptParseError,
    );
  });

  it('rejeita arquivo PS2 .xps com assinatura SharkPort inválida', () => {
    const fakeXps = new Uint8Array(512);
    expect(() => extractOptContainer('invalid.xps', fakeXps)).toThrow(
      OptParseError,
    );
  });

  it('rejeita arquivo PS2 .xps com gameId não reconhecido', () => {
    const xps = buildSyntheticPs2XpsBuffer({ gameId: 'INVALID-GAME-ID' });
    expect(() => extractOptContainer('bad-game.xps', xps)).toThrow(
      OptParseError,
    );
  });

  it('rejeita arquivo PS2 Action Replay MAX (.max) com código explícito OPT_PS2_MAX_NOT_YET_SUPPORTED', () => {
    const maxBytes = Buffer.from('Ps2PowerSave00000000', 'ascii');
    try {
      extractOptContainer('pes6.max', maxBytes);
      fail('Esperava OptParseError');
    } catch (error) {
      expect(error).toBeInstanceOf(OptParseError);
      expect((error as OptParseError).code).toBe(
        'OPT_PS2_MAX_NOT_YET_SUPPORTED',
      );
    }
  });

  it('rejeita arquivo acima do limite de 5 MB com OPT_FILE_TOO_LARGE', () => {
    const oversized = new Uint8Array(OPT_MAX_UPLOAD_BYTES + 1);
    try {
      extractOptContainer('huge.opt', oversized);
      fail('Esperava OptParseError');
    } catch (error) {
      expect(error).toBeInstanceOf(OptParseError);
      expect((error as OptParseError).code).toBe('OPT_FILE_TOO_LARGE');
    }
  });
});
