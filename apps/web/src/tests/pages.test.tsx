import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import BookDetail from '@/features/books/pages/BookDetail/BookDetail';
import Books from '@/features/books/pages/Books/Books';
import Home from '@/features/home/pages/Home/Home';
import Reader from '@/features/reader/pages/Reader/Reader';
import { MainLayout } from '@/layouts/MainLayout';
import { useSession } from '@/lib/session';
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
        <MainLayout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:slug" element={<BookDetail />} />
            <Route path="/read/:id" element={<Reader />} />
          </Routes>
        </MainLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.removeItem('er-motion');
});
async function advanceDebounce(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

function mockHomeBooks(data = [book]) {
  const fetcher = vi.fn(async () =>
    Response.json({
      data,
      meta: { page: 1, limit: 6, total: data.length, totalPages: 1 },
    }),
  );
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

it('shows the new home hero and a shelf of real API books', async () => {
  const fetcher = mockHomeBooks();
  setup('/');
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Read. Learn. Level up!',
    }),
  ).toBeTruthy();
  const shelf = screen.getByRole('region', {
    name: 'Những cuốn kinh điển đang chờ bạn',
  });
  const link = await within(shelf).findByRole('link', { name: /Alice/ });
  expect(link.getAttribute('href')).toBe('/books/alice');
  expect(within(link).getByText('Lewis Carroll')).toBeTruthy();
  expect(within(link).getByText('Kỳ ảo')).toBeTruthy();
  expect(within(shelf).queryByText('Đủ 3 trình độ')).toBeNull();
  expect(fetcher).toHaveBeenCalledWith(
    '/api/books?page=1&limit=6',
    expect.anything(),
  );
  expect(
    screen.getByRole('link', { name: 'Tạo tài khoản' }).getAttribute('href'),
  ).toBe('/register');
});

it.each([null, '/covers/alice.jpg'])(
  'renders a single shelf book with its metadata and cover variant: %s',
  async (coverUrl) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: [{ ...book, coverUrl }],
          meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
        }),
      ),
    );
    setup('/');
    const title = await screen.findByRole('heading', {
      name: 'Alice',
      level: 3,
    });
    const card = title.closest('a')!;
    expect(card.getAttribute('href')).toBe('/books/alice');
    expect(within(card).getByText('Lewis Carroll')).toBeTruthy();
    expect(within(card).getByText('Kỳ ảo')).toBeTruthy();
    expect(within(card).queryByText('Đủ 3 trình độ')).toBeNull();
    const cover = card.querySelector('div[aria-hidden=true]')!;
    expect(cover.querySelector('i')).toBeTruthy();
    if (coverUrl) {
      expect(cover.querySelector('img')?.getAttribute('src')).toBe(coverUrl);
      expect(cover.querySelector('svg')).toBeNull();
    } else {
      expect(cover.querySelector('svg rect')).toBeTruthy();
      expect(cover.querySelector('img')).toBeNull();
    }
  },
);

