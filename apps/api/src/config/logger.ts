import pino from 'pino';
import type { ApiConfig } from './env';

export function createLogger(config: ApiConfig) {
  return pino({
    level: config.NODE_ENV === 'test' ? 'silent' : config.LOG_LEVEL,
    redact: [
      '*.credential',
      '*.googleSub',
      'req.body.credential',
      'req.body.googleSub',
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
    ],
  });
}
