import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  articlePercent,
  useReadingProgress,
} from '@/features/reader/hooks/use-reading-progress';
import { useSession } from '@/lib/session';
const user = {
  id: 'reader',
  email: 'reader@example.com',
  displayName: 'Reader',
  role: 'USER' as const,
  preferredLevel: 'BEGINNER' as const,
};
const response = (data: unknown) => new Response(JSON.stringify({ data }));
function Harness({ id = 'chapter-one' }: { id?: string }) {
  const ref = useRef<HTMLElement>(null);
  const progress = useReadingProgress(id, ref);
  return (
    <>
      <article ref={ref}>Chapter</article>
      <p role="alert">{progress.error}</p>
    </>
  );
}
function setup(id = 'chapter-one') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Harness key={id} id={id} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  useSession.setState({
    user,
    accessToken: 'access',
    status: 'ready',
    error: null,
  });
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    writable: true,
    value: 0,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 800,
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({
      top: 200 - window.scrollY,
      height: 2000,
      bottom: 2200 - window.scrollY,
      left: 0,
      right: 600,
      width: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }),
  );
  vi.spyOn(window, 'scrollTo').mockImplementation(
    (options: number | ScrollToOptions | undefined) => {
      if (typeof options === 'object') window.scrollY = options.top ?? 0;
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useSession.setState({ user: null, accessToken: null });
});
it('never saves before restore, restores once relative to the article and flushes the correct chapter', async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>((r) => {
    resolve = r;
  });
  const fetch = vi
    .fn()
    .mockImplementation((_url: string, init: RequestInit) =>
      init.method === 'PUT' ? Promise.resolve(response(null)) : pending,
    );
  vi.stubGlobal('fetch', fetch);
  const view = setup();
  fireEvent(window, new Event('pagehide'));
  expect(fetch).toHaveBeenCalledTimes(1);
  await act(async () =>
    resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 50,
        updatedAt: new Date().toISOString(),
      }),
    ),
  );
  await waitFor(() =>
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 800,
      behavior: 'instant',
    }),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  window.scrollY = 920;
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  const put = fetch.mock.calls.find(([, init]) => init.method === 'PUT')!;
  expect(put[0]).toBe('/api/me/progress/chapter-one');
  expect(put[1].keepalive).toBe(true);
  expect(JSON.parse(put[1].body).progressPercent).toBe(60);
  view.unmount();
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
});
it('does not overwrite saved progress when the initial request fails', async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError('offline'));
  vi.stubGlobal('fetch', fetch);
  const view = setup();
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain('tạm dừng lưu'),
  );
  window.scrollY = 300;
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  view.unmount();
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('does not yank or save a pre-restore scroll until the reader scrolls again after restore', async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>((r) => {
    resolve = r;
  });
  const fetch = vi
    .fn()
    .mockImplementation((_url: string, init: RequestInit) =>
      init.method === 'PUT' ? Promise.resolve(response(null)) : pending,
    );
  vi.stubGlobal('fetch', fetch);
  setup();
  window.scrollY = 320;
  fireEvent.scroll(window);
  await act(async () =>
    resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 80,
        updatedAt: new Date().toISOString(),
      }),
    ),
  );
  expect(window.scrollTo).not.toHaveBeenCalled();
  // A queued event for the same pre-restore position is not a new scroll.
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  expect(fetch.mock.calls.some(([, init]) => init.method === 'PUT')).toBe(
    false,
  );
  window.scrollY = 440;
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  expect(
    JSON.parse(
      fetch.mock.calls.find(([, init]) => init.method === 'PUT')![1].body,
    ).progressPercent,
  ).toBe(20);
});

it('tracks scrolling during session bootstrap before the restore effect starts', async () => {
  useSession.setState({ user: null, accessToken: null, status: 'loading' });
  const fetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 80,
        updatedAt: new Date().toISOString(),
      }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  setup();
  window.scrollY = 320;
  fireEvent.scroll(window);
  await act(async () =>
    useSession.setState({ user, accessToken: 'access', status: 'ready' }),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(window.scrollTo).not.toHaveBeenCalled();
  fireEvent(window, new Event('pagehide'));
  expect(fetch).toHaveBeenCalledTimes(1);
  window.scrollY = 440;
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  expect(JSON.parse(fetch.mock.calls[1]![1].body).progressPercent).toBe(20);
});