it('selects demo words and saves each word once in a local notebook', async () => {
  const fetcher = mockHomeBooks();
  const view = setup('/');
  await screen.findByRole('link', { name: /Alice Lewis Carroll/ });
  const demo = screen.getByRole('region', {
    name: 'Chạm vào từ, hiểu ngay nghĩa',
  });
  expect(within(demo).getByText('0 từ')).toBeTruthy();
  const peeped = within(demo).getByRole('button', {
    name: 'Xem nghĩa: peeped',
  });
  fireEvent.click(peeped);
  expect(peeped.getAttribute('aria-pressed')).toBe('true');
  expect(
    within(demo)
      .getByRole('button', { name: 'Xem nghĩa: curious' })
      .getAttribute('aria-pressed'),
  ).toBe('false');
  expect(within(demo).getByText('nhìn lén, liếc nhanh')).toBeTruthy();
  expect(within(demo).getByText('/piːp/ · verb')).toBeTruthy();
  expect(within(demo).getByText('C1')).toBeTruthy();
  fireEvent.click(within(demo).getByRole('button', { name: 'Thêm vào sổ' }));
  const saved = within(demo).getByRole('button', { name: 'Đã có trong sổ' });
  expect((saved as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(saved);
  expect(within(demo).getByText('1 từ')).toBeTruthy();
  fireEvent.click(
    within(demo).getByRole('button', { name: 'Xem nghĩa: rabbit-hole' }),
  );
  expect(within(demo).getByText(wordsHoleMeaning)).toBeTruthy();
  fireEvent.click(within(demo).getByRole('button', { name: 'Thêm vào sổ' }));
  expect(within(demo).getByText('2 từ')).toBeTruthy();
  expect(within(demo).getAllByRole('listitem')).toHaveLength(2);
  expect(fetcher).toHaveBeenCalledTimes(1);
  view.unmount();
  setup('/');
  expect(screen.getByText('0 từ')).toBeTruthy();
});
const wordsHoleMeaning =
  'hang thỏ; (nghĩa bóng) một chuyện càng đi sâu càng cuốn';

it('toggles home motion with aria-pressed and persists the setting across mounts', async () => {
  mockHomeBooks();
  const view = setup('/');
  const { container } = view;
  const toggle = screen.getByRole('button', { name: 'Hiệu ứng chuyển động' });
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
  expect(container.querySelector('[data-motion="off"]')).toBeTruthy();
  expect(localStorage.getItem('er-motion')).toBe('off');
  view.unmount();
  setup('/');
  const restored = screen.getByRole('button', { name: 'Hiệu ứng chuyển động' });
  expect(restored.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(restored);
  expect(restored.getAttribute('aria-pressed')).toBe('true');
  expect(localStorage.getItem('er-motion')).toBe('on');
  await screen.findByRole('link', { name: /Alice Lewis Carroll/ });
});

it('opens the mobile menu, closes on navigation and Escape, and restores focus', async () => {
  mockHomeBooks();
  setup('/');
  const toggle = screen.getByRole('button', { name: 'Mở menu' });
  const menu = document.getElementById(toggle.getAttribute('aria-controls')!)!;
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(menu.hidden).toBe(true);
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(menu.hidden).toBe(false);
  for (const label of [
    'Ba trình độ',
    'Đọc thử',
    'Thư viện',
    'Sổ từ vựng',
    'Đăng nhập',
  ])
    expect(within(menu).getByRole('link', { name: label })).toBeTruthy();
  fireEvent.click(within(menu).getByRole('link', { name: 'Ba trình độ' }));
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(toggle);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(menu.hidden).toBe(true);
  expect(document.activeElement).toBe(toggle);
  await screen.findByRole('link', { name: /Alice Lewis Carroll/ });
});

it('uses signed-in landing destinations and keeps ContinueReading after the hero', async () => {
  useSession.setState({
    user: {
      id: 'reader',
      email: 'reader@example.com',
      displayName: 'Reader',
      role: 'USER',
      preferredLevel: 'BEGINNER',
    },
    accessToken: 'access',
    status: 'ready',
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(
        url.startsWith('/api/books?')
          ? {
              data: [book],
              meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
            }
          : { data: [] },
      ),
    ),
  );
  const { container } = setup('/');
  expect(
    screen.getByRole('link', { name: 'Vào tủ sách' }).getAttribute('href'),
  ).toBe('/library');
  expect(
    screen.getByRole('link', { name: 'Tủ sách' }).getAttribute('href'),
  ).toBe('/library');
  expect(screen.getByRole('link', { name: 'Hồ sơ' }).getAttribute('href')).toBe(
    '/profile',
  );
  expect(screen.queryByRole('link', { name: 'Đăng nhập' })).toBeNull();
  expect(
    container
      .querySelector('main > div > section:first-child')
      ?.nextElementSibling?.classList.contains('max-w-310'),
  ).toBe(true);
  await screen.findByRole('link', { name: /Alice Lewis Carroll/ });
});

it('keeps the home shelf loading, empty and retry states', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        { error: { code: 'SERVER_ERROR', message: 'Try again' } },
        { status: 500 },
      ),
    )
    .mockResolvedValueOnce(
      Response.json({
        data: [],
        meta: { page: 1, limit: 6, total: 0, totalPages: 0 },
      }),
    );
  vi.stubGlobal('fetch', fetcher);
  setup('/');
  expect(screen.getByRole('status', { name: 'Đang tải' })).toBeTruthy();
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }));
  expect(await screen.findByText('Sách đang chờ lên kệ.')).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(2);
});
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
  expect(await screen.findByText('Sách đang được chuẩn bị.')).toBeTruthy();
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
  const select = await screen.findByLabelText('Trình độ đọc');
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
                message: 'Chưa lưu được sách',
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
      name: /Xem bản gốc trên Project Gutenberg/,
    });
    const control =
      variant === 'guest'
        ? screen.getByRole('link', { name: 'Đăng nhập để lưu sách' })
        : await screen.findByRole('button', {
            name: variant === 'load-error' ? 'Thử lại' : 'Lưu sách',
          });
    const row = source.closest('.flex.flex-wrap.items-start');
    expect(row).toBeTruthy();
    expect(control.closest('.flex.flex-wrap.items-start')).toBe(row);
    expect(source.parentElement).toBe(row);
    expect(control.contains(source)).toBe(false);
    if (variant === 'save-error') {
      fireEvent.click(control);
      const error = await screen.findByRole('alert');
      expect(error.textContent).toContain('Chưa lưu được sách');
      expect(error.closest('.grid.min-w-0.max-w-full')).toBe(
        control.closest('.grid.min-w-0.max-w-full'),
      );
    }
    if (variant === 'load-error')
      expect(
        screen.getByRole('alert').closest('.grid.min-w-0.max-w-full'),
      ).toBeTruthy();
    expect(source.closest('.grid.min-w-0.max-w-full')).toBeNull();
  },
);

