import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import {
  APIError,
  APIConnectionError,
  APIConnectionTimeoutError,
} from '@anthropic-ai/sdk';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanGutenberg, download } from './gutenberg';
import { splitChapters } from './splitter';
import {
  loadLexicon,
  roots,
  sentences,
  validate,
  validateOverviews,
  type Lexicon,
} from './validator';
import { contentHash, cached } from './cache';
import { submit } from './submit';
import { collect, collectAll } from './collect';
import {
  importBook,
  type ImportDatabase,
  type ImportTransaction,
} from './import';
import { atomic, locked, readJob } from './state';
import { outputSchema, levels, type Book, type Output } from './schemas';
import type { LLMProvider, LLMRequest, LLMResult } from './providers/types';
import { ROOT, books, cliError } from './runtime';
import { artifactPath } from './artifacts';
import { safeErrorMessage } from './providers/errors';

const good: Output = {
  beginner: 'The cat sat by the door. It saw a dog and ran home.',
  intermediate:
    'The children walked into the garden where their mother waited with a basket.',
  advanced:
    'The extraordinary transformation fundamentally undermined established assumptions concerning identity, revealing the psychological instability underlying apparently coherent social relationships and conventional interpretations of personal experience.',
  keyVocabulary: [{ word: 'cat', definition: 'a small animal' }],
  quiz: Array.from({ length: 3 }, () => ({
    question: 'Who ran?',
    options: ['cat', 'bird', 'fish', 'fox'],
    answer: 0,
  })),
};
const lex: Lexicon = {
  beginner: new Set(
    'the cat sit by door it see a dog and run home be can not child play have do'.split(
      ' ',
    ),
  ),
  intermediate: new Set(
    'the child walk into garden where their mother wait with a basket cat sit by door it see dog and run home be can not play have do'.split(
      ' ',
    ),
  ),
};
const book: Book = {
  slug: 'test-book',
  gutenbergId: 11,
  title: 'Test',
  author: 'Author',
  publishedYear: 1865,
  genre: 'Fantasy',
  description: 'Test book',
  coverUrl: 'https://covers.openlibrary.org/b/id/1-L.jpg',
  chapterRegex: '^CHAPTER [IVX]+$',
  expectedChapters: 2,
  characters: ['Alice: child'],
  overviews: {
    beginner: good.beginner,
    intermediate: good.intermediate,
    advanced: good.advanced,
  },
};
const source = 'CHAPTER I\nFirst source text.\nCHAPTER II\nSecond source text.';
class Fake implements LLMProvider {
  readonly name = 'fake';
  batches = new Map<string, LLMRequest[]>();
  calls = 0;
  ended = true;
  crashAfterCreate = false;
  interruptAfter = Infinity;
  output: (r: LLMRequest) => Partial<LLMResult> = (r) => ({
    text: JSON.stringify(
      r.schema.properties && Object.keys(r.schema.properties).length === 1
        ? {
            [Object.keys(r.schema.properties)[0]!]:
              good[Object.keys(r.schema.properties)[0]! as keyof Output],
          }
        : good,
    ),
  });
  async submitBatch(requests: LLMRequest[]) {
    const id = `batch${++this.calls}`;
    this.batches.set(id, requests);
    if (this.crashAfterCreate) throw new Error('simulated lost response');
    return id;
  }
  async getBatchStatus() {
    return { ended: this.ended, progress: { processing: this.ended ? 0 : 2 } };
  }
  async *getBatchResults(id: string): AsyncIterable<LLMResult> {
    let emitted = 0;
    for (const r of [...this.batches.get(id)!].reverse()) {
      if (emitted++ >= this.interruptAfter)
        throw new Error('simulated stream interruption');
      yield {
        id: r.id,
        type: 'succeeded',
        stopReason: 'end_turn',
        usage: {
          input: 100,
          output: 200,
          cacheRead: 10,
          cacheWrite: 20,
          cost: 0.001,
        },
        ...this.output(r),
      };
    }
  }
  async generate(r: LLMRequest): Promise<LLMResult> {
    return {
      id: r.id,
      type: 'succeeded',
      text: JSON.stringify(good),
      stopReason: 'end_turn',
    };
  }
}
function memoryDb() {
  const books = new Map<string, { id: string }>();
  const summaries = new Map<string, { id: string; overview: string }>();
  const chapters = new Map<string, Record<string, unknown>>();
  let serial = 0;
  const tx: ImportTransaction = {
    book: {
      async upsert(a) {
        const b = books.get(a.where.slug) ?? { id: `b${++serial}` };
        books.set(a.where.slug, b);
        return b;
      },
    },
    summary: {
      async upsert(a) {
        const key = JSON.stringify(a.where);
        const s = {
          ...(summaries.get(key) ?? { id: `s${++serial}` }),
          overview: a.update.overview,
        };
        summaries.set(key, s);
        return s;
      },
    },
    chapter: {
      async upsert(a) {
        const key = JSON.stringify(a.where);
        const old = chapters.get(key);
        chapters.set(key, {
          ...a.create,
          ...old,
          ...a.update,
          id: old?.id ?? `c${++serial}`,
        });
      },
      async findMany() {
        return [];
      },
      async deleteMany() {
        return {};
      },
    },
  };
  const database: ImportDatabase = {
    async $transaction(action) {
      return action(tx);
    },
  };
  return { database, books, summaries, chapters, tx };
}
let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'easyreading-pipeline-'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'table').mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await rm(root, { recursive: true, force: true });
});
describe('offline content pipeline', () => {
  it('does not consume repair rounds on a definitive rejected repair batch', async () => {
    const fake = new Fake();
    fake.output = () => ({
      text: JSON.stringify({ ...good, beginner: 'melancholy melancholy.' }),
    });
    await submit(root, book, fake, 'model', source, lex);
    vi.spyOn(fake, 'submitBatch').mockRejectedValueOnce(
      APIError.generate(
        413,
        { error: { type: 'invalid_request_error', message: 'Too large' } },
        undefined,
        new Headers(),
      ),
    );
    await expect(
      collect(root, book.slug, fake, 'model', lex),
    ).rejects.toMatchObject({ status: 413 });
    const rejected = await readJob(root, book.slug);
    expect(rejected.batches).toHaveLength(1);
    expect(rejected.chapters[0]!.repairs.beginner).toBe(0);
    await collect(root, book.slug, fake, 'model', lex);
    expect((await readJob(root, book.slug)).chapters[0]!.repairs.beginner).toBe(
      1,
    );
    fake.output = () => ({ text: JSON.stringify({ beginner: good.beginner }) });
    expect(await collect(root, book.slug, fake, 'model', lex)).toBe(false);
  });
  it('upgrades legacy job overviews without changing batch IDs or accounting', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    const path = join(root, 'jobs', book.slug + '.json');
    const legacy = JSON.parse(await readFile(path, 'utf8'));
    delete legacy.book.overviews;
    legacy.chapters.forEach(
      (c: Record<string, unknown>) => delete c.handEdited,
    );
    await atomic(path, legacy);
    await atomic(join(root, 'books.config.json'), [book]);
    const recovered = await readJob(root, book.slug);
    expect(recovered.book.overviews).toEqual(book.overviews);
    expect(recovered.batches).toEqual(legacy.batches);
    expect(recovered.usage).toEqual(legacy.usage);
  });
  it('refuses invalid overviews on import even when chapters are hand-fixed', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const path = join(root, 'content', book.slug, 'report.json');
    const report = JSON.parse(await readFile(path, 'utf8'));
    report.book.overviews.beginner = 'melancholy melancholy.';
    await atomic(path, report);
    const db = memoryDb();
    await expect(
      importBook(root, book.slug, db.database, true, lex),
    ).rejects.toThrow('beginner overview');
    expect(db.books.size).toBe(0);
  });
  it('routes root commands to package scripts explicitly and keeps example DB credentials aligned', async () => {
    const pkg = JSON.parse(
      await readFile(join(ROOT, '../../package.json'), 'utf8'),
    );
    for (const command of ['submit', 'collect', 'import'])
      expect(pkg.scripts[`content:${command}`]).toBe(
        `pnpm --filter @easyreading/content-pipeline run ${command}`,
      );
    const example = await readFile(join(ROOT, '.env.example'), 'utf8');
    expect(example.match(/^DATABASE_URL=.*$/m)?.[0]).toBe(
      (await readFile(join(ROOT, '../../apps/api/.env.example'), 'utf8')).match(
        /^DATABASE_URL=.*$/m,
      )?.[0],
    );
    const readme = await readFile(join(ROOT, '../../README.md'), 'utf8');
    expect(readme).not.toMatch(
      /1\?1000|12\?18|60\?80|1\?64|\uFFFD|os\.userInfo|no spend limit was changed|2026-12-04/i,
    );
  });
  it('validates all five hand-written book overviews against the real NGSL and CEFR thresholds', async () => {
    const real = await loadLexicon(ROOT);
    const results = (await books()).flatMap((configured) =>
      levels.map((level) => ({
        book: configured.slug,
        level,
        reasons: validate(
          configured.overviews[level],
          level,
          real,
          configured.characters.map((c) => c.split(':')[0]!),
        ).reasons,
      })),
    );
    expect(results.filter((r) => r.reasons.length)).toEqual([]);
  });
  it('imports only short configured overviews, including on repeated imports', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const db = memoryDb();
    await importBook(root, book.slug, db.database, false, lex);
    await importBook(root, book.slug, db.database, false, lex);
    expect([...db.summaries.values()].map((s) => s.overview)).toEqual(
      levels.map((l) => book.overviews[l]),
    );
    for (const s of db.summaries.values())
      expect(s.overview).not.toContain('\n\n');
    expect(() =>
      validateOverviews(
        {
          ...book,
          overviews: { ...book.overviews, beginner: 'melancholy melancholy.' },
        },
        lex,
      ),
    ).toThrow('beginner overview');
    const rejected = new Fake();
    await expect(
      submit(
        root,
        {
          ...book,
          slug: 'invalid-overview',
          overviews: { ...book.overviews, beginner: 'melancholy melancholy.' },
        },
        rejected,
        'model',
        source,
        lex,
      ),
    ).rejects.toThrow('beginner overview');
    expect(rejected.calls).toBe(0);
  });
  it('preserves hand edits byte-for-byte across submit/collect reruns and collecting all jobs', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const other = { ...book, slug: 'other-book' };
    await submit(root, other, fake, 'model', source, lex);
    const path = artifactPath(root, book.slug, 1);
    const original = JSON.parse(await readFile(path, 'utf8'));
    const edited = {
      ...original,
      beginner: good.beginner.replace('cat', 'dog'),
      title: 'An editorial title',
      keyVocabulary: [{ word: 'dog', definition: 'an animal that barks' }],
    };
    const bytes = JSON.stringify(edited, null, 4) + '\n';
    await writeFile(path, bytes);
    await collectAll(root, fake, 'model', {}, lex);
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    expect(await readFile(path, 'utf8')).toBe(bytes);
    const job = await readJob(root, book.slug);
    expect(job.chapters[0]!.handEdited).toBe(true);
    expect(job.chapters[0]!.values.beginner).toBe(edited.beginner);
    expect(await cached(root, job.chapters[0]!.hash)).toMatchObject({
      beginner: edited.beginner,
      keyVocabulary: edited.keyVocabulary,
    });
    const report = JSON.parse(
      await readFile(join(root, 'content', book.slug, 'report.json'), 'utf8'),
    );
    expect(report.handEdited).toBe(true);
    expect(
      report.rows.find(
        (r: { chapter: number; level: string }) =>
          r.chapter === 1 && r.level === 'beginner',
      ),
    ).toMatchObject({ pass: true, handEdited: true });
    const db = memoryDb();
    await expect(
      importBook(root, book.slug, db.database, false, lex),
    ).rejects.toThrow('needs_review');
    await importBook(root, book.slug, db.database, true, lex);
  });
  it('invalidates stale cache for a failing edit and preserves that edit through late batch results', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const path = artifactPath(root, book.slug, 1);
    const edited = {
      ...JSON.parse(await readFile(path, 'utf8')),
      beginner: 'melancholy melancholy.',
    };
    await writeFile(path, JSON.stringify(edited));
    const job = await readJob(root, book.slug);
    job.batches[0]!.requests.forEach((r) => (r.processed = false));
    await atomic(join(root, 'jobs', book.slug + '.json'), job);
    await collect(root, book.slug, fake, 'model', lex);
    expect(await cached(root, job.chapters[0]!.hash)).toBeUndefined();
    expect(JSON.parse(await readFile(path, 'utf8')).beginner).toBe(
      edited.beginner,
    );
    expect(fake.calls).toBe(1);
    const report = JSON.parse(
      await readFile(join(root, 'content', book.slug, 'report.json'), 'utf8'),
    );
    expect(report.status).toBe('needs_review');
    expect(report.rows[0].pass).toBe(false);
  });
  it('protects legacy files without digests and refuses malformed edits without replacing them', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const path = artifactPath(root, book.slug, 1);
    const old = JSON.parse(await readFile(path, 'utf8'));
    delete old.generatedDigest;
    old.beginner = good.beginner.replace('cat', 'dog');
    const legacy = JSON.stringify(old);
    await writeFile(path, legacy);
    await collect(root, book.slug, fake, 'model', lex);
    expect(await readFile(path, 'utf8')).toBe(legacy);
    await writeFile(path, '{broken json');
    await expect(collect(root, book.slug, fake, 'model', lex)).rejects.toThrow(
      'preserved on disk',
    );
    expect(await readFile(path, 'utf8')).toBe('{broken json');
  });
  it.each([400, 401, 403, 413, 422, 429])(
    'clears definitive HTTP %i rejection and permits a later submit',
    async (status) => {
      const fake = new Fake();
      const send = vi.spyOn(fake, 'submitBatch').mockRejectedValueOnce(
        APIError.generate(
          status,
          {
            error: {
              type: 'invalid_request_error',
              message: 'Request rejected',
            },
          },
          undefined,
          new Headers(),
        ),
      );
      await expect(
        submit(root, book, fake, 'model', source, lex),
      ).rejects.toMatchObject({ status });
      expect((await readJob(root, book.slug)).batches).toHaveLength(0);
      await submit(root, book, fake, 'model', source, lex);
      expect(send).toHaveBeenCalledTimes(2);
      expect((await readJob(root, book.slug)).batches[0]!.id).toBe('batch1');
    },
  );
  it.each([408, 409, 499, 500, 503])(
    'keeps an ambiguous HTTP %i intent and never repeats it automatically',
    async (status) => {
      const fake = new Fake();
      const send = vi
        .spyOn(fake, 'submitBatch')
        .mockRejectedValue(
          APIError.generate(
            status,
            { error: { type: 'api_error', message: 'Uncertain' } },
            undefined,
            new Headers(),
          ),
        );
      await expect(
        submit(root, book, fake, 'model', source, lex),
      ).rejects.toMatchObject({ status });
      await expect(
        submit(root, book, fake, 'model', source, lex),
      ).rejects.toThrow('Uncertain');
      expect(send).toHaveBeenCalledTimes(1);
      expect((await readJob(root, book.slug)).batches[0]!.id).toBeUndefined();
    },
  );
  it.each([new APIConnectionError({}), new APIConnectionTimeoutError({})])(
    'preserves an intent on a connection failure: %s',
    async (error) => {
      const fake = new Fake();
      const send = vi.spyOn(fake, 'submitBatch').mockRejectedValue(error);
      await expect(submit(root, book, fake, 'model', source, lex)).rejects.toBe(
        error,
      );
      await expect(
        submit(root, book, fake, 'model', source, lex),
      ).rejects.toThrow('Uncertain');
      expect(send).toHaveBeenCalledTimes(1);
    },
  );
  it('prints useful SDK error class/status/message while redacting credentials and ignoring headers', () => {
    const error = APIError.generate(
      400,
      {
        error: {
          type: 'invalid_request_error',
          message:
            'Unsupported schema; x-api-key: sk-ant-fabricated-test-secret',
        },
      },
      undefined,
      new Headers({ 'x-api-key': 'header-secret' }),
    );
    const message = safeErrorMessage(error);
    expect(message).toContain('BadRequestError HTTP 400: Unsupported schema');
    expect(message).not.toContain('fabricated-test-secret');
    expect(message).not.toContain('header-secret');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const previous = process.exitCode;
    try {
      cliError(error);
      expect(log).toHaveBeenCalledWith(message);
    } finally {
      process.exitCode = previous;
    }
  });
  it('downloads once, caches atomically, and never caches HTTP errors', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response('*** START OF BOOK ***\nBody\n*** END OF BOOK ***'),
      );
    vi.stubGlobal('fetch', fetcher);
    expect(await download(root, 11)).toBe('Body');
    expect(await download(root, 11)).toBe('Body');
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValue(new Response('Maintenance', { status: 503 }));
    await expect(download(root, 12)).rejects.toThrow('HTTP 503');
    await expect(readFile(join(root, 'cache', '12.txt'))).rejects.toMatchObject(
      { code: 'ENOENT' },
    );
  });
  it('maps different chapter outputs by ID rather than arrival order', async () => {
    const fake = new Fake();
    fake.output = (r) => ({
      text: JSON.stringify({
        ...good,
        beginner: r.id.startsWith('ch1_')
          ? good.beginner.replace('cat', 'dog')
          : good.beginner,
      }),
    });
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const job = await readJob(root, book.slug);
    expect(job.chapters[0]!.values.beginner).toContain('The dog');
    expect(job.chapters[1]!.values.beginner).toContain('The cat');
  });
  it('keeps passing levels during repair and aggregates failed-validation usage', async () => {
    const fake = new Fake();
    fake.output = () => ({
      text: JSON.stringify({ ...good, beginner: 'melancholy melancholy.' }),
    });
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const partial = JSON.parse(
      await readFile(join(root, 'content', book.slug, 'ch01.json'), 'utf8'),
    );
    expect(partial.intermediate).toBe(good.intermediate);
    expect(partial.status).toBe('pending');
    fake.output = () => ({ text: JSON.stringify({ beginner: good.beginner }) });
    expect(await collect(root, book.slug, fake, 'model', lex)).toBe(false);
    const report = JSON.parse(
      await readFile(join(root, 'content', book.slug, 'report.json'), 'utf8'),
    );
    expect(report.usage).toEqual({
      input: 400,
      output: 800,
      cacheRead: 40,
      cacheWrite: 80,
      cost: 0.004,
    });
    expect(report.status).toBe('passed');
  });
  it('cleans only the Gutenberg body and rejects missing/reversed markers', () => {
    expect(
      cleanGutenberg(
        '\uFEFFheader\r\n*** START OF THE BOOK ***\r\nHello\r\n*** END OF THE BOOK ***\r\nlicense',
      ),
    ).toBe('Hello');
    expect(() => cleanGutenberg('no markers')).toThrow('boundaries');
    expect(() =>
      cleanGutenberg('*** END OF X ***\n*** START OF X ***'),
    ).toThrow('boundaries');
  });
  it('splits chapters and long parts into stable, unique sequential orders; rejects TOCs', () => {
    const parts = splitChapters(source, book.chapterRegex, 2, 2);
    expect(parts.map((c) => [c.order, c.sourceChapter, c.part])).toEqual([
      [1, 1, 1],
      [2, 1, 2],
      [3, 2, 1],
      [4, 2, 2],
    ]);
    expect(parts).toEqual(splitChapters(source, book.chapterRegex, 2, 2));
    expect(() =>
      splitChapters('CHAPTER I\nCHAPTER II\n' + source, book.chapterRegex, 2),
    ).toThrow('count 4');
  });
  it('applies every CEFR threshold, lemmatizes and handles punctuation and names', () => {
    for (const level of levels)
      expect(validate(good[level], level, lex).reasons).toEqual([]);
    expect(
      sentences('Mr. Smith said, “Go home!” Mrs. Smith went.'),
    ).toHaveLength(2);
    expect(roots('children')).toContain('child');
    expect(roots('went')).toContain('go');
    expect(roots("doesn't")).toContain('do');
    expect(roots('her')).toContain('she');
    expect(roots('feelings')).toContain('feel');
    expect(
      validate('Alice’s cats play.', 'beginner', lex, ['Alice']).offListRatio,
    ).toBe(0);
    expect(
      validate("Alice's cats can't play well-known games.", 'beginner', lex, [
        'Alice',
      ]).reasons.join(' '),
    ).toContain('Off-list');
    expect(
      validate('melancholy melancholy.', 'beginner', lex).offListRatio,
    ).toBe(1);
    expect(validate('', 'advanced', lex).pass).toBe(false);
  });
  it('loads the authentic 2809-word ranked NGSL and its supplementary words', async () => {
    const real = await loadLexicon(ROOT);
    expect(real.beginner.size).toBe(1000);
    expect(real.intermediate.size).toBeGreaterThanOrEqual(2809);
    expect(real.intermediate.has('monday')).toBe(true);
    expect(real.beginner.has('the')).toBe(true);
  });
  it('hashes content, version and model independently', () => {
    const hash = contentHash('x', '1', 'm');
    expect(hash).toBe(contentHash('x', '1', 'm'));
    expect(
      new Set([
        hash,
        contentHash('y', '1', 'm'),
        contentHash('x', '2', 'm'),
        contentHash('x', '1', 'n'),
      ]).size,
    ).toBe(4);
  });
  it('runs submit → collect → import, maps reversed results, resumes and preserves IDs on reimport', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    await submit(root, book, fake, 'model', source, lex);
    expect(fake.calls).toBe(1);
    const job = await readJob(root, book.slug);
    expect(job.batches[0]!.id).toBe('batch1');
    expect(
      job.batches[0]!.requests.every((r) => /^[\w-]{1,64}$/.test(r.id)),
    ).toBe(true);
    fake.ended = false;
    expect(await collect(root, book.slug, fake, 'model', lex)).toBe(true);
    expect(fake.calls).toBe(1);
    fake.ended = true;
    expect(await collect(root, book.slug, fake, 'model', lex)).toBe(false);
    const db = memoryDb();
    await importBook(root, book.slug, db.database, false, lex);
    const ids = [...db.chapters.values()].map((c) => c.id);
    await importBook(root, book.slug, db.database, false, lex);
    expect([...db.chapters.values()].map((c) => c.id)).toEqual(ids);
    expect(db.books.size).toBe(1);
    expect(db.summaries.size).toBe(3);
    expect(db.chapters.size).toBe(6);
    for (const chapter of db.chapters.values())
      expect(chapter.quiz).toEqual(good.quiz);
    await collect(root, book.slug, fake, 'model', lex);
    expect((await readJob(root, book.slug)).usage).toHaveLength(2);
    expect(fake.calls).toBe(1);
    expect(await cached(root, job.chapters[0]!.hash)).toEqual(good);
    // Rebuild from cached valid results after a job archive: no second paid submission.
    await rm(join(root, 'jobs', book.slug + '.json'));
    await submit(root, book, fake, 'model', source, lex);
    expect(fake.calls).toBe(1);
  });
  it('persists per-result progress across a collect crash without counting usage twice', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    fake.interruptAfter = 1;
    await expect(collect(root, book.slug, fake, 'model', lex)).rejects.toThrow(
      'interruption',
    );
    expect((await readJob(root, book.slug)).usage).toHaveLength(1);
    fake.interruptAfter = Infinity;
    await collect(root, book.slug, fake, 'model', lex);
    expect((await readJob(root, book.slug)).usage).toHaveLength(2);
    expect(fake.calls).toBe(1);
  });
  it('blocks ambiguous submissions and recovers by attaching the created batch ID', async () => {
    const fake = new Fake();
    fake.crashAfterCreate = true;
    await expect(
      submit(root, book, fake, 'model', source, lex),
    ).rejects.toThrow('lost response');
    await expect(
      submit(root, book, fake, 'model', source, lex),
    ).rejects.toThrow('Uncertain');
    expect(fake.calls).toBe(1);
    fake.crashAfterCreate = false;
    await collect(root, book.slug, fake, 'model', lex, 'batch1');
    expect(fake.calls).toBe(1);
  });
  it('repairs only failing levels with concrete errors and stops at two repair rounds', async () => {
    const fake = new Fake();
    fake.output = () => ({
      text: JSON.stringify({
        ...good,
        beginner: 'melancholy melancholy melancholy.',
      }),
    });
    await submit(root, book, fake, 'model', source, lex);
    await collect(root, book.slug, fake, 'model', lex);
    const repairs = fake.batches.get('batch2')!;
    expect(repairs).toHaveLength(2);
    expect(
      repairs.every(
        (r) => Object.keys(r.schema.properties as object).join() === 'beginner',
      ),
    ).toBe(true);
    expect(repairs[0]!.prompt).toContain('Off-list');
    for (let i = 0; i < 2; i++)
      await collect(root, book.slug, fake, 'model', lex);
    const job = await readJob(root, book.slug);
    expect(job.chapters.every((c) => c.needsReview)).toBe(true);
    expect(job.chapters[0]!.values.intermediate).toBe(good.intermediate);
    expect(fake.calls).toBe(3);
    expect(job.usage).toHaveLength(6);
    const db = memoryDb();
    await expect(
      importBook(root, book.slug, db.database, false, lex),
    ).rejects.toThrow('needs_review');
    await importBook(root, book.slug, db.database, true, lex);
    expect(db.chapters.size).toBe(6);
    for (const chapter of db.chapters.values())
      expect(chapter.quiz).toEqual(good.quiz);
  });
  it.each([
    'errored',
    'expired',
    'canceled',
    'invalid-json',
    'max_tokens',
    'refusal',
  ])('bounds %s retries and records usage', async (mode) => {
    const fake = new Fake();
    fake.output = () =>
      mode === 'invalid-json'
        ? { text: 'not json' }
        : mode === 'max_tokens' || mode === 'refusal'
          ? { stopReason: mode }
          : { type: mode as 'errored' | 'expired' | 'canceled' };
    await submit(root, book, fake, 'model', source, lex);
    for (let i = 0; i < 3; i++)
      await collect(root, book.slug, fake, 'model', lex);
    expect(fake.calls).toBe(3);
    expect(
      (await readJob(root, book.slug)).chapters.every((c) => c.needsReview),
    ).toBe(true);
  });
  it('refuses incomplete hand-fixed content and stale referenced chapters', async () => {
    const fake = new Fake();
    await submit(root, book, fake, 'model', source, lex);
    const db = memoryDb();
    await expect(
      importBook(root, book.slug, db.database, true, lex),
    ).rejects.toThrow();
    await collect(root, book.slug, fake, 'model', lex);
    db.tx.chapter.findMany = async () => [
      { id: 'old', _count: { readingProgress: 1, savedWords: 0 } },
    ];
    await expect(
      importBook(root, book.slug, db.database, false, lex),
    ).rejects.toThrow('user references');
  });
  it('guards concurrent operations and rejects path traversal', async () => {
    await locked(root, async () => {
      await expect(locked(root, async () => {})).rejects.toThrow('locked');
    });
    await expect(readJob(root, '../oops')).rejects.toThrow();
    await atomic(join(root, 'test.json'), { okay: true });
    expect(JSON.parse(await readFile(join(root, 'test.json'), 'utf8'))).toEqual(
      { okay: true },
    );
  });
});

it('requires 3-5 shared quiz questions, four nonempty choices and an answer index', () => {
  for (const quiz of [
    [],
    good.quiz.slice(0, 2),
    Array(6).fill(good.quiz[0]),
    [{ ...good.quiz[0], options: ['a', 'b', 'c'] }, ...good.quiz.slice(1)],
    [{ ...good.quiz[0], answer: 4 }, ...good.quiz.slice(1)],
  ])
    expect(outputSchema.safeParse({ ...good, quiz }).success).toBe(false);
  expect(outputSchema.safeParse(good).success).toBe(true);
});
