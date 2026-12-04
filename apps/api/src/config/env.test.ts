import { describe, expect, it } from 'vitest';
import { envSchema } from './env';

describe('API environment', () => {
  it('uses safe defaults and parses explicit settings', () => {
    expect(envSchema.parse({})).toMatchObject({
      TRUST_PROXY: false,
      CORS_ORIGIN: ['http://localhost:5173'],
      RATE_LIMIT_MAX: 100,
      RATE_LIMIT_WINDOW_MS: 60000,
      LOG_LEVEL: 'info',
    });
    expect(
      envSchema.parse({
        TRUST_PROXY: 'true',
        RATE_LIMIT_MAX: '20',
        CORS_ORIGIN: 'https://one.example, https://two.example',
      }),
    ).toMatchObject({
      TRUST_PROXY: true,
      RATE_LIMIT_MAX: 20,
      CORS_ORIGIN: ['https://one.example', 'https://two.example'],
    });
  });
  it.each([
    { TRUST_PROXY: 'yes' },
    { RATE_LIMIT_MAX: '0' },
    { RATE_LIMIT_WINDOW_MS: '-1' },
    { RATE_LIMIT_MAX: '1.5' },
    { CORS_ORIGIN: '*' },
    { CORS_ORIGIN: '' },
    { CORS_ORIGIN: 'https://one.example/path' },
    { LOG_LEVEL: 'verbose' },
  ])('rejects invalid configuration %j', (value) => {
    expect(envSchema.safeParse(value).success).toBe(false);
  });
});