it('keeps the reader controls in order through loading, error, retry and level-switch notices', async () => {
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
  const size = screen.getByLabelText('Cỡ chữ'),
    level = screen.getByLabelText('Trình độ đọc') as HTMLSelectElement;
  const controls = size.closest('.grid-cols-2');
  expect(controls).toBeTruthy();
  expect(level.closest('.grid-cols-2')).toBe(controls);
  expect([...controls!.children].map((element) => element.tagName)).toEqual([
    'LABEL',
    'LABEL',
    'BUTTON',
  ]);
  expect(level.disabled).toBe(true);
  expect(
    screen.getByText('Đang tìm các trình độ…').closest('.grid-cols-2'),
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
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại trình độ' }));
  await waitFor(() => expect(level.disabled).toBe(false));
  expect(level.options.length).toBe(2);
  expect(
    screen.queryByRole('button', { name: /chế độ (đêm|ngày)/ }),
  ).toBeNull();
  fireEvent.change(level, { target: { value: 'ADVANCED' } });
  await screen.findByText('Unable to switch right now');
  fireEvent.click(screen.getByRole('button', { name: 'Thử đổi lại trình độ' }));
  const notice = await screen.findByText(
    'Trình độ này chưa có chương. Bạn cứ đọc tiếp ở đây nhé.',
  );
  expect(notice.getAttribute('role')).toBe('status');
  expect(notice.closest('.grid-cols-2')).toBeNull();
  expect(screen.getByLabelText('Cỡ chữ')).toBe(size);
  expect(screen.getByLabelText('Trình độ đọc')).toBe(level);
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
  fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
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
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau →' }));
    await waitFor(() =>
      expect(screen.getByLabelText('URL').textContent).toBe('/books?page=2'),
    );
    const results = screen.getByRole('heading', {
      name: 'Sách dành cho bạn',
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
      expect(await screen.findByText(`Trang ${last} / ${last}`)).toBeTruthy();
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
  const status = screen.getByText(/Đang tải thể loại/);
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
  expect(screen.getByRole('button', { name: 'Kỳ ảo (1)' })).toBeTruthy();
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
  const help = screen.getByRole('button', { name: 'Gợi ý đọc' });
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
