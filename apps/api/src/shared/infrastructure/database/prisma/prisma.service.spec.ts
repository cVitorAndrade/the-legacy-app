const poolConstructorMock = jest.fn();
const poolEndMock = jest.fn<Promise<void>, []>();
const prismaPgConstructorMock = jest.fn();
const connectMock = jest.fn<Promise<void>, []>();
const disconnectMock = jest.fn<Promise<void>, []>();

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation((options: unknown) => {
    poolConstructorMock(options);
    return { mockedPool: true, end: poolEndMock };
  }),
}));

jest.mock('@prisma/adapter-pg', () => ({
  PrismaPg: jest.fn().mockImplementation((pool: unknown) => {
    prismaPgConstructorMock(pool);
    return { mockedAdapter: true };
  }),
}));

jest.mock('@repo/database', () => ({
  PrismaClient: class MockPrismaClient {
    public readonly adapterOptions: unknown;

    constructor(options: unknown) {
      this.adapterOptions = options;
    }

    $connect = connectMock;
    $disconnect = disconnectMock;
  },
}));

import { EnvConfig } from '../../env/protocols/env-config.protocol';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  const getDatabaseUrlMock = jest
    .fn<string, []>()
    .mockReturnValue('postgresql://user:pass@localhost:5432/thelegacy');

  const envConfig: EnvConfig = {
    getAppPort: jest.fn(),
    getNodeEnv: jest.fn().mockReturnValue('test'),
    getDatabaseUrl: getDatabaseUrlMock,
    getAccessTokenSecret: jest.fn(),
    getAccessTokenExpiresInMs: jest.fn(),
    getRefreshTokenExpiresInMs: jest.fn(),
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
    getCookieSameSite: jest.fn().mockReturnValue('lax'),
    getCookieDomain: jest.fn().mockReturnValue(undefined),
    getCorsOrigins: jest.fn().mockReturnValue(['http://localhost:3000']),
    getTrustProxy: jest.fn().mockReturnValue(0),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    connectMock.mockResolvedValue(undefined);
    disconnectMock.mockResolvedValue(undefined);
    poolEndMock.mockResolvedValue(undefined);
  });

  it('inicializa Pool + PrismaPg com DATABASE_URL do EnvConfig, conecta em onModuleInit() e encerra $disconnect + pool.end() em onModuleDestroy()', async () => {
    const service = new PrismaService(envConfig);

    expect(getDatabaseUrlMock).toHaveBeenCalledTimes(1);
    expect(poolConstructorMock).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:pass@localhost:5432/thelegacy',
    });
    expect(prismaPgConstructorMock).toHaveBeenCalledWith(
      expect.objectContaining({ mockedPool: true }),
    );

    await service.onModuleInit();
    await service.onModuleInit();
    expect(connectMock).toHaveBeenCalledTimes(1);

    await service.onModuleDestroy();
    await service.onModuleDestroy();
    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(poolEndMock).toHaveBeenCalledTimes(1);
  });

  it('garante encerramento do pg.Pool no finally mesmo se $disconnect lançar erro', async () => {
    const service = new PrismaService(envConfig);
    disconnectMock.mockRejectedValueOnce(new Error('disconnect failed'));

    await expect(service.onModuleDestroy()).rejects.toThrow(
      'disconnect failed',
    );
    expect(poolEndMock).toHaveBeenCalledTimes(1);
  });
});
