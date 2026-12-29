import { Module } from '@nestjs/common';
import { AuditModule } from 'src/modules/audit/audit.module';
import { PlayerModule } from 'src/modules/player/player.module';
import { DatabaseModule } from 'src/shared/infrastructure/database/database.module';
import { OptionFileBinaryStorage } from './domain/protocols/option-file-binary-storage.protocol';
import { OptionFileParser } from './domain/protocols/option-file-parser.protocol';
import { OptionFileSnapshotRepository } from './domain/repositories/option-file-snapshot.repository';
import { Pes6OptionFileParserAdapter } from './infrastructure/adapters/pes6-option-file-parser.adapter';
import { DefaultOptionFileTemplateBootstrapService } from './infrastructure/bootstrap/default-option-file-template.bootstrap';
import { PrismaOptionFileSnapshotRepository } from './infrastructure/database/prisma/repositories/prisma-option-file-snapshot.repository';
import { LocalOptionFileBinaryStorage } from './infrastructure/storage/local-option-file-binary.storage';
import { ParseAndStoreOptionFileUseCase } from './application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case';
import { GetDefaultOptionFileCatalogUseCase } from './application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case';
import { GetOptionFileSnapshotUseCase } from './application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case';
import { OptionFileController } from './infrastructure/http/controllers/option-file.controller';

@Module({
  imports: [DatabaseModule, AuditModule, PlayerModule],
  controllers: [OptionFileController],
  providers: [
    {
      provide: OptionFileParser,
      useClass: Pes6OptionFileParserAdapter,
    },
    {
      provide: OptionFileBinaryStorage,
      useClass: LocalOptionFileBinaryStorage,
    },
    {
      provide: OptionFileSnapshotRepository,
      useClass: PrismaOptionFileSnapshotRepository,
    },
    ParseAndStoreOptionFileUseCase,
    GetDefaultOptionFileCatalogUseCase,
    GetOptionFileSnapshotUseCase,
    DefaultOptionFileTemplateBootstrapService,
  ],
  exports: [
    OptionFileParser,
    OptionFileBinaryStorage,
    OptionFileSnapshotRepository,
    ParseAndStoreOptionFileUseCase,
    GetDefaultOptionFileCatalogUseCase,
    GetOptionFileSnapshotUseCase,
    DefaultOptionFileTemplateBootstrapService,
  ],
})
export class OptionFileModule {}
