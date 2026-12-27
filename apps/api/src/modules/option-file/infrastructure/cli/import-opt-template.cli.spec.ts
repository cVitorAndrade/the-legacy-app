import type { Stats } from 'fs';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { OptionFileSnapshot } from 'src/modules/option-file/domain/entities/option-file-snapshot.entity';
import { runImportOptTemplateCli } from './import-opt-template.runner';

describe('runImportOptTemplateCli', () => {
  it('A03-13 [regressão CI sem .env]: carrega e executa sem depender de .env nem variáveis de ambiente quando createUseCase é injetado', () => {
    expect(process.env.THE_LEGACY_DISABLE_ENV_FILE).toBe('1');
    expect(process.env.DATABASE_URL).toBeUndefined();
    expect(process.env.ACCESS_TOKEN_SECRET).toBeUndefined();
  });

  it('A03-13: valida stat() antes de chamar readFile e bloqueia diretório, arquivo vazio ou > 5 MB', async () => {
    const readFileMock = jest.fn();
    const createUseCaseMock = jest.fn();

    await expect(
      runImportOptTemplateCli(['--file', 'dir-path'], {
        statFile: jest.fn().mockResolvedValue({
          isFile: () => false,
          size: 100,
        } as unknown as Stats),
        readFileContent: readFileMock,
        createUseCase: createUseCaseMock,
      }),
    ).rejects.toThrow('arquivo regular');
    expect(readFileMock).not.toHaveBeenCalled();
    expect(createUseCaseMock).not.toHaveBeenCalled();

    await expect(
      runImportOptTemplateCli(['--file', 'empty.opt'], {
        statFile: jest.fn().mockResolvedValue({
          isFile: () => true,
          size: 0,
        } as unknown as Stats),
        readFileContent: readFileMock,
        createUseCase: createUseCaseMock,
      }),
    ).rejects.toThrow('vazio');
    expect(readFileMock).not.toHaveBeenCalled();
    expect(createUseCaseMock).not.toHaveBeenCalled();

    await expect(
      runImportOptTemplateCli(['--file', 'giant.opt'], {
        statFile: jest.fn().mockResolvedValue({
          isFile: () => true,
          size: OPT_MAX_UPLOAD_BYTES + 1,
        } as unknown as Stats),
        readFileContent: readFileMock,
        createUseCase: createUseCaseMock,
      }),
    ).rejects.toThrow('tamanho máximo');
    expect(readFileMock).not.toHaveBeenCalled();
    expect(createUseCaseMock).not.toHaveBeenCalled();
  });

  it('A03-13: executa importação com sucesso, imprime JSON de resumo e fecha contexto NestJS', async () => {
    const buffer = Buffer.from([1, 2, 3, 4]);
    const executeMock = jest.fn().mockResolvedValue({
      cacheHit: false,
      snapshot: new OptionFileSnapshot(
        {
          sha256: 'a'.repeat(64),
          name: 'PES 6 Vanilla',
          fileName: 'KONAMI-WIN32PES6OPT',
          platform: 'pc_raw',
          projectionVersion: 2,
          isDefaultTemplate: true,
          isOfficialTemplate: true,
          clubs: [],
          players: [],
          squads: [],
        },
        'snap-cli-1',
      ),
    });
    const closeMock = jest.fn().mockResolvedValue(undefined);
    const chunks: string[] = [];

    await runImportOptTemplateCli(
      [
        '--file',
        './KONAMI-WIN32PES6OPT',
        '--name',
        'PES 6 Vanilla',
        '--default',
      ],
      {
        cwd: '/tmp',
        statFile: jest.fn().mockResolvedValue({
          isFile: () => true,
          size: buffer.length,
        } as unknown as Stats),
        readFileContent: jest.fn().mockResolvedValue(buffer),
        createUseCase: () =>
          Promise.resolve({
            useCase: { execute: executeMock },
            close: closeMock,
          }),
        stdoutWrite: (chunk) => chunks.push(chunk),
      },
    );

    expect(executeMock).toHaveBeenCalledWith({
      fileName: 'KONAMI-WIN32PES6OPT',
      name: 'PES 6 Vanilla',
      buffer,
      setAsDefaultTemplate: true,
      isOfficialTemplate: true,
    });
    expect(closeMock).toHaveBeenCalledTimes(1);
    const parsedOutput = JSON.parse(chunks.join('')) as Record<string, unknown>;
    expect(parsedOutput.status).toBe('ok');
    expect(parsedOutput.snapshotId).toBe('snap-cli-1');
    expect(parsedOutput.projectionVersion).toBe(2);
  });
});
