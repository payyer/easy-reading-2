import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { HealthService } from './services/health.service';
import * as logging from './config/logger';
import { env } from './config/env';

describe('API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('returns the exact health response', async () => {
    const response = await request(createApp()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['content-type']).toMatch(/json/);
  });
  it('returns JSON for unknown routes', async () => {
    const response = await request(createApp()).get('/api/missing');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Not found' },
    });
    expect(response.headers['content-type']).toMatch(/json/);
  });
  it('handles invalid JSON centrally', async () => {
    const response = await request(createApp())
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Invalid JSON' },
    });
    expect(response.body).not.toHaveProperty('stack');
  });
  it('preserves the client status for oversized JSON bodies', async () => {
    const response = await request(createApp())
      .post('/api/health')
      .send({ content: 'x'.repeat(101 * 1024) });
    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'request entity too large' },
    });
    expect(response.body).not.toHaveProperty('stack');
  });
  it.each([
    [{ status: 403, message: 'Private detail' }, 403, 'Bad request'],
    [
      { statusCode: 422, expose: true, message: 'Invalid input' },
      422,
      'Invalid input',
    ],
    [{ status: 401, expose: true, message: 123 }, 401, 'Bad request'],
  ])('safely handles client error %j', async (error, status, message) => {
    vi.spyOn(HealthService.prototype, 'getHealth').mockImplementation(() => {
      throw error;
    });
    const response = await request(createApp()).get('/api/health');
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error: { code: 'BAD_REQUEST', message } });
  });
  it.each([
    new Error('Private server detail'),
    { status: 503, expose: true, message: 'Private server detail' },
    { status: '400', message: 'Invalid status' },
    'Unexpected failure',
  ])('logs unexpected error %j without exposing details', async (error) => {
    const logger = logging.createLogger({ ...env, NODE_ENV: 'test' });
    const log = vi.spyOn(logger, 'error');
    vi.spyOn(logging, 'createLogger').mockReturnValue(logger);
    vi.spyOn(HealthService.prototype, 'getHealth').mockImplementation(() => {
      throw error;
    });
    const response = await request(createApp()).get('/api/health');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(log).toHaveBeenCalledExactlyOnceWith(
      { err: error },
      'Unhandled API error',
    );
  });
});
