import { Global, Module } from '@nestjs/common';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';
import { Random } from 'src/shared/domain/protocols/random.protocol';
import { SystemClockAdapter } from 'src/shared/infrastructure/time/system-clock.adapter';
import { CryptoRandomAdapter } from 'src/shared/infrastructure/random/crypto-random.adapter';

@Global()
@Module({
  providers: [
    {
      provide: Clock,
      useClass: SystemClockAdapter,
    },
    {
      provide: Random,
      useClass: CryptoRandomAdapter,
    },
  ],
  exports: [Clock, Random],
})
export class SharedKernelModule {}
