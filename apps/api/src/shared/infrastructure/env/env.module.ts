import { Module } from '@nestjs/common';
import { NestEnvConfigAdapter } from './adapters/nest-env-config';
import { ConfigModule } from '@nestjs/config';
import { EnvConfig } from './protocols/env-config.protocol';
import { join } from 'path';
import { envSchema } from './schema/env.schema';

/**
 * Flag usada em testes unitários (`jest.unit.setup.js`) para desabilitar a leitura do `.env` local,
 * garantindo paridade estrita com o CI (onde `.env` não existe).
 */
export const DISABLE_ENV_FILE_FLAG = 'THE_LEGACY_DISABLE_ENV_FILE';

@Module({})
export class EnvModule {
  static forRoot() {
    const ignoreEnvFile = process.env[DISABLE_ENV_FILE_FLAG] === '1';

    return {
      module: EnvModule,
      global: true,
      imports: [
        ConfigModule.forRoot({
          envFilePath: join(__dirname, '../../../../../../.env'),
          ignoreEnvFile,
          isGlobal: true,
          expandVariables: true,
          validate: (env) => envSchema.parse(env),
        }),
      ],
      providers: [
        {
          provide: EnvConfig,
          useClass: NestEnvConfigAdapter,
        },
      ],
      exports: [EnvConfig],
    };
  }
}
