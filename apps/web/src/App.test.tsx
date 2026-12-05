import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('leaves initial focus and scroll alone under StrictMode, then handles route navigation', async () => {
  window.history.replaceState(null, '', '/about');
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  const fetch = vi.fn(async (path: string) => {
    if (path === '/api/auth/refresh')
      return new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Please log in to continue' },
        }),
        { status: 401 },
      );
    if (path === '/api/genres')
      return new Response(JSON.stringify({ data: [] }));
    if (path.startsWith('/api/books?'))
      return new Response(
        JSON.stringify({
          data: [],
          meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
        }),
      );
    throw new Error(`Unexpected request: ${path}`);
  });
  vi.stubGlobal('fetch', fetch);
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  await act(async () => {
    // Exercise real lazy routes, but wait for their module loading/transform
    // explicitly rather than racing it against findBy's one-second DOM timeout.
    await vi.dynamicImportSettled();
  });
  expect(
    screen.getByRole('heading', {
      name: 'Big stories belong to everyone.',
    }),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Retry session' })).toBeNull();
  expect(
    fetch.mock.calls.filter(([path]) => path === '/api/auth/refresh'),
  ).toHaveLength(1);
  expect(scroll).not.toHaveBeenCalled();
  expect(focus).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Skip to content' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Books' }));
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  expect(
    screen.getByRole('heading', { name: 'Find a world to get lost in.' }),
  ).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('main'));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    top: 0,
    behavior: 'instant',
  });
});
