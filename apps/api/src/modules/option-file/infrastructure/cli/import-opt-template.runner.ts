import { readFile, stat } from 'fs/promises';
import { basename, resolve } from 'path';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import {
  DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
  OPT_MAX_UPLOAD_BYTES,
} from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { parseImportOptCliArgs } from './import-opt-template.args';

export interface ImportOptTemplateUseCaseContext {
  useCase: Pick<ParseAndStoreOptionFileUseCase, 'execute'>;
  close: () => Promise<void>;
}

export interface RunImportOptTemplateCliDeps {
  cwd?: string;
  statFile?: typeof stat;
  readFileContent?: typeof readFile;
  createUseCase: () => Promise<ImportOptTemplateUseCaseContext>;
  stdoutWrite?: (chunk: string) => void;
}

// Regra: A03-13 — valida stat() (isFile e tamanho <= OPT_MAX_UPLOAD_BYTES) antes de ler o arquivo para a RAM.
// Mantém-se desacoplado de AppModule para permitir testes unitários sem .env (paridade CI).
export async function runImportOptTemplateCli(
  argv: readonly string[],
  deps: RunImportOptTemplateCliDeps,
): Promise<void> {
  const args = parseImportOptCliArgs(argv);
  const cwd = deps.cwd ?? process.cwd();
  const statFn = deps.statFile ?? stat;
  const readFileFn = deps.readFileContent ?? readFile;
  const stdoutWrite =
    deps.stdoutWrite ?? ((chunk: string) => process.stdout.write(chunk));

  const absolutePath = resolve(cwd, args.filePath);
  const fileStat = await statFn(absolutePath);

  if (!fileStat.isFile()) {
    throw new Error(
      `O caminho informado não é um arquivo regular: "${absolutePath}".`,
    );
  }

  if (fileStat.size === 0) {
    throw new Error('O arquivo Option File informado está vazio (0 bytes).');
  }

  if (fileStat.size > OPT_MAX_UPLOAD_BYTES) {
    throw new Error(
      `O arquivo excede o tamanho máximo permitido de ${OPT_MAX_UPLOAD_BYTES} bytes (recebido ${fileStat.size} bytes).`,
    );
  }

  const buffer = await readFileFn(absolutePath);
  const fileName = basename(absolutePath);

  const { useCase, close } = await deps.createUseCase();

  try {
    const { snapshot, cacheHit } = await useCase.execute({
      fileName,
      name: args.name ?? DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
      buffer,
      setAsDefaultTemplate: args.setAsDefault,
      isOfficialTemplate: true,
    });

    stdoutWrite(
      `${JSON.stringify(
        {
          status: 'ok',
          cacheHit,
          snapshotId: snapshot.id,
          name: snapshot.name,
          fileName: snapshot.fileName,
          platform: snapshot.platform,
          sha256: snapshot.sha256,
          projectionVersion: snapshot.projectionVersion,
          isDefaultTemplate: snapshot.isDefaultTemplate,
          clubsCount: snapshot.clubsCount,
          playersCount: snapshot.playersCount,
          warningsCount: snapshot.warnings.length,
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    await close();
  }
}
