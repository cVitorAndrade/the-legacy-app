import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from 'src/shared/infrastructure/database/prisma/prisma.service';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { SharedKernelModule } from 'src/shared/infrastructure/shared-kernel.module';
import { OptionFileModule } from './option-file.module';
import { OptionFileParser } from './domain/protocols/option-file-parser.protocol';
import { OptionFileBinaryStorage } from './domain/protocols/option-file-binary-storage.protocol';
import { OptionFileSnapshotRepository } from './domain/repositories/option-file-snapshot.repository';
import { Pes6OptionFileParserAdapter } from './infrastructure/adapters/pes6-option-file-parser.adapter';
import { LocalOptionFileBinaryStorage } from './infrastructure/storage/local-option-file-binary.storage';
import { PrismaOptionFileSnapshotRepository } from './infrastructure/database/prisma/repositories/prisma-option-file-snapshot.repository';
import { GetDefaultOptionFileCatalogUseCase } from './application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from './application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { ParseAndStoreOptionFileUseCase } from './application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { DefaultOptionFileTemplateBootstrapService } from './infrastructure/bootstrap/default-option-file-template.bootstrap';
import { OptionFileController } from './infrastructure/http/controllers/option-file.controller';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn().mockReturnValue('postgresql://test'),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn().mockReturnValue('http://localhost:3000'),
  getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
  getRedisUrl: jest.fn().mockReturnValue(null),
  getCookieSameSite: jest.fn().mockReturnValue('lax'),
  getCookieDomain: jest.fn().mockReturnValue(undefined),
  getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
  getTrustProxy: jest.fn().mockReturnValue(0),
};

@Global()
@Module({
  providers: [{ provide: EnvConfig, useValue: envConfigStub }],
  exports: [EnvConfig],
})
class TestEnvModule {}

describe('OptionFileModule', () => {
  it('compila o módulo e resolve portas, repositórios, casos de uso e controller', async () => {
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, SharedKernelModule, OptionFileModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    await moduleRef.init();

    expect(moduleRef.get(OptionFileParser)).toBeInstanceOf(
      Pes6OptionFileParserAdapter,
    );
    expect(moduleRef.get(OptionFileBinaryStorage)).toBeInstanceOf(
      LocalOptionFileBinaryStorage,
    );
    expect(moduleRef.get(OptionFileSnapshotRepository)).toBeInstanceOf(
      PrismaOptionFileSnapshotRepository,
    );
    expect(moduleRef.get(ParseAndStoreOptionFileUseCase)).toBeInstanceOf(
      ParseAndStoreOptionFileUseCase,
    );
    expect(moduleRef.get(GetDefaultOptionFileCatalogUseCase)).toBeInstanceOf(
      GetDefaultOptionFileCatalogUseCase,
    );
    expect(moduleRef.get(GetOptionFileSnapshotUseCase)).toBeInstanceOf(
      GetOptionFileSnapshotUseCase,
    );
    expect(moduleRef.get(OptionFileController)).toBeInstanceOf(
      OptionFileController,
    );
    expect(
      moduleRef.get(DefaultOptionFileTemplateBootstrapService),
    ).toBeInstanceOf(DefaultOptionFileTemplateBootstrapService);

    await moduleRef.close();
  });
});
