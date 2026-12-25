import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import { InternalApiKeyGuard } from './internal-api-key.guard.js';

function makeContext(headerValue?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        header: (name: string) =>
          name.toLowerCase() === 'x-api-key' ? headerValue : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('InternalApiKeyGuard', () => {
  const origKey = process.env.INTERNAL_API_KEY;
  const origEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.INTERNAL_API_KEY = origKey;
    process.env.NODE_ENV = origEnv;
  });

  it('allows requests in dev when INTERNAL_API_KEY is unset', () => {
    delete process.env.INTERNAL_API_KEY;
    process.env.NODE_ENV = 'development';
    const guard = new InternalApiKeyGuard();
    expect(guard.canActivate(makeContext())).toBe(true);
  });

  it('rejects requests with wrong x-api-key when INTERNAL_API_KEY is set', () => {
    process.env.INTERNAL_API_KEY = 'secret-123';
    const guard = new InternalApiKeyGuard();
    expect(() => guard.canActivate(makeContext('wrong'))).toThrow(
      UnauthorizedException,
    );
  });

  it('allows requests with matching x-api-key', () => {
    process.env.INTERNAL_API_KEY = 'secret-123';
    const guard = new InternalApiKeyGuard();
    expect(guard.canActivate(makeContext('secret-123'))).toBe(true);
  });
});
