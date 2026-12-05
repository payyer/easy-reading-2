import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { validate, loadLexicon } from '@easyreading/content-core';
import { createApp } from './app';
import { MemoryAdminRepository } from './testing/memory-admin.repository';
const secret = 'admin-test-secret-at-least-thirty-two-characters';
const token = (role = 'ADMIN', id = 'admin-one') =>
  'Bearer ' +
  jwt.sign({ role }, secret, {
    subject: id,
    issuer: 'easyreading',
    audience: 'easyreading-web',
    expiresIn: '15m',
  });
const missing = 'c' + 'z'.repeat(24);
const book = {
  slug: 'alice',
  title: 'Alice',
  author: 'Lewis Carroll',
  genre: 'Fantasy',
  description: 'A story',
  gutenbergId: 11,
  coverUrl: null,
  publishedYear: 1865,
};
const quiz = Array.from({ length: 3 }, (_, i) => ({
  question: 'Question ' + i,
  options: ['a', 'b', 'c', 'd'],
  answer: 0,
}));
const chapter = {
  title: 'One',
  order: 1,
  content: 'It is a good day. We are at home.',
  quiz,
};
function fixture(
  options: { provider?: boolean; max?: number; general?: number } = {},
) {
  const repository = new MemoryAdminRepository();
  const generate = vi.fn().mockResolvedValue({
    id: 'preview',
    type: 'succeeded',
    stopReason: 'end_turn',
    text: JSON.stringify({ beginner: 'It is a good day. We are at home.' }),
    usage: {
      input: 20,
      output: 12,
      cacheRead: 0,
      cacheWrite: 0,
      cost: 0.003,
    },
  });
  const app = createApp({
    adminRepository: repository,
    llmProvider: options.provider === false ? undefined : { generate },
    config: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: secret,
      ANTHROPIC_API_KEY: undefined,
      AI_RATE_LIMIT_MAX: options.max ?? 20,
      AI_RATE_LIMIT_WINDOW_MS: 3600000,
      RATE_LIMIT_MAX: options.general ?? 10000,
    },
  });
  const call = (
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    body?: unknown,
    auth = token(),
  ) =>
    request(app)
      [method]('/api/admin' + path)
      .set('Authorization', auth)
      .send(body as object | undefined);
  const seed = async () => {
    const b = await call('post', '/books', book).expect(201);
    const s = await call('post', '/books/' + b.body.data.id + '/summaries', {
      level: 'BEGINNER',
      overview: 'Overview',
    }).expect(201);
    const c = await call(
      'post',
      '/summaries/' + s.body.data.id + '/chapters',
      chapter,
    ).expect(201);
    return {
      bookId: b.body.data.id as string,
      summaryId: s.body.data.id as string,
      chapterId: c.body.data.id as string,
    };
  };
  return { app, repository, generate, call, seed };
}
describe('admin API', () => {
  it('requires authentication and ADMIN for every CRUD route and AI', async () => {
    const f = fixture();
    const routes: ['get' | 'post' | 'patch' | 'delete', string][] = [
      ['get', '/books'],
      ['post', '/books'],
      ['get', '/books/' + missing],
      ['patch', '/books/' + missing],
      ['delete', '/books/' + missing],
      ['get', '/books/' + missing + '/summaries'],
      ['post', '/books/' + missing + '/summaries'],
      ['patch', '/summaries/' + missing],
      ['delete', '/summaries/' + missing],
      ['post', '/summaries/' + missing + '/chapters'],
      ['get', '/chapters/' + missing],
      ['patch', '/chapters/' + missing],
      ['delete', '/chapters/' + missing],
      ['get', '/quality'],
      ['post', '/chapters/' + missing + '/regenerate'],
    ];
    for (const [method, path] of routes) {
      const guest = await request(f.app)
        [method]('/api/admin' + path)
        .send({})
        .expect(401);
      expect(guest.headers['cache-control']).toBe('no-store');
      await f.call(method, path, {}, token('USER')).expect(403);
    }
    expect(f.generate).not.toHaveBeenCalled();
  });
  it('creates, lists, edits and deletes books, summaries and chapters with computed metrics', async () => {
    const f = fixture();
    const ids = await f.seed();
    expect((await f.call('get', '/books')).body.data[0]).toMatchObject({
      ...book,
      id: ids.bookId,
    });
    expect(
      (await f.call('get', '/books/' + ids.bookId)).body.data,
    ).toHaveProperty('createdAt');
    const summaries = await f
      .call('get', '/books/' + ids.bookId + '/summaries')
      .expect(200);
    expect(summaries.body.data[0].chapters[0].id).toBe(ids.chapterId);
    await f
      .call('patch', '/books/' + ids.bookId, { title: 'New title' })
      .expect(200);
    await f
      .call('patch', '/summaries/' + ids.summaryId, { overview: 'Updated' })
      .expect(200);
    const content = 'The dog runs. The cat sits. They are at home.';
    const updated = await f
      .call('patch', '/chapters/' + ids.chapterId, {
        content,
        title: 'Edited',
        order: 2,
      })
      .expect(200);
    const expected = validate(content, 'beginner', await loadLexicon());
    expect(updated.body.data).toMatchObject({
      content,
      title: 'Edited',
      order: 2,
      wordCount: expected.wordCount,
      readabilityScore: expected.flesch,
      estimatedMinutes: 1,
    });
    await f.call('delete', '/chapters/' + ids.chapterId).expect(200);
    await f.call('get', '/chapters/' + ids.chapterId).expect(404);
    await f.call('delete', '/summaries/' + ids.summaryId).expect(200);
    await f.call('delete', '/books/' + ids.bookId).expect(200);
    expect((await f.call('get', '/books')).body.data).toEqual([]);
  });
  it('validates bodies, identifiers, queries and all unique conflicts', async () => {
    const f = fixture();
    const ids = await f.seed();
    for (const body of [
      {},
      { ...book, slug: 'bad slug' },
      { ...book, coverUrl: 'javascript:alert(1)' },
      { ...book, role: 'ADMIN' },
    ])
      await f.call('post', '/books', body).expect(400);
    for (const path of [
      '/books/not-an-id',
      '/quality?failingOnly=1',
      '/books?page=0',
    ])
      await f.call('get', path).expect(400);
    await f.call('post', '/books', book).expect(409);
    await f.call('post', '/books', { ...book, slug: 'other' }).expect(409);
    await f.call('post', '/books', { ...book, gutenbergId: 12 }).expect(409);
    await f
      .call('post', '/books/' + ids.bookId + '/summaries', {
        level: 'BEGINNER',
        overview: 'Duplicate',
      })
      .expect(409);
    await f
      .call('post', '/summaries/' + ids.summaryId + '/chapters', chapter)
      .expect(409);
    const second = await f
      .call('post', '/summaries/' + ids.summaryId + '/chapters', {
        ...chapter,
        order: 2,
      })
      .expect(201);
    await f
      .call('patch', '/chapters/' + second.body.data.id, { order: 1 })
      .expect(409);
    for (const body of [
      { quiz: [] },
      { quiz: [{ question: 'bad' }] },
      { wordCount: 999 },
      { content: '' },
      {},
    ])
      await f.call('patch', '/chapters/' + ids.chapterId, body).expect(400);
    await f
      .call('post', '/books/' + ids.bookId + '/summaries', {
        level: 'bad',
        overview: 'a',
      })
      .expect(400);
    for (const [method, path, body] of [
      ['get', '/books/' + missing, undefined],
      ['get', '/books/' + missing + '/summaries', undefined],
      ['patch', '/books/' + missing, { title: 'Missing' }],
      ['delete', '/books/' + missing, undefined],
      [
        'post',
        '/books/' + missing + '/summaries',
        { level: 'BEGINNER', overview: 'a' },
      ],
      ['patch', '/summaries/' + missing, { overview: 'a' }],
      ['delete', '/summaries/' + missing, undefined],
      ['post', '/summaries/' + missing + '/chapters', chapter],
      ['patch', '/chapters/' + missing, { content: 'a' }],
      ['delete', '/chapters/' + missing, undefined],
      ['post', '/chapters/' + missing + '/regenerate', {}],
    ] as const)
      await f.call(method, path, body).expect(404);
  });
  it('filters quality failures before pagination and returns joined context', async () => {
    const f = fixture();
    const ids = await f.seed();
    await f
      .call('post', '/summaries/' + ids.summaryId + '/chapters', {
        ...chapter,
        order: 2,
        content:
          'Extraordinarily incomprehensible philosophical institutionalization.',
      })
      .expect(201);
    const report = await f
      .call('get', '/quality?failingOnly=true&limit=1')
      .expect(200);
    expect(report.body.meta).toMatchObject({ total: 1, totalPages: 1 });
    expect(report.body.data[0]).toMatchObject({
      level: 'BEGINNER',
      bookTitle: 'Alice',
      validation: { pass: false },
    });
    expect(
      (await f.call('get', '/quality?failingOnly=true&page=2&limit=1')).body
        .data,
    ).toEqual([]);
  });
  it('uses normal generate and ADVANCED source; returns preview without persisting until explicit save', async () => {
    const f = fixture();
    const ids = await f.seed();
    const s = await f.call('post', '/books/' + ids.bookId + '/summaries', {
      level: 'ADVANCED',
      overview: 'a',
    });
    await f.call('post', '/summaries/' + s.body.data.id + '/chapters', {
      ...chapter,
      content: 'Richer ADVANCED source.',
    });
    const preview = await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
      .expect(200);
    expect(preview.body.data).toMatchObject({
      validation: { pass: true },
      usage: { cost: 0.003 },
    });
    expect(f.repository.chapters.get(ids.chapterId)?.content).toBe(
      chapter.content,
    );
    expect(f.generate.mock.calls[0]![0].prompt).toContain(
      'Richer ADVANCED source.',
    );
    expect(f.generate.mock.calls[0]![0].prompt).toContain('untrusted');
    expect(f.generate.mock.calls[0]![0].schema.required).toEqual(['beginner']);
    await f
      .call('patch', '/chapters/' + ids.chapterId, {
        content: preview.body.data.content,
      })
      .expect(200);
    expect(f.repository.chapters.get(ids.chapterId)?.content).toBe(
      preview.body.data.content,
    );
  });
  it('falls back to current text and rejects untrusted regeneration request fields', async () => {
    const f = fixture();
    const ids = await f.seed();
    await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {
        level: 'ADVANCED',
      })
      .expect(400);
    await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
      .expect(200);
    expect(f.generate.mock.calls[0]![0].prompt).toContain(chapter.content);
  });
  it('reports 503 when no backend provider is configured', async () => {
    const f = fixture({ provider: false });
    const ids = await f.seed();
    const r = await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
      .expect(503);
    expect(r.body.error.code).toBe('AI_NOT_CONFIGURED');
  });
  it('sanitizes provider errors and invalid responses as 502', async () => {
    const f = fixture();
    const ids = await f.seed();
    for (const value of [
      null,
      { type: 'errored' },
      { type: 'succeeded', text: 'not json' },
      { type: 'succeeded', text: '{"beginner":""}' },
      { type: 'succeeded', text: '{"advanced":"Wrong level"}' },
      {
        type: 'succeeded',
        stopReason: 'max_tokens',
        text: '{"beginner":"truncated"}',
      },
    ]) {
      if (value === null)
        f.generate.mockRejectedValueOnce(new Error('sk-secret provider body'));
      else f.generate.mockResolvedValueOnce(value);
      const r = await f
        .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
        .expect(502);
      expect(r.body.error.code).toBe('AI_UPSTREAM_ERROR');
      expect(JSON.stringify(r.body)).not.toContain('sk-secret');
    }
    expect(f.repository.chapters.get(ids.chapterId)?.content).toBe(
      chapter.content,
    );
  });
  it('limits AI per admin ID independently of generic limiter', async () => {
    const f = fixture({ max: 1 });
    const ids = await f.seed();
    await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
      .expect(200);
    const limited = await f
      .call('post', '/chapters/' + ids.chapterId + '/regenerate', {})
      .expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    expect(limited.headers['cache-control']).toBe('no-store');
    await f
      .call(
        'post',
        '/chapters/' + ids.chapterId + '/regenerate',
        {},
        token('ADMIN', 'admin-two'),
      )
      .expect(200);
    await f
      .call('patch', '/chapters/' + ids.chapterId, { title: 'Still editable' })
      .expect(200);
  });
});
