import { OptionFileSnapshot } from './option-file-snapshot.entity';
import { OptParseError } from '../errors/opt-parse.error';

const VALID_SHA256 = 'a'.repeat(64);

describe('OptionFileSnapshot Entity', () => {
  it('cria snapshot válido normalizando sha256 para minúsculas e preenchendo contagens padrão', () => {
    const now = new Date('2026-12-07T00:00:00.000Z');
    const snapshot = new OptionFileSnapshot(
      {
        sha256: `  ${'A'.repeat(64)}  `,
        name: '  PES 6 Vanilla  ',
        fileName: ' KONAMI-WIN32PES6OPT ',
        platform: 'pc_raw',
        clubs: [],
        players: [],
        squads: [],
        createdAt: now,
      },
      'snap-1',
    );

    expect(snapshot.id).toBe('snap-1');
    expect(snapshot.sha256).toBe(VALID_SHA256);
    expect(snapshot.name).toBe('PES 6 Vanilla');
    expect(snapshot.fileName).toBe('KONAMI-WIN32PES6OPT');
    expect(snapshot.isDefaultTemplate).toBe(false);
    expect(snapshot.isOfficialTemplate).toBe(false);
    expect(snapshot.clubsCount).toBe(0);
    expect(snapshot.playersCount).toBe(0);
  });

  it('rejeita sha256 malformado, nome vazio, fileName vazio e plataforma inválida', () => {
    const base = {
      sha256: VALID_SHA256,
      name: 'Valid',
      fileName: 'KONAMI-WIN32PES6OPT',
      platform: 'pc_raw' as const,
      clubs: [],
      players: [],
      squads: [],
    };

    expect(() => new OptionFileSnapshot({ ...base, sha256: 'abc' })).toThrow(
      OptParseError,
    );
    expect(() => new OptionFileSnapshot({ ...base, name: '   ' })).toThrow(
      OptParseError,
    );
    expect(() => new OptionFileSnapshot({ ...base, fileName: '' })).toThrow(
      OptParseError,
    );
    expect(
      () =>
        new OptionFileSnapshot({
          ...base,
          platform: 'invalid' as unknown as 'pc_raw',
        }),
    ).toThrow(OptParseError);
  });
});
