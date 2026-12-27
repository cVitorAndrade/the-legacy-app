import { readFile, stat } from 'fs/promises';
import { basename, resolve } from 'path';
import type { Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { OPT_MAX_UPLOAD_BYTES } from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { parseImportOptCliArgs } from './import-opt-template.args';

export interface RunImportOptTemplateCliDeps {
  cwd?: string;
  statFile?: typeof stat;
  readFileContent?: typeof readFile;
  createUseCase?: () => Promise<{
    useCase: Pick<ParseAndStoreOptionFileUseCase, 'execute'>;
    close: () => Promise<void>;
  }>;
  stdoutWrite?: (chunk: string) => void;
}

// Regra: A03-13 — valida stat() (isFile e tamanho <= OPT_MAX_UPLOAD_BYTES) antes de ler o arquivo para a RAM
export async function runImportOptTemplateCli(
  argv: readonly string[],
  deps: RunImportOptTemplateCliDeps = {},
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

  const factory =
    deps.createUseCase ??
    (async () => {
      // Carregamento sob demanda evita disparar EnvModule.forRoot() no import da CLI (paridade CI sem .env)
      const { AppModule } = (await import('../../../../app.module')) as {
        AppModule: Type<unknown>;
      };
      const app = await NestFactory.createApplicationContext(AppModule, {
        logger: ['error', 'warn'],
      });
      return {
        useCase: app.get(ParseAndStoreOptionFileUseCase),
        close: () => app.close(),
      };
    });

  const { useCase, close } = await factory();

  try {
    const { snapshot, cacheHit } = await useCase.execute({
      fileName,
      name: args.name ?? 'PES 6 Original (Vanilla)',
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

if (require.main === module) {
  runImportOptTemplateCli(process.argv.slice(2)).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Erro ao importar Option File: ${message}\n`);
    process.exit(1);
  });
}
