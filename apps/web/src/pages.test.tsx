import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import Books from './pages/Books';
import Home from './pages/Home';
import BookDetail from './pages/BookDetail';
import Reader from './pages/Reader';
import { useSession } from './session';
import { usePreferences } from './preferences';
const book = {
  slug: 'alice',
  title: 'Alice',
  author: 'Lewis Carroll',
  genre: 'Fantasy',
  description: 'A curious adventure.',
  publishedYear: 1865,
  coverUrl: null,
  gutenbergId: 11,
  levels: ['BEGINNER', 'ADVANCED'],
};
const id = 'c' + 'a'.repeat(24);
const nextId = 'c' + 'b'.repeat(24);
const chapter = {
  id,
  order: 2,
  title: 'A new world',
  wordCount: 100,
  readabilityScore: 80,
  estimatedMinutes: 1,
  content: 'First paragraph.\n\nSecond paragraph.',
  book: { slug: 'alice', title: 'Alice' },
  level: 'BEGINNER',
  previousChapterId: null,
  nextChapterId: null,
};
function Location() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate(-1)}>Back URL</button>
      <button onClick={() => navigate(1)}>Forward URL</button>
      <output aria-label="URL">
        {location.pathname}
        {location.search}
      </output>
    </>
  );
}
function setup(path: string | string[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={Array.isArray(path) ? path : [path]}>
        <Location />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/books" element={<Books />} />
          <Route path="/books/:slug" element={<BookDetail />} />
          <Route path="/read/:id" element={<Reader />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
  usePreferences.setState({ theme: 'light' });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function advanceDebounce(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}
it('debounces search, resets the page and preserves genre', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path === '/api/genres'
              ? { data: [{ name: 'Fantasy', bookCount: 1 }] }
              : {
                  data: [],
                  meta: { page: 2, limit: 12, total: 24, totalPages: 2 },
                },
          ),
        ),
    ),
  );
  setup('/books?page=2&genre=Fantasy');
  const input = screen.getByRole('searchbox');
  fireEvent.change(input, { target: { value: 'Alice' } });
  input.focus();
  await advanceDebounce(399);
  expect(screen.getByLabelText('URL').textContent).toBe(
    '/books?page=2&genre=Fantasy',
  );
  await advanceDebounce(1);
  expect(screen.getByLabelText('URL').textContent).toBe(
    '/books?q=Alice&genre=Fantasy',
  );
  expect(document.activeElement).toBe(input);
  expect((input as HTMLInputElement).value).toBe('Alice');
});
it('handles a book with no available levels', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ data: { ...book, levels: [] } })),
    ),
  );
  setup('/books/alice?level=invalid');
  expect(await screen.findByText('This story is still growing.')).toBeTruthy();
  expect(screen.queryByText('Beginner')).toBeNull();
});
it('preserves paragraphs and switches to the matching order using available levels', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      const data = path.includes('/summaries/')
        ? {
            level: 'ADVANCED',
            overview: '',
            chapters: [{ ...chapter, id: nextId }],
          }
        : path.includes('/chapters/')
          ? {
              ...chapter,
              ...(path.endsWith(nextId)
                ? { id: nextId, level: 'ADVANCED' }
                : {}),
            }
          : book;
      return new Response(JSON.stringify({ data }));
    }),
  );
  setup(`/read/${id}`);
  expect(
    await screen.findByText(
      (_, node) =>
        node?.tagName === 'P' && node.textContent === 'First paragraph.',
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(
      (_, node) =>
        node?.tagName === 'P' && node.textContent === 'Second paragraph.',
    ).tagName,
  ).toBe('P');
  const select = await screen.findByLabelText('Reading level');
  await waitFor(() => expect(select.querySelectorAll('option').length).toBe(2));
  fireEvent.change(select, { target: { value: 'ADVANCED' } });
  await waitFor(() =>
    expect(screen.getByLabelText('URL').textContent).toBe(`/read/${nextId}`),
  );
});

