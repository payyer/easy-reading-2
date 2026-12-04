import type { Server } from 'node:http';
import type { Express } from 'express';
import type { Logger } from 'pino';

interface ServerOptions {
  app: Express;
  port: number;
  logger: Logger;
  disconnectPrisma: () => Promise<void>;
}

export async function startServer({
  app,
  port,
  logger,
  disconnectPrisma,
}: ServerOptions) {
  const { server, error } = await new Promise<{
    server: Server;
    error?: NodeJS.ErrnoException;
  }>((resolve) => {
    const server = app.listen(port, (error?: NodeJS.ErrnoException) => {
      resolve({ server, error });
    });
  });

  async function disconnect() {
    try {
      await disconnectPrisma();
    } catch (err) {
      logger.error({ err }, 'Database disconnect failed');
      process.exitCode = 1;
    }
  }

  if (error) {
    process.exitCode = 1;
    logger.error(
      { err: error, port },
      error.code === 'EADDRINUSE'
        ? 'EasyReading API failed to start: port is already in use'
        : 'EasyReading API failed to listen',
    );
    await disconnect();
    // Let Node exit naturally after pino has drained its destination. This also
    // leaves tsx watch running so the failure stays visible until the next edit.
    await new Promise<void>((resolve) => logger.flush(() => resolve()));
    return;
  }

  logger.info({ port }, 'EasyReading API listening');
  let stopping: Promise<void> | undefined;
  function shutdown(signal: string): Promise<void> {
    if (stopping) return stopping;
    logger.info({ signal }, 'Shutting down');
    const deadline = setTimeout(() => {
      logger.error('Shutdown deadline exceeded');
      process.exit(1);
    }, 10000);
    deadline.unref();
    stopping = new Promise<void>((resolve) => {
      server.close((error) => {
        if (error) {
          logger.error({ err: error }, 'Server close failed');
          process.exitCode = 1;
        }
        void disconnect().finally(() => {
          clearTimeout(deadline);
          process.off('SIGINT', onSigint);
          process.off('SIGTERM', onSigterm);
          resolve();
        });
      });
    });
    return stopping;
  }
  function onSigint() {
    void shutdown('SIGINT');
  }
  function onSigterm() {
    void shutdown('SIGTERM');
  }
  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigterm);
  return { server, shutdown };
}
