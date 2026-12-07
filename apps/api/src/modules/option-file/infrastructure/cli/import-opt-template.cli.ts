import { readFile } from 'fs/promises';
import { basename, resolve } from 'path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from 'src/app.module';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { parseImportOptCliArgs } from './import-opt-template.args';

async function run(): Promise<void> {
  const args = parseImportOptCliArgs(process.argv.slice(2));
  const absolutePath = resolve(process.cwd(), args.filePath);
  const buffer = await readFile(absolutePath);
  const fileName = basename(absolutePath);

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const useCase = app.get(ParseAndStoreOptionFileUseCase);
    const { snapshot, cacheHit } = await useCase.execute({
      fileName,
      name: args.name ?? 'PES 6 Original (Vanilla)',
      buffer,
      setAsDefaultTemplate: args.setAsDefault,
      isOfficialTemplate: true,
    });

    process.stdout.write(
      `${JSON.stringify(
        {
          status: 'ok',
          cacheHit,
          snapshotId: snapshot.id,
          name: snapshot.name,
          fileName: snapshot.fileName,
          platform: snapshot.platform,
          sha256: snapshot.sha256,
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
    await app.close();
  }
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Erro ao importar Option File: ${message}\n`);
  process.exit(1);
});
