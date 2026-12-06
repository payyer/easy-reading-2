import { healthResponseSchema } from '@easyreading/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bookSearch, parseBookSearch } from '@/features/books/lib/book-search';
import { mapChapter } from '@/features/reader/lib/reading';
import { request } from '@/lib/api';
import { usePreferences } from '@/lib/preferences';
afterEach(() => vi.unstubAllGlobals());
describe('API boundary', () => {
  it('validates success and passes cancellation', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"status":"ok"}'));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    expect(await request('/health', healthResponseSchema, signal)).toEqual({
      status: 'ok',
    });
    expect(fetch).toHaveBeenCalledWith('/api/health', { signal });
  });
  it.each([404, 429, 500])('preserves HTTP status %s', async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('{"error":{"code":"NOT_FOUND","message":"Missing"}}', {
          status,
        }),
      ),
    );
    await expect(request('/bad', healthResponseSchema)).rejects.toMatchObject({
      status,
      message: 'Missing',
    });
  });
  it('rejects invalid data and invalid JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('{}'))
        .mockResolvedValueOnce(new Response('<html>')),
    );
    await expect(
      request('/health', healthResponseSchema),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    await expect(
      request('/health', healthResponseSchema),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
  it('handles network and abort separately', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetch);
    await expect(
      request('/health', healthResponseSchema),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    const controller = new AbortController();
    controller.abort();
    const error = new DOMException('Aborted', 'AbortError');
    fetch.mockRejectedValue(error);
    await expect(
      request('/health', healthResponseSchema, controller.signal),
    ).rejects.toBe(error);
  });
});
describe('URL filters', () => {
  it.each(['page=-1', 'page=oops', 'page=100001', 'page=2&page=3'])(
    'normalizes %s',
    (search) =>
      expect(parseBookSearch(new URLSearchParams(search)).page).toBe(1),
  );
  it('omits unknown and empty inputs', () => {
    const query = parseBookSearch(
      new URLSearchParams('q=+&genre=&unknown=x&limit=50'),
    );
    expect(bookSearch(query).toString()).toBe('');
    expect(query.limit).toBe(12);
  });
  it('keeps valid shareable filters', () => {
    const query = parseBookSearch(
      new URLSearchParams('page=2&q=Alice&genre=Fantasy'),
    );
    expect(bookSearch(query).toString()).toBe('page=2&q=Alice&genre=Fantasy');
  });
});
describe('chapter mapping', () => {
  const chapter = (order: number) => ({
    id: String(order),
    order,
    title: '',
    wordCount: 1,
    estimatedMinutes: 1,
    readabilityScore: 90,
  });
  it('matches order, then nearest order, then earlier tie', () => {
    const chapters = [chapter(1), chapter(3)];
    expect(mapChapter(chapters, 3)?.id).toBe('3');
    expect(mapChapter(chapters, 2)?.id).toBe('1');
    expect(mapChapter(chapters, 9)?.id).toBe('3');
    expect(mapChapter([], 1)).toBeUndefined();
  });
});
describe('reader preferences', () => {
  it('clamps size, persists and rehydrates', async () => {
    usePreferences.getState().setFontSize(99);
    expect(usePreferences.getState().fontSize).toBe(28);
    expect(
      JSON.parse(localStorage.getItem('easyreading-reader')!).state.fontSize,
    ).toBe(28);
    const saved = localStorage.getItem('easyreading-reader')!;
    usePreferences.setState({ fontSize: 20 });
    localStorage.setItem('easyreading-reader', saved);
    await usePreferences.persist.rehydrate();
    expect(usePreferences.getState().fontSize).toBe(28);
    usePreferences.getState().setFontSize(12);
    expect(usePreferences.getState().fontSize).toBe(16);
  });
});

it.each([false, true])(
  'preserves cancellation during JSON parsing (signal aborted: %s)',
  async (abortSignal) => {
    const controller = new AbortController();
    const error = abortSignal
      ? new Error('Body interrupted')
      : new DOMException('Body aborted', 'AbortError');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => {
          if (abortSignal) controller.abort();
          throw error;
        },
      }),
    );
    await expect(
      request('/health', healthResponseSchema, controller.signal),
    ).rejects.toBe(error);
  },
);
