import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { readFile, stat } from 'fs/promises';
import { basename, resolve } from 'path';
import { GetDefaultOptionFileCatalogUseCase } from 'src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { ParseAndStoreOptionFileUseCase } from 'src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import {
  DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME,
  OPT_MAX_UPLOAD_BYTES,
} from 'src/modules/option-file/domain/constants/opt-limits.constants';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';

export const DEFAULT_OPT_BOOTSTRAP_OPTIONS = Symbol(
  'DEFAULT_OPT_BOOTSTRAP_OPTIONS',
);

export interface DefaultOptFileStat {
  isFile(): boolean;
  size: number;
}

export interface DefaultOptionFileTemplateBootstrapOptions {
  defaultOptFilePath?: string;
  defaultTemplateName?: string;
  statFile?: (path: string) => Promise<DefaultOptFileStat>;
  readFileContent?: (path: string) => Promise<Uint8Array>;
}

/** Raiz do monorepo resolvida a partir de `src/` ou `dist/` (`.../modules/option-file/infrastructure/bootstrap`). */
const MONOREPO_ROOT = resolve(__dirname, '../../../../../../..');
const DEFAULT_DEV_OPT_PATH = resolve(MONOREPO_ROOT, 'opt/KONAMI-WIN32PES6OPT');

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

/**
 * Garante de forma idempotente que o banco local de desenvolvimento possua o
 * template OPT padrão (`opt/KONAMI-WIN32PES6OPT`) após resets/migrações limpas.
 * Invocado explicitamente apenas pelo servidor HTTP (`main.ts`), isolando CLIs
 * (`opt:import-template`, `seed:dev`) e testes (`NODE_ENV=test` / `production`).
 */
@Injectable()
export class DefaultOptionFileTemplateBootstrapService {
  private readonly logger = new Logger(
    DefaultOptionFileTemplateBootstrapService.name,
  );
  private readonly defaultOptFilePath: string;
  private readonly defaultTemplateName: string;
  private readonly statFile: (path: string) => Promise<DefaultOptFileStat>;
  private readonly readFileContent: (path: string) => Promise<Uint8Array>;

  constructor(
    private readonly envConfig: EnvConfig,
    private readonly getDefaultOptionFileCatalogUseCase: GetDefaultOptionFileCatalogUseCase,
    private readonly parseAndStoreOptionFileUseCase: ParseAndStoreOptionFileUseCase,
    @Optional()
    @Inject(DEFAULT_OPT_BOOTSTRAP_OPTIONS)
    options?: DefaultOptionFileTemplateBootstrapOptions,
  ) {
    this.defaultOptFilePath =
      options?.defaultOptFilePath ?? DEFAULT_DEV_OPT_PATH;
    this.defaultTemplateName =
      options?.defaultTemplateName ?? DEFAULT_OFFICIAL_OPT_TEMPLATE_NAME;
    this.statFile = options?.statFile ?? ((path) => stat(path));
    this.readFileContent =
      options?.readFileContent ?? ((path) => readFile(path));
  }

  async ensureDevDefaultTemplate(): Promise<void> {
    if (this.envConfig.getNodeEnv() !== 'development') {
      return;
    }

    try {
      const hasDefault =
        await this.getDefaultOptionFileCatalogUseCase.hasDefaultTemplate();
      if (hasDefault) {
        return;
      }

      // Regra: OPT-VAL-01 (A03-13) — valida tipo regular e tamanho <= OPT_MAX_UPLOAD_BYTES antes de ler para a RAM
      const fileStat = await this.statFile(this.defaultOptFilePath);
      if (
        !fileStat.isFile() ||
        fileStat.size === 0 ||
        fileStat.size > OPT_MAX_UPLOAD_BYTES
      ) {
        this.logger.warn(
          `Arquivo OPT padrão em "${this.defaultOptFilePath}" é inválido para bootstrap automático (size=${fileStat.size}).`,
        );
        return;
      }

      const buffer = await this.readFileContent(this.defaultOptFilePath);
      const { snapshot, cacheHit } =
        await this.parseAndStoreOptionFileUseCase.execute({
          fileName: basename(this.defaultOptFilePath),
          name: this.defaultTemplateName,
          buffer,
          setAsDefaultTemplate: true,
          isOfficialTemplate: true,
        });

      this.logger.log(
        `Template OPT padrão de desenvolvimento pronto: "${snapshot.name}" (${snapshot.clubsCount} clubes, ${snapshot.playersCount} atletas, cacheHit=${String(cacheHit)}).`,
      );
    } catch (error: unknown) {
      if (isNotFoundError(error)) {
        this.logger.warn(
          `Nenhum template OPT padrão no banco e arquivo "${this.defaultOptFilePath}" não encontrado. Execute "pnpm --filter api opt:import-template -- --file <opt> --default".`,
        );
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Falha ao auto-importar template OPT padrão de desenvolvimento: ${message}`,
      );
    }
  }
}
