import {
  act,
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
afterEach(() => vi.unstubAllGlobals());
it('debounces search, resets the page and preserves genre', async () => {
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
  await waitFor(() =>
    expect(screen.getByLabelText('URL').textContent).toBe(
      '/books?q=Alice&genre=Fantasy',
    ),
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
  expect(await screen.findByText('First paragraph.')).toBeTruthy();
  expect(screen.getByText('Second paragraph.').tagName).toBe('P');
  const select = await screen.findByLabelText('Reading level');
  expect(select.querySelectorAll('option').length).toBe(2);
  fireEvent.change(select, { target: { value: 'ADVANCED' } });
  await waitFor(() =>
    expect(screen.getByLabelText('URL').textContent).toBe(`/read/${nextId}`),
  );
});

it('preserves draft spaces across debounce pauses and replaces search history', async () => {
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
  await waitFor(() =>
    expect(screen.getByLabelText('URL').textContent).toBe('/books?q=pride'),
  );
  expect(input.value).toBe('pride ');
  fireEvent.change(input, { target: { value: input.value + 'and ' } });
  await waitFor(() =>
    expect(screen.getByLabelText('URL').textContent).toBe('/books?q=pride+and'),
  );
  expect(input.value).toBe('pride and ');
  fireEvent.click(screen.getByRole('button', { name: 'Back URL' }));
  await waitFor(() => expect(input.value).toBe('older'));
  fireEvent.click(screen.getByRole('button', { name: 'Forward URL' }));
  await waitFor(() => expect(input.value).toBe('pride and'));
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  await waitFor(() => expect(input.value).toBe(''));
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
