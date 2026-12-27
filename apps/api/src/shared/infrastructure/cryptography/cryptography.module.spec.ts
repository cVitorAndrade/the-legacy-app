import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';
import { TokenProvider } from 'src/shared/application/cryptography/protocols/token.protocol';
import { AuthTokenProvider } from 'src/shared/application/cryptography/protocols/auth-token.protocol';
import { RandomStringGeneratorProvider } from 'src/shared/application/cryptography/protocols/random-string-generator.protocol';
import { TokenHashProvider } from 'src/shared/application/cryptography/protocols/token-hash.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { Argon2Adapter } from './adapters/argon2.adapter';
import { JwtAdapter } from './adapters/jwt.adapter';
import { CryptoAdapter } from './adapters/crypto.adapter';
import { CryptoTokenHashAdapter } from './adapters/crypto-token-hash.adapter';
import { AuthTokenService } from './services/auth-token.service';
import { CryptographyModule } from './cryptography.module';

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

describe('CryptographyModule', () => {
  it('resolve todos os contratos criptográficos para seus respectivos adaptadores concretos', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestEnvModule, CryptographyModule],
    }).compile();

    expect(moduleRef.get(HasherProvider)).toBeInstanceOf(Argon2Adapter);
    expect(moduleRef.get(TokenProvider)).toBeInstanceOf(JwtAdapter);
    expect(moduleRef.get(RandomStringGeneratorProvider)).toBeInstanceOf(
      CryptoAdapter,
    );
    expect(moduleRef.get(TokenHashProvider)).toBeInstanceOf(
      CryptoTokenHashAdapter,
    );
    expect(moduleRef.get(AuthTokenProvider)).toBeInstanceOf(AuthTokenService);

    await moduleRef.close();
  });
});
