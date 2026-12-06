import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useSession } from '@/lib/session';
import { BookmarkToggle } from './BookmarkToggle';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
});

function setup() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <BookmarkToggle slug="alice" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('preserves the original primary login link and return destination', () => {
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  setup();
  const link = screen.getByRole('link', { name: 'Đăng nhập để lưu sách' });
  expect(link.classList.contains('pixel-frame')).toBe(true);
  expect(link.classList.contains('[--er-fill:var(--leaf)]')).toBe(true);
  expect(link.getAttribute('href')).toBe('/login?returnTo=%2Fbooks%2Falice');
  expect(fetch).not.toHaveBeenCalled();
});

it('preserves the pending text and secondary button while loading and ready', async () => {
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
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    ),
  );
  setup();
  const pending = screen.getByRole('button', {
    name: 'Đang tìm sách đã lưu…',
  }) as HTMLButtonElement;
  expect(pending.disabled).toBe(true);
  expect(pending.classList.contains('[--er-fill:var(--sun)]')).toBe(true);
  await act(async () => finish(Response.json({ data: [] })));
  const ready = (await screen.findByRole('button', {
    name: 'Lưu sách',
  })) as HTMLButtonElement;
  expect(ready.disabled).toBe(false);
  expect(ready.classList.contains('[--er-fill:var(--sun)]')).toBe(true);
  expect(ready.getAttribute('aria-pressed')).toBe('false');
});
