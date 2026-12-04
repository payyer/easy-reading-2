import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  await screen.findByRole('heading', {
    name: 'Big stories belong to everyone.',
  });
  expect(scroll).not.toHaveBeenCalled();
  expect(focus).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Skip to content' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Books' }));
  await screen.findByRole('heading', { name: 'Find a world to get lost in.' });
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('main')),
  );
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    top: 0,
    behavior: 'instant',
  });
});
