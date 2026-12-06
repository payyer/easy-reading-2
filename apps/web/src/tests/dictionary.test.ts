import { afterEach, expect, it, vi } from 'vitest';
import { lookupWord, normalizeWord } from '@/features/reader/lib/dictionary';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});
const entry = [
  {
    phonetic: '   ',
    meanings: [{ definitions: [{ definition: 'a test meaning' }] }],
    phonetics: [
      { text: '/test/', audio: 'http://unsafe.test/audio' },
      { audio: 'https://safe.test/audio' },
    ],
  },
];
it('normalizes punctuation, apostrophes and hyphens', () => {
  expect(normalizeWord('“Mother-in-law,”')).toBe('mother-in-law');
  expect(normalizeWord('Alice’s')).toBe("alice's");
  expect(normalizeWord('two words')).toBeUndefined();
});
it('deduplicates inflight and successful requests; encodes the word and only returns https audio', async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(async () => new Response(JSON.stringify(entry)));
  vi.stubGlobal('fetch', fetcher);
  const [a, b] = await Promise.all([
    lookupWord('CACHE-ONE'),
    lookupWord('cache-one'),
  ]);
  expect(a).toEqual(b);
  expect(a?.audio).toBe('https://safe.test/audio');
  expect(a?.phonetic).toBe('/test/');
  await lookupWord('cache-one');
  expect(fetcher).toHaveBeenCalledTimes(1);
  await lookupWord("don't");
  expect(fetcher.mock.calls[1]![0]).toContain(encodeURIComponent("don't"));
});
it('caches known 404 but retries transient and malformed responses', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response('{}', { status: 404 }))
    .mockResolvedValueOnce(new Response('{}', { status: 503 }))
    .mockResolvedValueOnce(new Response('{}'))
    .mockResolvedValueOnce(new Response(JSON.stringify(entry)));
  vi.stubGlobal('fetch', fetcher);
  expect(await lookupWord('missing-word')).toBeNull();
  expect(await lookupWord('missing-word')).toBeNull();
  await expect(lookupWord('retry-word')).rejects.toThrow();
  await expect(lookupWord('retry-word')).rejects.toThrow();
  expect(await lookupWord('retry-word')).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(4);
});
it('aborts timed out requests and permits retry', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(
    (_url, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) =>
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('Aborted', 'AbortError')),
        ),
      ),
  );
  vi.stubGlobal('fetch', fetcher);
  const promise = lookupWord('timeout-word');
  const rejected = expect(promise).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(8000);
  await rejected;
  vi.useRealTimers();
  fetcher.mockResolvedValueOnce(new Response(JSON.stringify(entry)));
  expect(await lookupWord('timeout-word')).toBeTruthy();
});
it('persists validated successful definitions across reloads but not misses or errors', async () => {
  vi.resetModules();
  localStorage.clear();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(entry))
    .mockResolvedValueOnce(new Response('{}', { status: 404 }))
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetcher);
  const first = await import('@/features/reader/lib/dictionary');
  await first.lookupWord('persisted');
  await first.lookupWord('absent');
  await expect(first.lookupWord('offline')).rejects.toThrow();
  expect(
    JSON.parse(localStorage.getItem('easyreading.dictionary.v1')!),
  ).toHaveLength(1);
  vi.resetModules();
  const reloaded = await import('@/features/reader/lib/dictionary');
  expect(await reloaded.lookupWord('persisted')).toMatchObject({
    definition: 'a test meaning',
  });
  expect(fetcher).toHaveBeenCalledTimes(3);
});
it.each([
  '{',
  '{}',
  '[["unsafe",{"definition":"x","audio":"http://unsafe.test/a"}]]',
  '[["bad",{"definition":42}]]',
])('ignores corrupt or invalid persisted cache: %s', async (value) => {
  localStorage.setItem('easyreading.dictionary.v1', value);
  vi.resetModules();
  const fetcher = vi.fn().mockResolvedValue(Response.json(entry));
  vi.stubGlobal('fetch', fetcher);
  const { lookupWord: lookup } =
    await import('@/features/reader/lib/dictionary');
  expect(await lookup('unsafe')).toMatchObject({
    audio: 'https://safe.test/audio',
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('tolerates unavailable storage and quota errors', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  vi.resetModules();
  const fetcher = vi.fn().mockResolvedValue(Response.json(entry));
  vi.stubGlobal('fetch', fetcher);
  const { lookupWord: lookup } =
    await import('@/features/reader/lib/dictionary');
  expect(await lookup('storage')).toBeTruthy();
  expect(await lookup('storage')).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('bounds persistent storage to the latest 100 successful words', async () => {
  vi.resetModules();
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() => Promise.resolve(Response.json(entry))),
  );
  const { lookupWord: lookup } =
    await import('@/features/reader/lib/dictionary');
  for (let i = 0; i < 105; i++) {
    await lookup(
      `word-${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`,
    );
  }
  const saved = JSON.parse(localStorage.getItem('easyreading.dictionary.v1')!);
  expect(saved).toHaveLength(100);
  expect(saved[0][0]).toBe('word-af');
});
