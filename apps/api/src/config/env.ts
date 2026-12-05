import { z } from 'zod';

const positiveInteger = (fallback: number, max = 2147483647) =>
  z.coerce.number().int().min(1).max(max).default(fallback);
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: positiveInteger(4000, 65535),
    DATABASE_URL: z.url().optional(),
    CORS_ORIGIN: z
      .string()
      .default('http://localhost:5173')
      .transform((s) => s.split(',').map((v) => v.trim()))
      .pipe(
        z
          .array(
            z.url().refine((s) => {
              if (!URL.canParse(s)) return false;
              const u = new URL(s);
              return ['http:', 'https:'].includes(u.protocol) && u.origin === s;
            }, 'Expected an HTTP(S) origin without a path'),
          )
          .min(1),
      ),
    RATE_LIMIT_WINDOW_MS: positiveInteger(60000),
    RATE_LIMIT_MAX: positiveInteger(100),
    ANTHROPIC_API_KEY: z.preprocess(
      (v) => (v === '' ? undefined : v),
      z.string().min(1).optional(),
    ),
    LLM_MODEL: z.string().min(1).default('claude-haiku-5-5'),
    AI_RATE_LIMIT_MAX: positiveInteger(20),
    AI_RATE_LIMIT_WINDOW_MS: positiveInteger(3600000),
    AUTH_RATE_LIMIT_MAX: positiveInteger(10),
    AUTH_RATE_LIMIT_WINDOW_MS: positiveInteger(60000),
    GOOGLE_CLIENT_ID: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().trim().min(1).optional(),
    ),
    JWT_SECRET: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(32).optional(),
    ),
    TRUST_PROXY: z
      .enum(['false', 'true'])
      .default('false')
      .transform((s) => s === 'true'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && !value.GOOGLE_CLIENT_ID)
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_ID'],
        message: 'GOOGLE_CLIENT_ID is required in production',
      });
    if (value.NODE_ENV === 'production' && !value.JWT_SECRET)
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message:
          'JWT_SECRET is required in production (at least 32 characters)',
      });
  });
export type ApiConfig = z.infer<typeof envSchema>;
export const env = envSchema.parse(process.env);
