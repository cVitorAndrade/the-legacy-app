const poolConstructorMock = jest.fn();
const prismaPgConstructorMock = jest.fn();
const connectMock = jest.fn<Promise<void>, []>();

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation((options: unknown) => {
    poolConstructorMock(options);
    return { mockedPool: true };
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
    getNodeEnv: jest.fn(),
    getDatabaseUrl: getDatabaseUrlMock,
    getAccessTokenSecret: jest.fn(),
    getRefreshTokenSecret: jest.fn(),
    getAccessTokenExpiresInMs: jest.fn(),
    getRefreshTokenExpiresInMs: jest.fn(),
    getWebUrl: jest.fn(),
    getOptStorageDir: jest.fn().mockReturnValue('./uploads/opt'),
    getRedisUrl: jest.fn().mockReturnValue(null),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    connectMock.mockResolvedValue(undefined);
  });

  it('inicializa Pool + PrismaPg com DATABASE_URL do EnvConfig e conecta em onModuleInit()', async () => {
    const service = new PrismaService(envConfig);

    expect(getDatabaseUrlMock).toHaveBeenCalledTimes(1);
    expect(poolConstructorMock).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:pass@localhost:5432/thelegacy',
    });
    expect(prismaPgConstructorMock).toHaveBeenCalledWith({ mockedPool: true });

    await service.onModuleInit();

    expect(connectMock).toHaveBeenCalledTimes(1);
  });
});
