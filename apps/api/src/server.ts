import { createApp } from './app';
import { env } from './config/env';
import { createLogger } from './config/logger';
import { disconnectPrisma } from './repositories/prisma';
import { startServer } from './server-lifecycle';

void startServer({
  app: createApp(),
  port: env.PORT,
  logger: createLogger(env),
  disconnectPrisma,
});