it.each(['guest', 'signed-in', 'save-error', 'load-error'])(
  'keeps bookmark controls and Gutenberg in separate spaced action items: %s',
  async (variant) => {
    useSession.setState({
      user:
        variant === 'guest'
          ? null
          : {
              id: 'reader',
              email: 'reader@example.com',
              displayName: 'Reader',
              role: 'USER',
              preferredLevel: 'BEGINNER',
            },
      accessToken: variant === 'guest' ? null : 'access',
      status: 'ready',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        if (url === '/api/me/bookmarks' && variant === 'load-error')
          return new Response(
            JSON.stringify({
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Unable to load bookmarks',
              },
            }),
            { status: 500 },
          );
        if (url === '/api/me/bookmarks')
          return new Response(JSON.stringify({ data: [] }));
        if (init.method === 'PUT')
          return new Response(
            JSON.stringify({
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Unable to save bookmark',
              },
            }),
            { status: 500 },
          );
        return new Response(
          JSON.stringify({
            data: url.includes('/summaries/')
              ? { level: 'BEGINNER', overview: '', chapters: [] }
              : book,
          }),
        );
      }),
    );
    setup('/books/alice');
    const source = await screen.findByRole('link', {
      name: /Original on Project Gutenberg/,
    });
    const control =
      variant === 'guest'
        ? screen.getByRole('link', { name: 'Log in to bookmark' })
        : await screen.findByRole('button', {
            name: variant === 'load-error' ? 'Try again' : 'Bookmark book',
          });
    const row = source.closest('.book-actions');
    expect(row).toBeTruthy();
    expect(control.closest('.book-actions')).toBe(row);
    expect(source.parentElement).toBe(row);
    expect(control.contains(source)).toBe(false);
    if (variant === 'save-error') {
      fireEvent.click(control);
      const error = await screen.findByRole('alert');
      expect(error.textContent).toContain('Unable to save bookmark');
      expect(error.closest('.bookmark-action')).toBe(
        control.closest('.bookmark-action'),
      );
    }
    if (variant === 'load-error')
      expect(
        screen.getByRole('alert').closest('.bookmark-action'),
      ).toBeTruthy();
    expect(source.closest('.bookmark-action')).toBeNull();
  },
);

