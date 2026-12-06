import { Module } from '@nestjs/common';
import { EnvModule } from './shared/infrastructure/env/env.module';
import { SharedKernelModule } from './shared/infrastructure/shared-kernel.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { SecurityModule } from './shared/infrastructure/http/security.module';
import { AuditModule } from './modules/audit/audit.module';
import { OutboxModule } from './modules/outbox/outbox.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';

@Module({
  imports: [
    EnvModule.forRoot(),
    SharedKernelModule,
    DatabaseModule,
    SecurityModule.forRoot(),
    AuditModule,
    OutboxModule,
    UserModule,
    AuthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
