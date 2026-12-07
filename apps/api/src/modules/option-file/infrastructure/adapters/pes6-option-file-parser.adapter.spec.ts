import { Pes6OptionFileParserAdapter } from './pes6-option-file-parser.adapter';
import { buildSyntheticPcOptBuffer } from '../binary/pes6-opt-synthetic.builder';

describe('Pes6OptionFileParserAdapter', () => {
  const adapter = new Pes6OptionFileParserAdapter();

  it('delega ao parser binário puro e retorna clubes e jogadores brutos sem calcular OVR', () => {
    const buffer = buildSyntheticPcOptBuffer({
      clubs: [
        {
          optClubIndex: 0,
          name: 'Arsenal',
          abbreviation: 'ASN',
          primaryRgb: [220, 0, 0],
          secondaryRgb: [255, 255, 255],
          stadiumIndex: 0,
          emblemId: 0,
        },
      ],
    });

    const result = adapter.parse({
      fileName: 'KONAMI-WIN32PES6OPT',
      buffer,
    });

    expect(result.platform).toBe('pc_raw');
    expect(result.clubs).toHaveLength(140);
    expect(result.clubs[0]?.name).toBe('Arsenal');
    expect(result.sha256).toHaveLength(64);
  });
});