it('keeps the reader controls in order through loading, error, retry, dark mode and level-switch notices', async () => {
  let finishBook!: (response: Response) => void;
  const pendingBook = new Promise<Response>((resolve) => {
    finishBook = resolve;
  });
  let bookAttempts = 0,
    summaryAttempts = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/chapters/'))
        return new Response(JSON.stringify({ data: chapter }));
      if (url.includes('/summaries/')) {
        if (++summaryAttempts === 1)
          return new Response(
            JSON.stringify({
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Unable to switch right now',
              },
            }),
            { status: 500 },
          );
        return new Response(
          JSON.stringify({
            data: { level: 'ADVANCED', overview: '', chapters: [] },
          }),
        );
      }
      return ++bookAttempts === 1
        ? pendingBook
        : new Response(JSON.stringify({ data: book }));
    }),
  );
  setup(`/read/${id}`);
  await screen.findByText(
    (_, node) =>
      node?.tagName === 'P' && node.textContent === 'First paragraph.',
  );
  const size = screen.getByLabelText('Text size'),
    level = screen.getByLabelText('Reading level') as HTMLSelectElement;
  const controls = size.closest('.reader-controls');
  expect(controls).toBeTruthy();
  expect(level.closest('.reader-controls')).toBe(controls);
  expect([...controls!.children].map((element) => element.tagName)).toEqual([
    'LABEL',
    'LABEL',
    'BUTTON',
    'BUTTON',
  ]);
  expect(level.disabled).toBe(true);
  expect(
    screen.getByText('Loading available levels…').closest('.reader-controls'),
  ).toBeNull();
  await act(async () =>
    finishBook(
      new Response(
        JSON.stringify({
          error: { code: 'INTERNAL_ERROR', message: 'Unable to load levels' },
        }),
        { status: 500 },
      ),
    ),
  );
  await screen.findByText('Unable to load levels');
  expect(level.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry levels' }));
  await waitFor(() => expect(level.disabled).toBe(false));
  expect(level.options.length).toBe(2);
  fireEvent.click(screen.getByRole('button', { name: 'Dark mode' }));
  expect(
    screen
      .getByRole('button', { name: 'Light mode' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  expect(controls!.closest('.reader-dark')).toBeTruthy();
  fireEvent.change(level, { target: { value: 'ADVANCED' } });
  await screen.findByText('Unable to switch right now');
  fireEvent.click(screen.getByRole('button', { name: 'Retry level change' }));
  const notice = await screen.findByText(
    'This level has no chapters yet. You can keep reading here.',
  );
  expect(notice.getAttribute('role')).toBe('status');
  expect(notice.closest('.reader-controls')).toBeNull();
  expect(screen.getByLabelText('Text size')).toBe(size);
  expect(screen.getByLabelText('Reading level')).toBe(level);
});

it('preserves draft spaces across debounce pauses and replaces search history', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path === '/api/genres'
              ? { data: [] }
              : {
                  data: [],
                  meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
                },
          ),
        ),
    ),
  );
  setup(['/books?q=older', '/books?q=initial']);
  const input = screen.getByRole('searchbox') as HTMLInputElement;
  fireEvent.change(input, { target: { value: 'pride ' } });
  await advanceDebounce(399);
  expect(screen.getByLabelText('URL').textContent).toBe('/books?q=initial');
  await advanceDebounce(1);
  expect(screen.getByLabelText('URL').textContent).toBe('/books?q=pride');
  expect(input.value).toBe('pride ');
  fireEvent.change(input, { target: { value: input.value + 'and ' } });
  await advanceDebounce(399);
  expect(screen.getByLabelText('URL').textContent).toBe('/books?q=pride');
  await advanceDebounce(1);
  expect(screen.getByLabelText('URL').textContent).toBe('/books?q=pride+and');
  expect(input.value).toBe('pride and ');
  fireEvent.click(screen.getByRole('button', { name: 'Back URL' }));
  expect(input.value).toBe('older');
  fireEvent.click(screen.getByRole('button', { name: 'Forward URL' }));
  expect(input.value).toBe('pride and');
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(input.value).toBe('');
  expect(screen.getByLabelText('URL').textContent).toBe('/books');
});

it('focuses and scrolls to results when paginating, including history navigation', async () => {
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scroll,
  });
  try {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (path: string) =>
          new Response(
            JSON.stringify(
              path === '/api/genres'
                ? { data: [] }
                : {
                    data: [book],
                    meta: {
                      page: Number(
                        new URL(path, 'http://localhost').searchParams.get(
                          'page',
                        ),
                      ),
                      limit: 12,
                      total: 24,
                      totalPages: 2,
                    },
                  },
            ),
          ),
      ),
    );
    setup('/books');
    await screen.findByRole('heading', { name: 'Alice', level: 3 });
    expect(scroll).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await waitFor(() =>
      expect(screen.getByLabelText('URL').textContent).toBe('/books?page=2'),
    );
    const results = screen.getByRole('heading', {
      name: 'Search results',
      level: 2,
    }).parentElement;
    expect(document.activeElement).toBe(results);
    expect(scroll).toHaveBeenCalledWith({
      block: 'start',
      behavior: 'instant',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Back URL' }));
    await waitFor(() =>
      expect(screen.getByLabelText('URL').textContent).toBe('/books'),
    );
    expect(document.activeElement).toBe(results);
    expect(scroll).toHaveBeenCalledTimes(2);
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});

