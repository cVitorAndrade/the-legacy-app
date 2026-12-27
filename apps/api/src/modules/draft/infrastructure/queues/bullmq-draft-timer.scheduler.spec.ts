import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { EnvConfig } from 'src/shared/infrastructure/env/protocols/env-config.protocol';
import { BullMqDraftTimerScheduler } from './bullmq-draft-timer.scheduler';

const NOW = new Date('2026-12-15T16:00:00.000Z');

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

describe('BullMqDraftTimerScheduler (DRF-TMO-01, AUC-LIQ-01, AUC-SNP-01)', () => {
  it('opera em modo no-op seguro em ambiente test / sem REDIS_URL sem abrir timers ou conexões TCP', async () => {
    const clock: Clock = { now: () => NOW, nowMs: () => NOW.getTime() };
    const scheduler = new BullMqDraftTimerScheduler(envConfigStub, clock);
    scheduler.onModuleInit();
    scheduler.registerHandler(jest.fn().mockResolvedValue(undefined));

    await expect(
      scheduler.scheduleTurnTimeout({
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-1',
        slotIndex: 0,
        runAt: new Date(NOW.getTime() + 60_000),
        correlationId: 'corr-1',
      }),
    ).resolves.toBeUndefined();

    await expect(
      scheduler.scheduleAuctionLotClose({
        federationId: 'fed-1',
        seasonId: 'season-1',
        sessionId: 'sess-1',
        lotId: 'lot-1',
        lotVersion: 2,
        runAt: new Date(NOW.getTime() + 45_000),
        correlationId: 'corr-2',
      }),
    ).resolves.toBeUndefined();

    await expect(
      scheduler.cancelSessionTimers('sess-1'),
    ).resolves.toBeUndefined();
    await expect(scheduler.onModuleDestroy()).resolves.toBeUndefined();
  });
});
