import { Injectable } from '@nestjs/common';
import { Clock } from 'src/shared/domain/protocols/clock.protocol';

@Injectable()
export class SystemClockAdapter implements Clock {
  now(): Date {
    return new Date();
  }

  nowMs(): number {
    return Date.now();
  }
}
