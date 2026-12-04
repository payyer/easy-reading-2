import { createApp } from './app';
import { env } from './config/env';
import { createLogger } from './config/logger';
import { disconnectPrisma } from './repositories/prisma';

const logger = createLogger(env);
const server = createApp().listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'EasyReading API listening');
});
let stopping = false;
function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'Shutting down');
  const deadline = setTimeout(() => {
    logger.error('Shutdown deadline exceeded');
    process.exit(1);
  }, 10000);
  deadline.unref();
  server.close((error) => {
    void disconnectPrisma()
      .then(() => {
        clearTimeout(deadline);
        if (error) {
          logger.error({ err: error }, 'Server close failed');
          process.exitCode = 1;
        }
      })
      .catch((err: unknown) => {
        logger.error({ err }, 'Database disconnect failed');
        process.exitCode = 1;
      });
  });
}
process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
