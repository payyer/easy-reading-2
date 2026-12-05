import request from 'supertest';
import jwt from 'jsonwebtoken';
import { expect, it, vi } from 'vitest';
import { createApp } from './app';
import { MemoryUserRepository } from './testing/memory-user.repository';
import type { CatalogRepository } from './repositories/catalog.repository';
const chapterId = 'c' + 'a'.repeat(24);
const quiz = Array.from({ length: 3 }, () => ({
  question: 'Who?',
  options: ['Alice', 'Bob', 'Cat', 'Dog'],
  answer: 0,
}));
const chapter = {
  id: chapterId,
  order: 1,
  title: 'Hello',
  content: 'Alice reads.',
  quiz,
  wordCount: 2,
  estimatedMinutes: 1,
  readabilityScore: 90,
  level: 'BEGINNER' as const,
  book: { slug: 'alice', title: 'Alice' },
  previousChapterId: null,
  nextChapterId: null,
};
const secret = 'learning-test-secret'.repeat(3);
function fixture() {
  const users = new MemoryUserRepository();
  const catalog: CatalogRepository = {
    findChapter: vi.fn(async (id) => (id === chapterId ? chapter : null)),
    findBook: vi.fn(),
    findSummary: vi.fn(),
    listGenres: vi.fn(),
    listBooks: vi.fn(),
  };
  const app = createApp({
    userRepository: users,
    repository: catalog,
    config: { NODE_ENV: 'test', JWT_SECRET: secret, RATE_LIMIT_MAX: 1000 },
  });
  const auth = (id: string) =>
    `Bearer ${jwt.sign({ sub: id, role: 'USER' }, secret, { algorithm: 'HS256', expiresIn: '15m', issuer: 'easyreading', audience: 'easyreading-web' })}`;
  return { app, users, catalog, auth };
}
it('requires auth, normalizes and upserts without resetting mastery; isolates subjects and deletes idempotently', async () => {
  const { app, auth } = fixture();
  const input = {
    word: 'Alice',
    definition: 'a name',
    contextSentence: 'Alice reads.',
    chapterId,
  };
  expect((await request(app).get('/api/me/words')).status).toBe(401);
  const send = () =>
    request(app)
      .put('/api/me/words')
      .set('Authorization', auth('one'))
      .send(input);
  expect((await send()).body.data).toMatchObject({
    word: 'alice',
    mastered: false,
  });
  expect(
    (
      await request(app)
        .patch('/api/me/words/alice')
        .set('Authorization', auth('two'))
        .send({ mastered: true })
    ).status,
  ).toBe(404);
  expect(
    (
      await request(app)
        .patch('/api/me/words/alice')
        .set('Authorization', auth('one'))
        .send({ mastered: true })
    ).body.data.mastered,
  ).toBe(true);
  expect((await send()).body.data.mastered).toBe(true);
  expect(
    (await request(app).get('/api/me/words').set('Authorization', auth('one')))
      .body.data,
  ).toHaveLength(1);
  expect(
    (await request(app).get('/api/me/words').set('Authorization', auth('two')))
      .body.data,
  ).toEqual([]);
  await request(app)
    .delete('/api/me/words/alice')
    .set('Authorization', auth('two'));
  expect(
    (await request(app).get('/api/me/words').set('Authorization', auth('one')))
      .body.data,
  ).toHaveLength(1);
  for (let i = 0; i < 2; i++)
    expect(
      (
        await request(app)
          .delete('/api/me/words/alice')
          .set('Authorization', auth('one'))
      ).status,
    ).toBe(200);
});
it('validates strict input, bounds, unknown chapters; accepts null chapter and paginates all words', async () => {
  const { app, users, auth } = fixture();
  const input = {
    word: 'hello',
    definition: 'greeting',
    contextSentence: 'Hello!',
    chapterId: null,
  };
  for (const patch of [
    { userId: 'two' },
    { word: 'two words' },
    { word: 'a'.repeat(101) },
    { definition: 'x'.repeat(4001) },
    { contextSentence: '' },
    { chapterId: 'bad' },
  ])
    expect(
      (
        await request(app)
          .put('/api/me/words')
          .set('Authorization', auth('one'))
          .send({ ...input, ...patch })
      ).status,
    ).toBe(400);
  expect(
    (
      await request(app)
        .put('/api/me/words')
        .set('Authorization', auth('one'))
        .send({ ...input, chapterId: 'c' + 'b'.repeat(24) })
    ).status,
  ).toBe(404);
  expect(
    (
      await request(app)
        .put('/api/me/words')
        .set('Authorization', auth('one'))
        .send(input)
    ).body.data.chapterId,
  ).toBeNull();
  for (let i = 0; i < 101; i++)
    await users.saveWord('one', {
      ...input,
      word:
        'word-' +
        String.fromCharCode(97 + Math.floor(i / 26)) +
        String.fromCharCode(97 + (i % 26)),
    });
  const first = await request(app)
    .get('/api/me/words')
    .set('Authorization', auth('one'));
  expect(first.body.data).toHaveLength(100);
  expect(first.headers['cache-control']).toBe('no-store');
  const second = await request(app)
    .get('/api/me/words')
    .query({ after: first.body.next })
    .set('Authorization', auth('one'));
  expect(second.body.data).toHaveLength(2);
  expect(second.body.next).toBeNull();
  expect(
    (
      await request(app)
        .patch('/api/me/words/hello')
        .set('Authorization', auth('one'))
        .send({ mastered: 'yes' })
    ).status,
  ).toBe(400);
});
it('exposes valid quiz and safely drops malformed legacy JSON', async () => {
  const { app, catalog } = fixture();
  expect(
    (await request(app).get(`/api/chapters/${chapterId}`)).body.data.quiz,
  ).toEqual(quiz);
  vi.mocked(catalog.findChapter).mockResolvedValueOnce({
    ...chapter,
    quiz: { bad: true } as never,
  });
  expect(
    (await request(app).get(`/api/chapters/${chapterId}`)).body.data.quiz,
  ).toEqual([]);
});
