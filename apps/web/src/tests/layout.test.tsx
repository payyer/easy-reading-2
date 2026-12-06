import { act, cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import App from '@/app/App';
import { useSession } from '@/lib/session';
const css = readFileSync(
  resolve(process.cwd(), 'src/styles/index.css'),
  'utf8',
);
const tokens = readFileSync(
  resolve(process.cwd(), 'src/styles/tokens.css'),
  'utf8',
);
const source = (path: string) =>
  readFileSync(resolve(process.cwd(), 'src', path), 'utf8');
const shell = source('layouts/MainLayout.tsx');
const reader = source(
  'features/reader/pages/Reader/partials/ReaderContent.tsx',
);
const reading = source(
  'features/reader/pages/Reader/partials/ReadingArticle.tsx',
);
const login = source('features/auth/pages/Auth/Auth.tsx');
const detail = source('features/books/pages/BookDetail/BookDetail.tsx');
const panel = source('components/Card.tsx');
const user = {
  id: 'layout-reader',
  email: 'reader@example.com',
  displayName: 'Reader',
  role: 'USER' as const,
  preferredLevel: 'BEGINNER' as const,
};
const book = {
  slug: 'layout-book',
  title: 'A classic story',
  author: 'An Author',
  genre: 'Classics',
  description: 'A little adventure.',
  publishedYear: 1900,
  coverUrl: null,
  gutenbergId: 1,
  levels: ['BEGINNER'],
};
const chapterId = 'c' + 'l'.repeat(24);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
});
it.each([
  ['/', 'Read. Learn. Level up!', false],
  ['/books', 'Chọn sách để đọc', false],
  ['/books/layout-book', 'A classic story', false],
  ['/library', 'Tủ sách của bạn', true],
  ['/about', 'Chuyện hay dành cho mọi người.', false],
  ['/profile', 'Hồ sơ của bạn', true],
  ['/login', 'Đọc một chút.Cho riêng bạn.', false],
  [`/read/${chapterId}`, 'A quiet chapter', false],
  ['/not-a-page', 'Trang này đi lạc rồi.', false],
] as const)(
  'uses the shared outer container on %s',
  async (path, heading, authenticated) => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    useSession.setState({
      user: authenticated ? user : null,
      accessToken: null,
      status: 'loading',
      error: null,
    });
    window.history.replaceState(null, '', path);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/auth/refresh')
          return new Response(
            JSON.stringify(
              authenticated
                ? { data: { user, accessToken: 'access' } }
                : { error: { code: 'UNAUTHORIZED', message: 'Please log in' } },
            ),
            { status: authenticated ? 200 : 401 },
          );
        if (url.startsWith('/api/books?'))
          return new Response(
            JSON.stringify({
              data: [],
              meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
            }),
          );
        if (
          url === '/api/genres' ||
          url === '/api/me/bookmarks' ||
          url === '/api/me/continue-reading'
        )
          return new Response(JSON.stringify({ data: [] }));
        if (url === '/api/books/layout-book')
          return new Response(JSON.stringify({ data: book }));
        if (url === '/api/books/layout-book/summaries/BEGINNER')
          return new Response(
            JSON.stringify({
              data: {
                level: 'BEGINNER',
                overview: 'A short introduction.',
                chapters: [],
              },
            }),
          );
        if (url === `/api/chapters/${chapterId}`)
          return new Response(
            JSON.stringify({
              data: {
                id: chapterId,
                title: 'A quiet chapter',
                order: 1,
                content: 'A quiet reading space.',
                wordCount: 5,
                readabilityScore: 90,
                estimatedMinutes: 1,
                book: { slug: book.slug, title: book.title },
                level: 'BEGINNER',
                previousChapterId: null,
                nextChapterId: null,
              },
            }),
          );
        throw new Error(`Unexpected layout-test request: ${url}`);
      }),
    );
    render(<App />);
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    await screen.findByRole('heading', {
      name: path === '/login' ? /Đọc một chút.*Cho riêng bạn/ : heading,
      level: 1,
    });
    if (path === '/') {
      expect(document.querySelector('.site-header')).toBeNull();
      expect(document.querySelector('.site-footer')).toBeNull();
      expect(document.querySelector('header')).toBeTruthy();
      expect(document.querySelector('footer')).toBeTruthy();
      expect(screen.getByRole('main').id).toBe('main-content');
      expect(
        screen
          .getByRole('link', { name: 'Đến nội dung chính' })
          .getAttribute('href'),
      ).toBe('#main-content');
      return;
    }
    expect(document.querySelector('header')).toBeTruthy();
    expect(document.querySelector('footer')).toBeTruthy();
    expect(
      screen.getByRole('banner').querySelector(':scope > div'),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('main')
        .classList.contains(
          path.startsWith('/read/') ? 'max-w-none' : 'max-w-page',
        ),
    ).toBe(true);
    expect(
      screen.getByRole('contentinfo').querySelector(':scope > div'),
    ).toBeTruthy();
    if (path.startsWith('/read/')) {
      expect(
        screen
          .getByRole('main')
          .querySelector('[class~="max-w-page"]')
          ?.classList.contains('px-page-gutter'),
      ).toBe(true);
      expect(
        screen.getByRole('main').querySelector('.grid.bg-paper-sunk'),
      ).toBeTruthy();
      expect(
        screen.getByRole('article').classList.contains('max-w-reading'),
      ).toBe(true);
    }
    if (path === '/about')
      expect(
        screen.getByRole('article').classList.contains('max-w-[65ch]'),
      ).toBe(true);
    if (path === '/profile') {
      expect(
        screen.getByLabelText('Tên hiển thị').closest('.border-2'),
      ).toBeTruthy();
      expect(
        screen.getByRole('navigation', { name: 'Chính' }).textContent,
      ).toBe('Ba trình độĐọc thửThư việnSổ từ vựng');
    }
  },
);
it('keeps one shared shell width, readable text measures and an unclipped Google frame', () => {
  expect(css).toMatch(/--container-page:\s*75rem/);
  expect(shell).toContain('max-w-page');
  expect(shell).toContain('px-page-gutter');
  expect(css).not.toMatch(/100vw|1200px|1160px|1100px/);
  expect(source('features/about/pages/About/About.tsx')).toContain(
    'max-w-[65ch]',
  );
  expect(source('features/about/pages/About/About.tsx')).toContain('m-0');
  expect(reading).toContain('max-w-reading');
  expect(reading).toContain('mx-auto my-12');
  expect(css).toContain('--container-reading: var(--measure)');
  expect(css).not.toContain('@layer components');
  const frame =
    login.match(/className="(border-2 border-outline[^"\n]*)"/)?.[1] ?? '';
  expect(frame).toContain('border-outline');
  expect(frame).not.toMatch(/shadow-|overflow-hidden/);
});
it('wraps book actions, constrains desktop reader controls and keeps the normal login feedback reservation modest', () => {
  expect(detail).toContain('flex flex-wrap items-start gap-y-5 gap-x-6');
  expect(reader).toContain('grid grid-cols-2 items-end');
  expect(reader).toContain('md:grid-cols-[8rem_13rem_max-content]');
  expect(reader).toContain('bg-paper-sunk');
  expect(reader).toContain('text-ink');
  expect(login).toContain('min-h-16 pt-4');
});
it('keeps inherited quiz text above WCAG AA contrast in the light reader palette', () => {
  const token = (name: string) => {
    const rule = tokens.split(':root {')[1]!.split('}')[0]!;
    return rule.match(new RegExp(`--${name}:\\s*(#[a-f0-9]{6});`))![1]!;
  };
  const luminance = (hex: string) => {
    const channels = hex
      .slice(1)
      .match(/../g)!
      .map((channel) => {
        const value = parseInt(channel, 16) / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
    return (
      channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722
    );
  };
  {
    expect(reader).toContain('text-read-ink');
    expect(reader).toContain('bg-read-bg');
    const values = [
      luminance(token('read-ink')),
      luminance(token('read-bg')),
    ].sort((a, b) => a - b);
    expect((values[1]! + 0.05) / (values[0]! + 0.05)).toBeGreaterThanOrEqual(
      4.5,
    );
  }
});
it('stores the read-aloud source as UTF-8 without a BOM', () => {
  const bytes = readFileSync(
    resolve(
      process.cwd(),
      'src/features/reader/pages/Reader/partials/ReadAloud.tsx',
    ),
  );
  expect([...bytes.subarray(0, 3)]).not.toEqual([0xef, 0xbb, 0xbf]);
});

it('uses readable body text and confines pixel frames to explicit components', () => {
  const body = css.match(/body\s*\{([^}]*)\}/)![1]!;
  expect(body).toContain('font-family: var(--font-sans)');
  expect(body).toContain('font-size: 16px');
  expect(panel.replace(/\s/g, '')).toContain(
    "pixel?'pixel-frame':'border-2border-outline'",
  );
  expect(panel.replace(/\s/g, '')).toContain('pixel=false');
  expect(panel).not.toContain('shadow-');
  expect(css).not.toMatch(/:where\(h1|:where\(\[lang/);
});
