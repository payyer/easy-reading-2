import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Admin from '@/features/admin/pages/Admin/Admin';
import { useSession } from '@/lib/session';
const user = {
  id: 'admin-one',
  email: 'admin@example.com',
  displayName: 'Quản trị',
  preferredLevel: 'BEGINNER' as const,
  role: 'ADMIN' as const,
};
const dates = {
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};
const book = {
  id: 'c' + '1'.repeat(24),
  title: 'Alice',
  slug: 'alice',
  author: 'Lewis Carroll',
  genre: 'Fantasy',
  description: 'A book',
  gutenbergId: 11,
  publishedYear: 1865,
  coverUrl: null,
  ...dates,
};
const chapter = {
  id: 'c' + '2'.repeat(24),
  summaryId: 'c' + '3'.repeat(24),
  order: 1,
  title: 'One',
  content: 'Original text.',
  quiz: Array.from({ length: 3 }, (_, i) => ({
    question: 'Q' + i,
    options: ['a', 'b', 'c', 'd'],
    answer: 0,
  })),
  wordCount: 2,
  readabilityScore: 70,
  estimatedMinutes: 1,
  ...dates,
};
const preview = {
  content: 'New AI text.',
  validation: {
    pass: false,
    reasons: ['Mean sentence length 15 > 12'],
    wordCount: 3,
    meanSentenceLength: 15,
    flesch: 72,
    offListRatio: 0.06,
  },
  usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, cost: 0.003 },
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const meta = { page: 1, limit: 12, total: 1, totalPages: 1 };
function mount(path = '/admin') {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  useSession.setState({
    user,
    accessToken: 'token',
    status: 'ready',
    error: null,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
});
describe('admin pages', () => {
  it('shows forbidden for non-admins and never fetches admin data', async () => {
    useSession.setState({ user: { ...user, role: 'USER' } });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    mount();
    expect(
      await screen.findByRole('heading', {
        name: '403 — Bạn chưa có quyền truy cập',
      }),
    ).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText('Tạo sách')).not.toBeTruthy();
  });
  it('redirects guests to login', async () => {
    useSession.setState({ user: null, accessToken: null });
    mount();
    expect(await screen.findByText('Login page')).toBeTruthy();
  });
  it('shows the admin book list and create form', async () => {
    const fetch = vi.fn().mockResolvedValue(response({ data: [book], meta }));
    vi.stubGlobal('fetch', fetch);
    mount();
    expect(
      (await screen.findByRole('link', { name: 'Alice' })).getAttribute('href'),
    ).toBe('/admin/books/' + book.id);
    expect(screen.getByRole('heading', { name: 'Tạo sách' })).toBeTruthy();
    expect(fetch.mock.calls[0]![1].headers.Authorization).toBe('Bearer token');
  });
  it('creates a book and invalidates the list', async () => {
    let created = false;
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method === 'POST') {
        created = true;
        return response({ data: book }, 201);
      }
      return response({
        data: created ? [book] : [],
        meta: { ...meta, total: created ? 1 : 0 },
      });
    });
    vi.stubGlobal('fetch', fetch);
    mount();
    await screen.findByText('Chưa có sách.');
    for (const [label, value] of Object.entries({
      title: 'Alice',
      slug: 'alice',
      author: 'Lewis Carroll',
      genre: 'Fantasy',
      description: 'A book',
      gutenbergId: '11',
    }))
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu sách' }));
    expect(await screen.findByRole('link', { name: 'Alice' })).toBeTruthy();
    expect(created).toBe(true);
  });
  it('previews validation and cost without saving, then explicitly saves generated content', async () => {
    let content = chapter.content;
    const writes: unknown[] = [];
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/regenerate')) return response({ data: preview });
      if (init.method === 'PATCH') {
        const data = JSON.parse(String(init.body));
        writes.push(data);
        content = data.content;
        return response({ data: { ...chapter, content } });
      }
      return response({ data: { ...chapter, content } });
    });
    vi.stubGlobal('fetch', fetch);
    mount('/admin/chapters/' + chapter.id);
    await screen.findByRole('button', { name: 'Tạo lại bằng AI' });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo lại bằng AI' }));
    const region = await screen.findByRole('region', {
      name: 'Bản xem trước AI',
    });
    expect(within(region).getByText('New AI text.')).toBeTruthy();
    expect(region.textContent).toContain('Flesch: 72.00');
    expect(region.textContent).toContain('Độ dài câu trung bình: 15.00');
    expect(region.textContent).toContain('Tỷ lệ từ ngoài danh sách: 6.00%');
    expect(region.textContent).toContain('$0.003000');
    expect(region.textContent).toContain('Mean sentence length 15 > 12');
    expect(writes).toEqual([]);
    fireEvent.click(within(region).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(writes).toEqual([{ content: preview.content }]));
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Bản xem trước AI' }),
      ).not.toBeTruthy(),
    );
  });
  it('discards an AI preview without any PATCH', async () => {
    const fetch = vi.fn(async (url: string) =>
      response({ data: url.endsWith('/regenerate') ? preview : chapter }),
    );
    vi.stubGlobal('fetch', fetch);
    mount('/admin/chapters/' + chapter.id);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tạo lại bằng AI' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Bỏ bản xem trước' }),
    );
    expect(
      screen.queryByRole('region', { name: 'Bản xem trước AI' }),
    ).not.toBeTruthy();
    expect(fetch.mock.calls).toHaveLength(2);
  });
  it('clearly reports the AI 429 limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/regenerate')
          ? response(
              { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
              429,
            )
          : response({ data: chapter }),
      ),
    );
    mount('/admin/chapters/' + chapter.id);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tạo lại bằng AI' }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Đã vượt giới hạn tạo lại bằng AI',
    );
    expect(
      (
        screen.getByRole('button', {
          name: 'Tạo lại bằng AI',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
  it('filters quality results and links to the chapter editor', async () => {
    const fetch = vi.fn().mockResolvedValue(
      response({
        data: [
          {
            id: chapter.id,
            title: 'One',
            bookTitle: 'Alice',
            bookId: book.id,
            summaryId: chapter.summaryId,
            level: 'BEGINNER',
            readabilityScore: 72,
            validation: preview.validation,
          },
        ],
        meta,
      }),
    );
    vi.stubGlobal('fetch', fetch);
    mount('/admin/quality');
    expect(
      (await screen.findByRole('link', { name: 'One' })).getAttribute('href'),
    ).toBe('/admin/chapters/' + chapter.id);
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() =>
      expect(fetch.mock.calls.at(-1)![0]).toContain('failingOnly=true'),
    );
  });
});