it.each([0, 1, 3])(
  'replaces an out-of-range page with the last valid page (%s pages)',
  async (totalPages) => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async (path: string) =>
            new Response(
              JSON.stringify(
                path === '/api/genres'
                  ? { data: [] }
                  : {
                      data: [],
                      meta: {
                        page: Number(
                          new URL(path, 'http://localhost').searchParams.get(
                            'page',
                          ),
                        ),
                        limit: 12,
                        total: totalPages * 12,
                        totalPages,
                      },
                    },
              ),
            ),
        ),
      );
      setup(['/books?q=older', '/books?page=99']);
      const last = Math.max(1, totalPages);
      await waitFor(() =>
        expect(screen.getByLabelText('URL').textContent).toBe(
          last === 1 ? '/books' : `/books?page=${last}`,
        ),
      );
      expect(await screen.findByText(`Page ${last} of ${last}`)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Back URL' }));
      await waitFor(() =>
        expect(screen.getByRole('searchbox').getAttribute('value')).toBe(
          'older',
        ),
      );
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  },
);

it.each(['/', '/books'])(
  'keeps book headings under a section heading on %s',
  async (path) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(
              url === '/api/genres'
                ? { data: [] }
                : {
                    data: [book],
                    meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
                  },
            ),
          ),
      ),
    );
    setup(path);
    const title = await screen.findByRole('heading', {
      name: 'Alice',
      level: 3,
    });
    const headings = screen.getAllByRole('heading');
    expect(headings[0]?.tagName).toBe('H1');
    const previous = headings[headings.indexOf(title) - 1];
    expect(previous?.tagName).toBe('H2');
  },
);

it('keeps the genre status slot in place after a delayed response', async () => {
  let finishGenres!: (response: Response) => void;
  const genres = new Promise<Response>((resolve) => {
    finishGenres = resolve;
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/genres'
        ? genres
        : new Response(
            JSON.stringify({
              data: [book],
              meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
            }),
          ),
    ),
  );
  setup('/books');
  const status = screen.getByText(/Loading genres/);
  expect(status.getAttribute('role')).toBe('status');
  await screen.findByRole('heading', { name: 'Alice', level: 3 });
  await act(async () => {
    finishGenres(
      new Response(
        JSON.stringify({ data: [{ name: 'Fantasy', bookCount: 1 }] }),
      ),
    );
  });
  await waitFor(() => expect(status.textContent).toBe(''));
  expect(status.isConnected).toBe(true);
  expect(screen.getByRole('option', { name: 'Fantasy (1)' })).toBeTruthy();
});
it('keeps selectable text intact, avoids word tab stops, and opens word lookup with Escape focus restore', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
  const fetcher = vi.fn(async (path: string) =>
    path.startsWith('https:')
      ? Response.json([
          { meanings: [{ definitions: [{ definition: 'an opening' }] }] },
        ])
      : Response.json({ data: path.includes('/chapters/') ? chapter : book }),
  );
  vi.stubGlobal('fetch', fetcher);
  setup(`/read/${id}`);
  const paragraph = await screen.findByText(
    (_, node) =>
      node?.tagName === 'P' && node.textContent === 'First paragraph.',
  );
  const word = paragraph.querySelector('[data-word]') as HTMLElement;
  expect(word.hasAttribute('tabindex')).toBe(false);
  expect(paragraph.textContent).toBe('First paragraph.');
  expect(screen.queryByRole('textbox', { name: 'Tra từ' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Tra nghĩa' })).toBeNull();
  expect(screen.queryByPlaceholderText('Nhập từ tiếng Anh')).toBeNull();
  expect(screen.getByText('Nhấp vào từ để tra nghĩa.')).toBeTruthy();
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  const range = document.createRange();
  range.selectNodeContents(paragraph);
  selection.addRange(range);
  fireEvent.click(word);
  expect(screen.queryByRole('dialog')).toBeNull();
  selection.removeAllRanges();
  fireEvent.click(word);
  await screen.findByText('an opening');
  expect(screen.getByRole('dialog').textContent).toContain('First paragraph.');
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { bubbles: true, cancelable: true }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  const help = screen.getByRole('button', { name: 'Reading help' });
  help.focus();
  fireEvent.click(word);
  await screen.findByText('an opening');
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { bubbles: true, cancelable: true }),
  );
  expect(document.activeElement).toBe(help);
  expect(
    fetcher.mock.calls.filter((c) => c[0].startsWith('https:')),
  ).toHaveLength(1);
});
