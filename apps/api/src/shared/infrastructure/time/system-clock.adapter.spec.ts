import { SystemClockAdapter } from './system-clock.adapter';

describe('SystemClockAdapter', () => {
  const clock = new SystemClockAdapter();
  const fixedEpochMs = Date.UTC(2026, 11, 7, 1, 0, 0, 0);

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(fixedEpochMs);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('retorna instância Date e timestamp em ms consistentes com o relógio do sistema', () => {
    const now = clock.now();
    const nowMs = clock.nowMs();

    expect(now).toBeInstanceOf(Date);
    expect(now.toISOString()).toBe('2026-12-07T01:00:00.000Z');
    expect(nowMs).toBe(fixedEpochMs);
  });
});
