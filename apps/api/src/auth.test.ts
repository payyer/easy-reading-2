import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import type { Book, Chapter } from '@easyreading/shared';
import { createApp } from './app';
import { MemoryUserRepository } from './testing/memory-user.repository';
import type { CatalogRepository } from './repositories/catalog.repository';
import { requireAuth, requireRole } from './middleware/auth';
import { AuthService } from './services/auth.service';
import { errorHandler } from './middleware/http';
import { createLogger } from './config/logger';
import { env } from './config/env';
import { ApiError } from './middleware/http';
import {
  invalidGoogleToken,
  type GoogleIdentity,
} from './services/google-verifier';
const secret = 'test-secret-'.repeat(4);
const id = 'c' + 'a'.repeat(24),
  nextId = 'c' + 'b'.repeat(24);
const book: Book = {
  slug: 'alice',
  title: 'Alice',
  author: 'Carroll',
  genre: 'Fantasy',
  description: 'Story',
  publishedYear: 1865,
  coverUrl: null,
  gutenbergId: 11,
};
const chapter: Chapter = {
  id,
  title: 'Chapter one',
  order: 1,
  content: 'Hello',
  quiz: [],
  wordCount: 1,
  readabilityScore: 90,
  estimatedMinutes: 1,
  level: 'BEGINNER',
  book: { slug: book.slug, title: book.title },
  previousChapterId: null,
  nextChapterId: nextId,
};
function fixture(limit = 100) {
  let now = new Date();
  const users = new MemoryUserRepository(
    [book],
    [chapter, { ...chapter, id: nextId, order: 2, nextChapterId: null }],
  );
  const catalog: CatalogRepository = {
    listBooks: vi.fn(),
    findBook: vi.fn(),
    findSummary: vi.fn(),
    listGenres: vi.fn(),
    findChapter: vi.fn(async (value) =>
      value === id
        ? chapter
        : value === nextId
          ? { ...chapter, id: nextId, order: 2, nextChapterId: null }
          : null,
    ),
  };
  const identities = new Map<string, GoogleIdentity>();
  const googleVerifier = {
    verify: vi.fn(async (credential: string) => {
      const identity = identities.get(credential);
      if (!identity) throw invalidGoogleToken();
      return identity;
    }),
  };
  const app = createApp({
    userRepository: users,
    repository: catalog,
    googleVerifier,
    now: () => now,
    config: {
      NODE_ENV: 'test',
      JWT_SECRET: secret,
      GOOGLE_CLIENT_ID: 'test-client',
      RATE_LIMIT_MAX: 1000,
      AUTH_RATE_LIMIT_MAX: limit,
    },
  });
  const google = (
    email = 'reader@example.com',
    sub = `google:${email.trim().toLowerCase()}`,
    name = 'Reader',
  ) => {
    const credential = `${sub}:${email}:${name}`;
    identities.set(credential, {
      sub,
      email: email.trim().toLowerCase(),
      name,
    });
    return request(app).post('/api/auth/google').send({ credential });
  };
  return {
    app,
    users,
    catalog,
    google,
    googleVerifier,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}
const cookie = (res: { headers: Record<string, unknown> }) =>
  (res.headers['set-cookie'] as string[])[0]!.split(';')[0]!;
const bearer = (res: { body: { data: { accessToken: string } } }) =>
  `Bearer ${res.body.data.accessToken}`;
describe('authentication', () => {
  it('starts a Google session and only exposes public fields', async () => {
    const f = fixture();
    const res = await f.google(' Reader@Example.COM ');
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('reader@example.com');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(res.body)).not.toContain('googleSub');
    expect(JSON.stringify(res.body)).not.toContain('google:');
    expect(JSON.stringify(res.body)).not.toContain('credential');
    expect(res.headers['set-cookie']![0]).toMatch(
      /HttpOnly; Secure; SameSite=Strict/,
    );
    expect(res.headers['set-cookie']![0]).toContain('Path=/api/auth');
    expect([...f.users.tokens.keys()]).not.toContain(cookie(res).slice(8));
    const payload = jwt.decode(res.body.data.accessToken) as jwt.JwtPayload;
    expect(payload.exp! - payload.iat!).toBe(900);
  });
  it('concurrent first Google logins for one subject both succeed with one user', async () => {
    const f = fixture();
    const results = await Promise.all([f.google(), f.google()]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(f.users.users.size).toBe(1);
    expect(f.users.tokens.size).toBe(2);
    expect(results[0]!.body.data.user.id).toBe(results[1]!.body.data.user.id);
  });
  it('never links a new subject by email', async () => {
    const f = fixture();
    await f.google();
    const conflict = await f
      .google('reader@example.com', 'other-sub')
      .expect(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
    expect(f.users.users.size).toBe(1);
  });
  it('repeat login preserves edited profile and role, updates email, and retains the old email on a collision', async () => {
    const f = fixture();
    await f.google();
    await f.users.updateUser('1', {
      displayName: 'My name',
      preferredLevel: 'ADVANCED',
    });
    f.users.users.get('1')!.role = 'ADMIN';
    const repeat = await f
      .google(
        'new@example.com',
        'google:reader@example.com',
        'Changed Google name',
      )
      .expect(200);
    expect(repeat.body.data.user).toMatchObject({
      id: '1',
      email: 'new@example.com',
      displayName: 'My name',
      preferredLevel: 'ADVANCED',
      role: 'ADMIN',
    });
    await f.google('taken@example.com');
    const collision = await f
      .google('taken@example.com', 'google:reader@example.com')
      .expect(200);
    expect(collision.body.data.user).toMatchObject({
      id: '1',
      email: 'new@example.com',
    });
  });
  it('trims and bounds the initial Google name and falls back to the email local part', async () => {
    const f = fixture();
    expect(
      (
        await f.google(
          'long@example.com',
          'long-sub',
          '  ' + 'A'.repeat(90) + '  ',
        )
      ).body.data.user,
    ).toMatchObject({ displayName: 'A'.repeat(80), role: 'USER' });
    expect(
      (await f.google('fallback@example.com', 'fallback-sub', '  ')).body.data
        .user.displayName,
    ).toBe('fallback');
  });
  it('returns generic 401 for invalid Google tokens and 503 for Google key outages', async () => {
    const f = fixture();
    const invalid = await request(f.app)
      .post('/api/auth/google')
      .send({ credential: 'invalid' })
      .expect(401);
    expect(invalid.body.error.message).toBe('Unable to verify Google sign-in');
    f.googleVerifier.verify.mockRejectedValueOnce(
      new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Google sign-in is temporarily unavailable. Please try again.',
      ),
    );
    await f.google().expect(503);
    expect(f.users.users.size).toBe(0);
  });
  it('starts without Google configuration, but sign-in reports a clear 503', async () => {
    const f = fixture();
    const app = createApp({
      userRepository: f.users,
      repository: f.catalog,
      config: { NODE_ENV: 'test', GOOGLE_CLIENT_ID: undefined },
    });
    const result = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'any.token.here' })
      .expect(503);
    expect(result.body.error.message).toBe('Google sign-in is not configured');
  });
  it('rejects Google sign-in from an untrusted Origin before verification', async () => {
    const f = fixture();
    await request(f.app)
      .post('/api/auth/google')
      .set('Origin', 'https://evil.example')
      .send({ credential: 'any.token.here' })
      .expect(403);
    expect(f.googleVerifier.verify).not.toHaveBeenCalled();
  });
  it.each([
    {},
    { credential: '' },
    { credential: 'x'.repeat(8193) },
    { credential: 'valid', role: 'ADMIN' },
    { credential: 123 },
  ])('validates the strict Google credential body', async (body) => {
    const f = fixture();
    await request(f.app).post('/api/auth/google').send(body).expect(400);
    expect(f.googleVerifier.verify).not.toHaveBeenCalled();
  });
  it('removes the old password endpoints', async () => {
    const f = fixture();
    for (const path of ['login', 'register'])
      await request(f.app).post(`/api/auth/${path}`).send({}).expect(404);
  });
  it('rotates atomically and returns non-destructive conflict during grace', async () => {
    const f = fixture();
    const registered = await f.google();
    const responses = await Promise.all(
      [0, 1].map(() =>
        request(f.app)
          .post('/api/auth/refresh')
          .set('Cookie', cookie(registered))
          .send({}),
      ),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const conflict = responses.find((r) => r.status === 409)!;
    expect(conflict.body.error.code).toBe('REFRESH_CONFLICT');
    expect(conflict.headers['set-cookie']).toBeUndefined();
    const winner = responses.find((r) => r.status === 200)!;
    expect(cookie(winner)).not.toBe(cookie(registered));
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(winner))
      .send({})
      .expect(200);
    expect([...f.users.tokens.values()].every((t) => !t.revokedAt)).toBe(true);
  });
  it('reuse outside grace revokes descendants but leaves another family valid', async () => {
    const f = fixture();
    const first = await f.google();
    const other = await f.google();
    const rotated = await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(first))
      .send({});
    f.advance(10001);
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(first))
      .send({})
      .expect(401);
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(rotated))
      .send({})
      .expect(401);
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(other))
      .send({})
      .expect(200);
  });
  it('logout via an old family token revokes the current token and clears cookie', async () => {
    const f = fixture();
    const first = await f.google();
    const rotated = await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(first))
      .send({});
    const logout = await request(f.app)
      .post('/api/auth/logout')
      .set('Cookie', cookie(first))
      .send({})
      .expect(200);
    expect(logout.headers['set-cookie']![0]).toContain(
      'Expires=Thu, 01 Jan 1970',
    );
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(rotated))
      .send({})
      .expect(401);
    await request(f.app).post('/api/auth/logout').send({}).expect(200);
  });
  it('rejects expired refresh and absent/expired/malformed/incorrect-algorithm access tokens', async () => {
    const f = fixture();
    const first = await f.google();
    f.advance(31 * 86400000);
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(first))
      .send({})
      .expect(401);
    for (const token of [
      '',
      'bad',
      jwt.sign({ sub: '1' }, secret, { expiresIn: -1 }),
      jwt.sign({ sub: '1' }, secret, { algorithm: 'HS384' }),
    ]) {
      await request(f.app)
        .get('/api/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    }
    await request(f.app)
      .get('/api/me')
      .set('Authorization', bearer(first))
      .expect(200);
  });
  it('rejects foreign origins without consuming the refresh cookie', async () => {
    const f = fixture();
    const first = await f.google();
    for (const path of ['refresh', 'logout'])
      await request(f.app)
        .post(`/api/auth/${path}`)
        .set('Origin', 'https://evil.example')
        .set('Cookie', cookie(first))
        .send({})
        .expect(403);
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookie(first))
      .send({})
      .expect(200);
  });
  it('rate limits credentials separately from refresh', async () => {
    const f = fixture(1);
    const first = await f.google();
    const blocked = await f.google('another@example.com').expect(429);
    expect(blocked.headers['cache-control']).toBe('no-store');
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie(first))
      .send({})
      .expect(200);
  });
  it('requires preview Origin to be explicitly allowlisted', async () => {
    const f = fixture();
    const first = await f.google();
    await request(f.app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:4173')
      .set('Cookie', cookie(first))
      .send({})
      .expect(403);
    const previewApp = createApp({
      userRepository: f.users,
      repository: f.catalog,
      config: {
        NODE_ENV: 'test',
        CORS_ORIGIN: ['http://localhost:5173', 'http://localhost:4173'],
      },
    });
    await request(previewApp)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:4173')
      .set('Cookie', cookie(first))
      .send({})
      .expect(200);
  });
  it('requireAuth gives 401 and requireRole gives 403 or allows ADMIN', async () => {
    const f = fixture();
    const first = await f.google();
    const auth = new AuthService(f.users, secret);
    const app = express();
    app.get('/admin', requireAuth(auth), requireRole('ADMIN'), (_req, res) =>
      res.json({ data: true }),
    );
    app.use(errorHandler(createLogger({ ...env, NODE_ENV: 'test' })));
    await request(app).get('/admin').expect(401);
    await request(app)
      .get('/admin')
      .set('Authorization', bearer(first))
      .expect(403);
    f.users.users.get('1')!.role = 'ADMIN';
    const admin = await f.google();
    await request(app)
      .get('/admin')
      .set('Authorization', bearer(admin))
      .expect(200);
  });
});
describe('scoped user features', () => {
  it('updates only safe profile fields for the authenticated user', async () => {
    const f = fixture();
    const first = await f.google(),
      second = await f.google('second@example.com');
    const res = await request(f.app)
      .patch('/api/me')
      .set('Authorization', bearer(first))
      .send({ displayName: '  New name ', preferredLevel: 'ADVANCED' })
      .expect(200);
    expect(res.body.data).toMatchObject({
      displayName: 'New name',
      preferredLevel: 'ADVANCED',
    });
    expect(res.headers['cache-control']).toBe('no-store');
    await request(f.app)
      .patch('/api/me')
      .set('Authorization', bearer(first))
      .send({ role: 'ADMIN' })
      .expect(400);
    await request(f.app)
      .patch('/api/me')
      .set('Authorization', bearer(first))
      .send({})
      .expect(400);
    expect(
      (await request(f.app).get('/api/me').set('Authorization', bearer(second)))
        .body.data.displayName,
    ).toBe('Reader');
  });
  it('saves last-write progress, isolates users and validates chapters/percent', async () => {
    const f = fixture();
    const first = await f.google(),
      second = await f.google('second@example.com');
    const put = (percent: number) =>
      request(f.app)
        .put(`/api/me/progress/${id}`)
        .set('Authorization', bearer(first))
        .send({ progressPercent: percent });
    await put(70).expect(200);
    await put(30).expect(200);
    const progress = await request(f.app)
      .get(`/api/me/progress/${id}`)
      .set('Authorization', bearer(first));
    expect(progress.body.data.progressPercent).toBe(30);
    expect(
      (
        await request(f.app)
          .get(`/api/me/progress/${id}`)
          .set('Authorization', bearer(second))
      ).body.data,
    ).toBeNull();
    await put(-1).expect(400);
    await put(101).expect(400);
    await request(f.app)
      .put(`/api/me/progress/c${'z'.repeat(24)}`)
      .set('Authorization', bearer(first))
      .send({ progressPercent: 40 })
      .expect(404);
    await request(f.app)
      .put(`/api/me/progress/${id}`)
      .set('Authorization', bearer(first))
      .send({ progressPercent: 40, userId: '2' })
      .expect(400);
  });
  it('continues latest per book, advances finished chapters and omits completed books', async () => {
    const f = fixture();
    const first = await f.google();
    const get = () =>
      request(f.app)
        .get('/api/me/continue-reading')
        .set('Authorization', bearer(first));
    await f.users.putProgress('1', id, 50);
    expect((await get()).body.data[0].chapterId).toBe(id);
    await f.users.putProgress('1', id, 99);
    expect((await get()).body.data[0]).toMatchObject({
      chapterId: nextId,
      progressPercent: 0,
    });
    await f.users.putProgress('1', nextId, 100);
    f.users.progress.get(`1:${nextId}`)!.updatedAt = '2099-01-01T00:00:00.000Z';
    expect((await get()).body.data).toEqual([]);
    expect(f.catalog.findChapter).not.toHaveBeenCalled();
  });
  it('bookmarks idempotently, isolates users, handles unknown books and removal', async () => {
    const f = fixture();
    const first = await f.google(),
      second = await f.google('second@example.com');
    for (let n = 0; n < 2; n++)
      await request(f.app)
        .put('/api/me/bookmarks/alice')
        .set('Authorization', bearer(first))
        .send({})
        .expect(200);
    expect(
      (
        await request(f.app)
          .get('/api/me/bookmarks')
          .set('Authorization', bearer(first))
      ).body.data,
    ).toEqual([book]);
    expect(
      (
        await request(f.app)
          .get('/api/me/bookmarks')
          .set('Authorization', bearer(second))
      ).body.data,
    ).toEqual([]);
    for (let n = 0; n < 2; n++)
      await request(f.app)
        .delete('/api/me/bookmarks/alice')
        .set('Authorization', bearer(first))
        .expect(200);
    await request(f.app)
      .put('/api/me/bookmarks/missing')
      .set('Authorization', bearer(first))
      .send({})
      .expect(404);
  });
});
