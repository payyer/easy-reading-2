import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '@/app/App';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('leaves initial focus and scroll alone under StrictMode, then handles route navigation', async () => {
  window.history.replaceState(null, '', '/about');
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  const fetch = vi.fn(async (path: string) => {
    if (path === '/api/auth/refresh')
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Bạn đăng nhập để tiếp tục nhé',
          },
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
      name: 'Chuyện hay dành cho mọi người.',
    }),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Đăng nhập' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Thử kết nối lại' })).toBeNull();
  expect(
    fetch.mock.calls.filter(([path]) => path === '/api/auth/refresh'),
  ).toHaveLength(1);
  expect(scroll).not.toHaveBeenCalled();
  expect(focus).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Đến nội dung chính' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Đọc thử' }));
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  expect(
    screen.getByRole('heading', { name: 'Read. Learn. Level up!' }),
  ).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('main'));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    top: 0,
    behavior: 'instant',
  });
});