it('does not restore over a scroll position chosen before the hook mounted', async () => {
  window.scrollY = 320;
  const fetch = vi.fn().mockImplementation(() =>
    Promise.resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 80,
        updatedAt: new Date().toISOString(),
      }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  await act(async () => {
    setup();
  });
  fireEvent(window, new Event('pagehide'));
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each(['pagehide', 'hidden'])(
  'keeps an in-flight normal save alive when %s occurs with dirty already clear',
  async (event) => {
    let resolve!: (value: Response) => void;
    const pending = new Promise<Response>((r) => {
      resolve = r;
    });
    const fetch = vi
      .fn()
      .mockImplementation((_url: string, init: RequestInit) =>
        init.method === 'PUT'
          ? pending
          : Promise.resolve(
              response({
                chapterId: 'chapter-one',
                progressPercent: 50,
                updatedAt: new Date().toISOString(),
              }),
            ),
      );
    vi.stubGlobal('fetch', fetch);
    let view!: ReturnType<typeof setup>;
    await act(async () => {
      view = setup();
    });
    vi.useFakeTimers();
    window.scrollY = 920;
    fireEvent.scroll(window);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    const init = fetch.mock.calls[1]![1];
    expect(init.keepalive).toBe(true);
    if (event === 'pagehide') fireEvent(window, new Event('pagehide'));
    else {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      fireEvent(document, new Event('visibilitychange'));
    }
    view.unmount();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(init.signal?.aborted).toBe(false);
    await act(async () => resolve(response(null)));
  },
);

it('flushes a newer position and prevents the superseded save retrying after a delayed 401', async () => {
  let resolve!: (value: Response) => void;
  const pending = new Promise<Response>((r) => {
    resolve = r;
  });
  let puts = 0;
  const fetch = vi.fn().mockImplementation((url: string, init: RequestInit) => {
    if (url.endsWith('/auth/refresh'))
      return Promise.resolve(
        new Response(JSON.stringify({ data: { user, accessToken: 'fresh' } })),
      );
    if (init.method === 'PUT')
      return ++puts === 1 ? pending : Promise.resolve(response(null));
    return Promise.resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 50,
        updatedAt: new Date().toISOString(),
      }),
    );
  });
  vi.stubGlobal('fetch', fetch);
  await act(async () => {
    setup();
  });
  vi.useFakeTimers();
  window.scrollY = 920;
  fireEvent.scroll(window);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(600);
  });
  const oldSignal = fetch.mock.calls[1]![1].signal;
  window.scrollY = 1040;
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  expect(oldSignal?.aborted).toBe(true);
  await act(async () =>
    resolve(
      new Response(
        JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
        { status: 401 },
      ),
    ),
  );
  const writes = fetch.mock.calls.filter(([, init]) => init.method === 'PUT');
  expect(
    writes.map(([, init]) => JSON.parse(init.body).progressPercent),
  ).toEqual([60, 70]);
  expect(writes.every(([, init]) => init.keepalive)).toBe(true);
});
it('does not apply a late restore after navigating away', async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>((r) => {
    resolve = r;
  });
  const fetch = vi.fn(() => pending);
  vi.stubGlobal('fetch', fetch);
  const view = setup();
  view.unmount();
  await act(async () =>
    resolve(
      response({
        chapterId: 'chapter-one',
        progressPercent: 80,
        updatedAt: new Date().toISOString(),
      }),
    ),
  );
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('counts a chapter fitting in the viewport as read', async () => {
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockReturnValue({
    top: 200,
    height: 300,
  } as DOMRect);
  const fetch = vi.fn().mockResolvedValue(response(null));
  vi.stubGlobal('fetch', fetch);
  setup();
  await waitFor(() => expect(fetch.mock.calls.length).toBe(2));
  expect(JSON.parse(fetch.mock.calls[1]![1]!.body).progressPercent).toBe(100);
});
it('guests do not fetch or save progress', () => {
  useSession.setState({ user: null, accessToken: null });
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const view = setup();
  fireEvent.scroll(window);
  fireEvent(window, new Event('pagehide'));
  view.unmount();
  expect(fetch).not.toHaveBeenCalled();
});
it('normalizes percent for viewport and article dimensions', () => {
  const element = document.createElement('article');
  window.scrollY = 800;
  expect(articlePercent(element)).toBe(50);
  expect(articlePercent(element, 1400, 1400)).toBe(100);
});
