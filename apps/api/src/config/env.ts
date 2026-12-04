import { z } from 'zod';

const positiveInteger = (fallback: number, max = 2147483647) =>
  z.coerce.number().int().min(1).max(max).default(fallback);
export const envSchema = z.object({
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
  TRUST_PROXY: z
    .enum(['false', 'true'])
    .default('false')
    .transform((s) => s === 'true'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});
export type ApiConfig = z.infer<typeof envSchema>;
export const env = envSchema.parse(process.env);
