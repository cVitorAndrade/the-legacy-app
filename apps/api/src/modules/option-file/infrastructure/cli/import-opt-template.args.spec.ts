import { parseImportOptCliArgs } from './import-opt-template.args';

describe('parseImportOptCliArgs', () => {
  it('faz parse de --file, --name e --default nos formatos separado e com =', () => {
    expect(
      parseImportOptCliArgs([
        '--file',
        '../../opt/KONAMI-WIN32PES6OPT',
        '--name',
        'PES 6 Original (Vanilla)',
        '--default',
      ]),
    ).toEqual({
      filePath: '../../opt/KONAMI-WIN32PES6OPT',
      name: 'PES 6 Original (Vanilla)',
      setAsDefault: true,
    });

    expect(
      parseImportOptCliArgs(['--file=/tmp/patch.opt', '--name=MLB Patch']),
    ).toEqual({
      filePath: '/tmp/patch.opt',
      name: 'MLB Patch',
      setAsDefault: false,
    });
  });

  it('lança erro claro quando --file está ausente ou vazio', () => {
    expect(() => parseImportOptCliArgs([])).toThrow('--file');
    expect(() => parseImportOptCliArgs(['--file', '   '])).toThrow('--file');
  });
});
