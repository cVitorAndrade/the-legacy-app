import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  FederationAccessChecker,
  FederationAccessContext,
} from 'src/shared/application/authorization/protocols/federation-access-checker.protocol';
import { FederationMemberRole } from 'src/shared/domain/enums/federation-member-role.enum';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { FederationRoleGuard } from './guards/federation-role.guard';
import { DefaultFederationAccessChecker } from './guards/default-federation-access-checker.adapter';
import { SecurityModule } from './security.module';

const envConfigStub: EnvConfig = {
  getAppPort: jest.fn(),
  getNodeEnv: jest.fn().mockReturnValue('test'),
  getDatabaseUrl: jest.fn(),
  getAccessTokenSecret: jest.fn().mockReturnValue('access-secret'),
  getAccessTokenExpiresInMs: jest.fn().mockReturnValue(900_000),
  getRefreshTokenExpiresInMs: jest.fn().mockReturnValue(604_800_000),
  getWebUrl: jest.fn(),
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

const CUSTOM_MEMBER_ROLE_TOKEN = 'CUSTOM_MEMBER_ROLE_TOKEN';

@Module({
  providers: [
    {
      provide: CUSTOM_MEMBER_ROLE_TOKEN,
      useValue: FederationMemberRole.OWNER,
    },
  ],
  exports: [CUSTOM_MEMBER_ROLE_TOKEN],
})
class CustomMembershipSourceModule {}

@Injectable()
class CustomFederationAccessChecker implements FederationAccessChecker {
  constructor(
    @Inject(CUSTOM_MEMBER_ROLE_TOKEN)
    private readonly role: FederationMemberRole,
  ) {}

  findMembership(
    userId: string,
    federationId: string,
  ): Promise<FederationAccessContext | null> {
    return Promise.resolve({
      federationId,
      memberId: 'mem-custom',
      userId,
      role: this.role,
      memberStatus: 'staff',
      clubId: null,
    });
  }
}

describe('SecurityModule', () => {
  it('configura JwtAuthGuard como APP_GUARD, FederationRoleGuard e DefaultFederationAccessChecker (fail-closed) por padrão', async () => {
    const dynamicModule = SecurityModule.forRoot();
    expect(dynamicModule.providers).toContainEqual({
      provide: APP_GUARD,
      useExisting: JwtAuthGuard,
    });

    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, dynamicModule],
    }).compile();

    expect(moduleRef.get(JwtAuthGuard)).toBeInstanceOf(JwtAuthGuard);
    expect(moduleRef.get(FederationRoleGuard)).toBeInstanceOf(
      FederationRoleGuard,
    );
    expect(moduleRef.get(FederationAccessChecker)).toBeInstanceOf(
      DefaultFederationAccessChecker,
    );

    await moduleRef.close();
  });

  it('permite substituir FederationAccessChecker com módulos importados via SecurityModule.forRoot({ imports, federationAccessChecker })', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        TestEnvModule,
        SecurityModule.forRoot({
          imports: [CustomMembershipSourceModule],
          federationAccessChecker: CustomFederationAccessChecker,
        }),
      ],
    }).compile();

    const checker = moduleRef.get(FederationAccessChecker);
    expect(checker).toBeInstanceOf(CustomFederationAccessChecker);
    await expect(checker.findMembership('user-1', 'fed-1')).resolves.toEqual({
      federationId: 'fed-1',
      memberId: 'mem-custom',
      userId: 'user-1',
      role: FederationMemberRole.OWNER,
      memberStatus: 'staff',
      clubId: null,
    });

    await moduleRef.close();
  });
});
