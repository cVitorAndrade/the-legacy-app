import { NestFactory } from '@nestjs/core';
import { AppModule } from 'src/app.module';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { runImportOptTemplateCli } from './import-opt-template.runner';

async function main(): Promise<void> {
  await runImportOptTemplateCli(process.argv.slice(2), {
    createUseCase: async () => {
      const app = await NestFactory.createApplicationContext(AppModule, {
        logger: ['error', 'warn'],
      });
      return {
        useCase: app.get(ParseAndStoreOptionFileUseCase),
        close: () => app.close(),
      };
    },
  });
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Erro ao importar Option File: ${message}\n`);
    process.exit(1);
  });
}
