import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  bookResponseSchema,
  booksResponseSchema,
  chapterResponseSchema,
  genresResponseSchema,
  summaryResponseSchema,
} from '@easyreading/shared';
import type { CatalogRepository } from './repositories/catalog.repository';
import { createApp } from './app';

const book = {
  slug: 'alice',
  title: 'Alice',
  author: 'Lewis Carroll',
  genre: 'Fantasy',
  description: 'A story',
  publishedYear: 1865,
  coverUrl: null,
  gutenbergId: 11,
};
const item = {
  id: 'c123456789012345678901234',
  order: 1,
  title: 'Chapter 1',
  wordCount: 100,
  readabilityScore: 85,
  estimatedMinutes: 1,
};
function fixture() {
  const repository: CatalogRepository = {
    listBooks: vi.fn().mockResolvedValue({ books: [book], total: 13 }),
    findBook: vi
      .fn()
      .mockResolvedValue({ ...book, levels: ['BEGINNER', 'ADVANCED'] }),
    findSummary: vi.fn().mockResolvedValue({
      level: 'BEGINNER',
      overview: 'Overview',
      chapters: [item],
    }),
    findChapter: vi.fn().mockResolvedValue({
      ...item,
      content: 'Chapter text',
      book: { slug: 'alice', title: 'Alice' },
      level: 'BEGINNER',
      previousChapterId: null,
      nextChapterId: null,
    }),
    listGenres: vi.fn().mockResolvedValue([{ name: 'Fantasy', bookCount: 1 }]),
  };
  return {
    repository,
    app: createApp({ repository, config: { NODE_ENV: 'test' } }),
  };
}
describe('public catalog', () => {
  it('lists books with defaults and pagination metadata', async () => {
    const { app, repository } = fixture();
    const res = await request(app).get('/api/books');
    expect(res.status).toBe(200);
    expect(booksResponseSchema.parse(res.body)).toEqual({
      data: [book],
      meta: { page: 1, limit: 12, total: 13, totalPages: 2 },
    });
    expect(repository.listBooks).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      limit: 12,
    });
  });
  it('passes normalized search/filter and requested pagination', async () => {
    const { app, repository } = fixture();
    await request(app)
      .get('/api/books')
      .query({ page: '2', limit: '5', q: '  Lewis%_\\  ', genre: ' Fantasy ' })
      .expect(200);
    expect(repository.listBooks).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      q: 'Lewis%_\\',
      genre: 'Fantasy',
    });
  });
  it('returns empty pages with totalPages zero for an empty catalog', async () => {
    const { app, repository } = fixture();
    vi.mocked(repository.listBooks).mockResolvedValue({ books: [], total: 0 });
    const res = await request(app).get('/api/books?page=2');
    expect(res.body).toEqual({
      data: [],
      meta: { page: 2, limit: 12, total: 0, totalPages: 0 },
    });
  });
  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=1e2',
    'page=100001',
    'page=abc',
    'page=',
    'limit=0',
    'limit=51',
    'limit=2.5',
    'page=1&page=2',
    'q=a&q=b',
    'genre=a&genre=b',
    'limit[]=1',
    'q[x]=a',
    'q=%00',
    'genre=%00',
    'q=%20',
    `q=${'x'.repeat(201)}`,
    `genre=${'x'.repeat(101)}`,
  ])('rejects invalid query %s', async (query) => {
    const { app, repository } = fixture();
    const res = await request(app).get(`/api/books?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].message).toEqual(expect.any(String));
    expect(repository.listBooks).not.toHaveBeenCalled();
  });
  it.each([
    ['/api/books/alice', bookResponseSchema],
    ['/api/books/alice/summaries/beginner', summaryResponseSchema],
    [`/api/chapters/${item.id}`, chapterResponseSchema],
    ['/api/genres', genresResponseSchema],
  ])('returns the shared contract for %s', async (path, schema) => {
    const { app } = fixture();
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
    expect(schema.safeParse(res.body).success).toBe(true);
    if (path.includes('summaries'))
      expect(res.body.data.chapters[0]).not.toHaveProperty('content');
  });
  it.each(['BEGINNER', 'intermediate', 'Advanced'])(
    'normalizes level %s',
    async (level) => {
      const { app, repository } = fixture();
      await request(app).get(`/api/books/alice/summaries/${level}`).expect(200);
      expect(repository.findSummary).toHaveBeenCalledWith(
        'alice',
        level.toUpperCase(),
      );
    },
  );
  it.each([
    '/api/books/Bad_slug',
    `/api/books/${'a'.repeat(201)}`,
    '/api/books/%00',
    '/api/books/alice/summaries/expert',
    '/api/books/alice/summaries/%00',
    '/api/chapters/bad-id',
    '/api/chapters/%00',
    `/api/chapters/${'c'.repeat(26)}`,
    '/api/genres?name=x',
  ])('validates %s', async (path) => {
    const res = await request(fixture().app).get(path);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
  it.each([
    ['/api/books/missing', 'findBook'],
    ['/api/books/missing/summaries/BEGINNER', 'findSummary'],
    ['/api/books/alice/summaries/ADVANCED', 'findSummary'],
    [`/api/chapters/${item.id}`, 'findChapter'],
  ] as const)('returns 404 for absent resource %s', async (path, method) => {
    const { app, repository } = fixture();
    vi.mocked(repository[method]).mockResolvedValue(null);
    const res = await request(app).get(path);
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      code: 'NOT_FOUND',
      message: expect.any(String),
    });
  });
  it('handles rejected repository promises without leaks', async () => {
    const { app, repository } = fixture();
    vi.mocked(repository.listGenres).mockRejectedValue(
      new Error('password=secret SQL connection'),
    );
    const res = await request(app).get('/api/genres');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
  });
});
describe('shared middleware and documentation', () => {
  it('documents only the response statuses applicable to each operation', async () => {
    const { app } = fixture();
    const json = await request(app).get('/api/docs.json').expect(200);
    const expectedStatuses = {
      '/api/health': ['200', '400', '413', '500'],
      '/api/books': ['200', '400', '413', '429', '500'],
      '/api/genres': ['200', '400', '413', '429', '500'],
      '/api/books/{slug}': ['200', '400', '404', '413', '429', '500'],
      '/api/books/{slug}/summaries/{level}': [
        '200',
        '400',
        '404',
        '413',
        '429',
        '500',
      ],
      '/api/chapters/{id}': ['200', '400', '404', '413', '429', '500'],
    };
    for (const [path, statuses] of Object.entries(expectedStatuses)) {
      expect(Object.keys(json.body.paths[path].get.responses).sort()).toEqual(
        statuses,
      );
    }
    // JSON parsing precedes even the health GET handler, so these remain valid.
    await request(app)
      .get('/api/health')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400);
    await request(app)
      .get('/api/health')
      .send({ content: 'x'.repeat(101 * 1024) })
      .expect(413);
  });
  it('documents the level enum while preserving case-insensitive requests', async () => {
    const { app, repository } = fixture();
    const json = await request(app).get('/api/docs.json').expect(200);
    const parameters = json.body.paths['/api/books/{slug}/summaries/{level}']
      .get.parameters as {
      name: string;
      in: string;
      required: boolean;
      description?: string;
      schema: { type: string; enum?: string[] };
    }[];
    const level = parameters.find((parameter) => parameter.name === 'level');
    expect(level).toEqual({
      name: 'level',
      in: 'path',
      required: true,
      description: 'BEGINNER, INTERMEDIATE or ADVANCED (case-insensitive)',
      schema: {
        type: 'string',
        enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      },
    });
    await request(app).get('/api/books/alice/summaries/bEgInNeR').expect(200);
    expect(repository.findSummary).toHaveBeenCalledWith('alice', 'BEGINNER');
  });
  it('rate limits using the error envelope, with health exempt', async () => {
    const app = createApp({
      repository: fixture().repository,
      config: { NODE_ENV: 'test', RATE_LIMIT_MAX: 1 },
    });
    await request(app).get('/api/genres').expect(200);
    const res = await request(app).get('/api/genres');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBeDefined();
    for (let n = 0; n < 3; n++) {
      const health = await request(app).get('/api/health').expect(200);
      expect(health.body).toEqual({ status: 'ok' });
    }
  });
  it('allows configured origins and preflight, excludes others', async () => {
    const app = createApp({
      config: {
        NODE_ENV: 'test',
        CORS_ORIGIN: ['https://reader.example', 'http://localhost:5173'],
      },
    });
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://reader.example');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://reader.example',
    );
    expect(allowed.headers.vary).toContain('Origin');
    const denied = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    const preflight = await request(app)
      .options('/api/books')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-methods']).toContain('GET');
  });
  it('serves Swagger UI and assets with scoped CSP and describes every public route', async () => {
    const { app } = fixture();
    const ui = await request(app).get('/api/docs/').expect(200);
    expect(ui.text).toContain('swagger-ui');
    expect(ui.headers['content-security-policy']).toContain(
      "script-src 'self' 'unsafe-inline'",
    );
    await request(app).get('/api/docs/swagger-ui-init.js').expect(200);
    await request(app).get('/api/docs/swagger-ui-bundle.js').expect(200);
    const json = await request(app).get('/api/docs.json').expect(200);
    expect(json.body.openapi).toMatch(/^3\.0\./);
    expect(Object.keys(json.body.paths).sort()).toEqual(
      [
        '/api/admin/books',
        '/api/admin/books/{id}',
        '/api/admin/books/{id}/summaries',
        '/api/admin/summaries/{id}',
        '/api/admin/summaries/{id}/chapters',
        '/api/admin/chapters/{id}',
        '/api/admin/chapters/{id}/regenerate',
        '/api/admin/quality',
        '/api/health',
        '/api/auth/google',
        '/api/auth/refresh',
        '/api/auth/logout',
        '/api/me',
        '/api/me/progress/{chapterId}',
        '/api/me/continue-reading',
        '/api/me/words',
        '/api/me/words/{word}',
        '/api/me/bookmarks',
        '/api/me/bookmarks/{slug}',
        '/api/books',
        '/api/books/{slug}',
        '/api/books/{slug}/summaries/{level}',
        '/api/chapters/{id}',
        '/api/genres',
      ].sort(),
    );
    for (const route of Object.values(json.body.paths) as Record<
      string,
      { responses: Record<string, unknown> }
    >[]) {
      for (const operation of Object.values(route)) {
        expect(
          operation.responses['200'] ?? operation.responses['201'],
        ).toBeDefined();
        expect(operation.responses).toHaveProperty('400');
        expect(operation.responses).toHaveProperty('500');
      }
    }
    expect(JSON.stringify(json.body)).toContain('VALIDATION_ERROR');
    const health = await request(app).get('/api/health');
    expect(health.headers['content-security-policy']).toContain(
      "script-src 'self'",
    );
    expect(health.headers['content-security-policy']).not.toMatch(
      /script-src[^;]*'unsafe-inline'/,
    );
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(health.headers['x-powered-by']).toBeUndefined();
  });
});
