import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './http-throttler.guard';

describe('HttpThrottlerGuard', () => {
  const storage: ThrottlerStorage = {
    increment: jest.fn(),
  };
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(undefined),
  } as unknown as Reflector;

  const guard = new HttpThrottlerGuard(
    {
      throttlers: [{ name: 'default', ttl: 60_000, limit: 10 }],
    },
    storage,
    reflector,
  );

  it('pula contextos não-HTTP (ws/rpc) sem tocar switchToHttp', async () => {
    const wsContext = {
      getType: () => 'ws',
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    const shouldSkip = await (
      guard as unknown as {
        shouldSkip(ctx: ExecutionContext): Promise<boolean>;
      }
    ).shouldSkip(wsContext);

    expect(shouldSkip).toBe(true);
  });
});
