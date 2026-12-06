import {
  DynamicModule,
  Global,
  Module,
  ModuleMetadata,
  Type,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CryptographyModule } from 'src/shared/infrastructure/cryptography/cryptography.module';
import { JwtAuthGuard } from 'src/shared/infrastructure/http/guards/jwt-auth.guard';
import { FederationRoleGuard } from 'src/shared/infrastructure/http/guards/federation-role.guard';
import { FederationAccessChecker } from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { DefaultFederationAccessChecker } from 'src/shared/infrastructure/http/guards/default-federation-access-checker.adapter';

export interface SecurityModuleOptions {
  imports?: ModuleMetadata['imports'];
  federationAccessChecker?: Type<FederationAccessChecker>;
}

@Global()
@Module({})
export class SecurityModule {
  static forRoot(options?: SecurityModuleOptions): DynamicModule {
    const accessCheckerClass =
      options?.federationAccessChecker ?? DefaultFederationAccessChecker;

    return {
      module: SecurityModule,
      global: true,
      imports: [CryptographyModule, ...(options?.imports ?? [])],
      providers: [
        JwtAuthGuard,
        FederationRoleGuard,
        {
          provide: APP_GUARD,
          useExisting: JwtAuthGuard,
        },
        {
          provide: FederationAccessChecker,
          useClass: accessCheckerClass,
        },
      ],
      exports: [JwtAuthGuard, FederationRoleGuard, FederationAccessChecker],
    };
  }
}
