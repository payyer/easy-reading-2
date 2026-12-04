import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import express from 'express';
import pino from 'pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startServer } from './server-lifecycle';

describe('server lifecycle', () => {
  let originalExitCode: typeof process.exitCode;
  let originalSigint: NodeJS.SignalsListener[];
  let originalSigterm: NodeJS.SignalsListener[];
  const cleanup: (() => Promise<unknown>)[] = [];

  beforeEach(() => {
    originalExitCode = process.exitCode;
    originalSigint = process.listeners('SIGINT');
    originalSigterm = process.listeners('SIGTERM');
  });

  afterEach(async () => {
    try {
      for (const stop of cleanup.splice(0).reverse()) await stop();
      expect(process.listeners('SIGINT')).toEqual(originalSigint);
      expect(process.listeners('SIGTERM')).toEqual(originalSigterm);
    } finally {
      process.exitCode = originalExitCode;
      vi.restoreAllMocks();
    }
  });

  function logging() {
    let output = '';
    const logger = pino(
      { level: 'info' },
      {
        write(chunk: string) {
          output += chunk;
        },
      },
    );
    return { logger, output: () => output };
  }

  async function occupyPort() {
    const server = createServer();
    cleanup.push(() => close(server));
    server.listen(0);
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected a TCP address');
    }
    return address.port;
  }

  function close(server: Server) {
    return new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  it('logs an occupied port, disconnects and flushes before finishing with failure', async () => {
    const port = await occupyPort();
    const log = logging();
    const disconnectPrisma = vi.fn().mockResolvedValue(undefined);
    let flushed = false;
    vi.spyOn(log.logger, 'flush').mockImplementation((callback) => {
      setImmediate(() => {
        flushed = true;
        callback?.();
      });
    });

    const result = await startServer({
      app: express(),
      port,
      logger: log.logger,
      disconnectPrisma,
    });

    expect(result).toBeUndefined();
    expect(JSON.parse(log.output())).toMatchObject({
      level: 50,
      port,
      err: { code: 'EADDRINUSE' },
      msg: 'EasyReading API failed to start: port is already in use',
    });
    expect(log.output()).not.toContain('EasyReading API listening');
    expect(process.exitCode).toBe(1);
    expect(disconnectPrisma).toHaveBeenCalledTimes(1);
    expect(flushed).toBe(true);
  });

  it('logs a successful start', async () => {
    const log = logging();
    const running = await startServer({
      app: express(),
      port: 0,
      logger: log.logger,
      disconnectPrisma: vi.fn().mockResolvedValue(undefined),
    });
    if (!running) throw new Error('Expected startup to succeed');
    cleanup.push(() => running.shutdown('test cleanup'));

    expect(running.server.listening).toBe(true);
    expect(JSON.parse(log.output())).toMatchObject({
      level: 30,
      msg: 'EasyReading API listening',
    });
    expect(process.exitCode).toBe(originalExitCode);
  });

  it('closes the server and disconnects once when signalled twice', async () => {
    const log = logging();
    let finishDisconnect!: () => void;
    const disconnected = new Promise<void>((resolve) => {
      finishDisconnect = resolve;
    });
    const disconnectPrisma = vi.fn(() => disconnected);
    const running = await startServer({
      app: express(),
      port: 0,
      logger: log.logger,
      disconnectPrisma,
    });
    if (!running) throw new Error('Expected startup to succeed');
    cleanup.push(async () => {
      finishDisconnect();
      await running.shutdown('test cleanup');
    });
    const closeSpy = vi.spyOn(running.server, 'close');
    const sigint = process
      .listeners('SIGINT')
      .find((listener) => !originalSigint.includes(listener));
    const sigterm = process
      .listeners('SIGTERM')
      .find((listener) => !originalSigterm.includes(listener));
    expect(sigint).toBeDefined();
    expect(sigterm).toBeDefined();

    sigint?.('SIGINT');
    sigterm?.('SIGTERM');
    await vi.waitFor(() => expect(disconnectPrisma).toHaveBeenCalledTimes(1));
    finishDisconnect();
    await running.shutdown('test wait');

    expect(running.server.listening).toBe(false);
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(disconnectPrisma).toHaveBeenCalledTimes(1);
    expect(log.output().match(/Shutting down/g)).toHaveLength(1);
    expect(process.exitCode).toBe(originalExitCode);
  });
});
