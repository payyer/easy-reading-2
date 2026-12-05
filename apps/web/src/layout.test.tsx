import { act, cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';
import { useSession } from './session';
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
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
  ['/', /^A little reading/, false],
  ['/books', 'Find a world to get lost in.', false],
  ['/books/layout-book', 'A classic story', false],
  ['/library', 'My library', true],
  ['/about', 'Big stories belong to everyone.', false],
  ['/profile', 'Your profile', true],
  ['/login', 'A little reading.All yours.', false],
  [`/read/${chapterId}`, 'A quiet chapter', false],
  ['/not-a-page', 'This page wandered off.', false],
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
      name: path === '/login' ? /A little reading.*All yours/ : heading,
      level: 1,
    });
    expect(
      screen
        .getByRole('banner')
        .querySelector('.header-inner')
        ?.classList.contains('page-container'),
    ).toBe(true);
    expect(screen.getByRole('main').classList.contains('page-container')).toBe(
      true,
    );
    expect(
      screen
        .getByRole('contentinfo')
        .querySelector('.footer-inner')
        ?.classList.contains('page-container'),
    ).toBe(true);
    if (path.startsWith('/read/')) {
      expect(
        screen
          .getByRole('main')
          .querySelector('.reader-inner')
          ?.classList.contains('page-container'),
      ).toBe(true);
      expect(
        screen.getByRole('main').querySelector('.reader-toolbar'),
      ).toBeTruthy();
      expect(
        screen.getByRole('article').classList.contains('reading-content'),
      ).toBe(true);
    }
    if (path === '/about')
      expect(screen.getByRole('article').classList.contains('about')).toBe(
        true,
      );
    if (path === '/profile') {
      expect(
        screen.getByLabelText('Display name').closest('.card'),
      ).toBeTruthy();
      expect(
        screen.getByRole('navigation', { name: 'Main navigation' }).textContent,
      ).toBe('BooksAboutMy libraryTừ vựngProfile');
    }
  },
);
it('keeps one shared shell width, readable text measures and an unclipped Google frame in the components layer', () => {
  expect(css).toMatch(/--container-page:\s*75rem/);
  expect(css).toMatch(
    /\.page-container\s*\{[^}]*max-width:\s*var\(--container-page\)/,
  );
  expect(css).not.toMatch(/100vw|1200px|1160px|1100px/);
  expect(css).toMatch(/\.about\s*\{[^}]*max-width:\s*65ch;[^}]*margin:\s*0;/);
  expect(css).toMatch(
    /\.reading-content\s*\{[^}]*max-width:\s*65ch;[^}]*margin:\s*3rem auto;/,
  );
  expect(css.indexOf('.auth-form')).toBeGreaterThan(
    css.indexOf('@layer components'),
  );
  const frame = css.match(/\.google-button-frame\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(frame).toContain('var(--shadow-hard)');
  expect(frame).toContain('var(--color-ink)');
  expect(frame).not.toContain('overflow: hidden');
});
it('wraps book actions, constrains desktop reader controls and keeps the normal login feedback reservation modest', () => {
  expect(css).toMatch(
    /\.book-actions\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap;[^}]*gap:\s*1\.25rem 1\.5rem/,
  );
  expect(css).toMatch(
    /\.reader-controls\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/,
  );
  expect(css).toMatch(
    /grid-template-columns:\s*8rem\s+13rem\s+max-content\s+max-content/,
  );
  expect(css).toMatch(
    /\.reader-toolbar\s*\{[^}]*background:\s*var\(--color-cream-dark\);[^}]*color:\s*var\(--color-ink\)/,
  );
  const reservation = css.match(
    /\.login-feedback\s*\{[^}]*min-height:\s*([\d.]+)rem/,
  )?.[1];
  expect(Number(reservation)).toBeGreaterThan(0);
  expect(Number(reservation)).toBeLessThanOrEqual(4);
});
it('keeps inherited quiz text above WCAG AA contrast in both reader themes', () => {
  const token = (name: string) =>
    css.match(new RegExp(`--color-${name}: (#[a-f0-9]{6});`))![1]!;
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
  for (const [selector, foreground, background] of [
    ['reader', 'ink', 'cream'],
    ['reader-dark', 'cream', 'wood-dark'],
  ]) {
    const rule = css.match(new RegExp(`\\.${selector} \\{([^}]+)\\}`))![1]!;
    expect(rule).toContain(`color: var(--color-${foreground})`);
    expect(rule).toContain(`background: var(--color-${background})`);
    const values = [
      luminance(token(foreground!)),
      luminance(token(background!)),
    ].sort((a, b) => a - b);
    expect((values[1]! + 0.05) / (values[0]! + 0.05)).toBeGreaterThanOrEqual(
      4.5,
    );
  }
});
it('stores the read-aloud source as UTF-8 without a BOM', () => {
  const bytes = readFileSync(resolve(process.cwd(), 'src/read-aloud.tsx'));
  expect([...bytes.subarray(0, 3)]).not.toEqual([0xef, 0xbb, 0xbf]);
});
