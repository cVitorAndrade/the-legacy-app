import { Test } from '@nestjs/testing';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SystemClockAdapter } from './time/system-clock.adapter';
import { CryptoRandomAdapter } from './random/crypto-random.adapter';
import { SharedKernelModule } from './shared-kernel.module';

describe('SharedKernelModule', () => {
  it('resolve Clock para SystemClockAdapter e Random para CryptoRandomAdapter', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [SharedKernelModule],
    }).compile();

    expect(moduleRef.get(Clock)).toBeInstanceOf(SystemClockAdapter);
    expect(moduleRef.get(Random)).toBeInstanceOf(CryptoRandomAdapter);

    await moduleRef.close();
  });
});
