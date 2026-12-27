import { Test } from '@nestjs/testing';
import { AuthController } from './modules/auth/infrastructure/http/controllers/auth.controller';
import { HealthController } from './modules/health/infrastructure/http/controllers/health.controller';
import { CheckHealthUseCase } from './modules/health/application/use-cases/check-health/check-health.use-case';
import { RecordAuditLogUseCase } from './modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case';
import { ListFederationAuditLogsUseCase } from './modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case';
import { EnqueueOutboxEventUseCase } from './modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case';
import { CreateUserUseCase } from './modules/user/application/use-cases/create-user/create-user.use-case';
import { OptionFileController } from './modules/option-file/infrastructure/http/controllers/option-file.controller';
import { FederationController } from './modules/federation/infrastructure/http/controllers/federation.controller';
import { MeFederationsController } from './modules/federation/infrastructure/http/controllers/me-federations.controller';
import { PrismaFederationAccessChecker } from './modules/federation/infrastructure/authorization/prisma-federation-access-checker.adapter';
import { Clock } from './shared/domain/protocols/clock.protocol';
import { Random } from './shared/domain/protocols/random.protocol';
import { TransactionManagerService } from './shared/application/database/protocols/transaction-manager.protocol';
import { FederationAccessChecker } from './shared/application/authorization/protocols/federation-access-checker.protocol';
import { EnvConfig } from './shared/infrastructure/env/protocols/env-config.protocol';
import { PrismaService } from './shared/infrastructure/database/prisma/prisma.service';
import { JwtAuthGuard } from './shared/infrastructure/http/guards/jwt-auth.guard';
import { FederationRoleGuard } from './shared/infrastructure/http/guards/federation-role.guard';

describe('AppModule', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      API_PORT: '3999',
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/thelegacy_test',
      ACCESS_TOKEN_SECRET: 'unit-access-secret',
      ACCESS_TOKEN_EXPIRES_IN_MS: '900000',
      REFRESH_TOKEN_EXPIRES_IN_MS: '604800000',
      WEB_URL: 'http://localhost:3000',
      REDIS_URL: '',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('compila o grafo raiz completo da aplicação com módulos da Fase 1 e PrismaFederationAccessChecker real', async () => {
    // Carregamento sob demanda após beforeEach garantir process.env determinístico (AppModule chama EnvModule.forRoot() no load)
    const { AppModule } = jest.requireActual<{
      AppModule: new () => unknown;
    }>('./app.module');
    const prismaStub = { $connect: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider('PRISMA_REAL_CLIENT')
      .useValue(prismaStub)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .compile();

    expect(moduleRef.get(AuthController)).toBeInstanceOf(AuthController);
    expect(moduleRef.get(HealthController)).toBeInstanceOf(HealthController);
    expect(moduleRef.get(CheckHealthUseCase)).toBeInstanceOf(
      CheckHealthUseCase,
    );
    expect(moduleRef.get(OptionFileController)).toBeInstanceOf(
      OptionFileController,
    );
    expect(moduleRef.get(FederationController)).toBeInstanceOf(
      FederationController,
    );
    expect(moduleRef.get(MeFederationsController)).toBeInstanceOf(
      MeFederationsController,
    );
    expect(moduleRef.get(RecordAuditLogUseCase)).toBeInstanceOf(
      RecordAuditLogUseCase,
    );
    expect(moduleRef.get(ListFederationAuditLogsUseCase)).toBeInstanceOf(
      ListFederationAuditLogsUseCase,
    );
    expect(moduleRef.get(EnqueueOutboxEventUseCase)).toBeInstanceOf(
      EnqueueOutboxEventUseCase,
    );
    expect(moduleRef.get(CreateUserUseCase)).toBeInstanceOf(CreateUserUseCase);
    expect(moduleRef.get(Clock)).toBeDefined();
    expect(moduleRef.get(Random)).toBeDefined();
    expect(moduleRef.get(EnvConfig)).toBeDefined();
    expect(moduleRef.get(EnvConfig).getAppPort()).toBe(3999);
    expect(moduleRef.get(TransactionManagerService)).toBeDefined();
    expect(moduleRef.get(JwtAuthGuard)).toBeInstanceOf(JwtAuthGuard);
    expect(moduleRef.get(FederationRoleGuard)).toBeInstanceOf(
      FederationRoleGuard,
    );
    expect(moduleRef.get(FederationAccessChecker)).toBeInstanceOf(
      PrismaFederationAccessChecker,
    );

    await moduleRef.close();
  });
});
