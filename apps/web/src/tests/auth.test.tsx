import { userResponseSchema, type User } from '@easyreading/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { internalReturnPath } from '@/features/auth/auth-path';
import { RequireSession, SessionBootstrap } from '@/features/auth/auth-ui';
import Profile from '@/features/profile/pages/Profile/Profile';
import { request } from '@/lib/api';
import {
  refreshSession,
  sessionLock,
  signIn,
  signOut,
  useSession,
} from '@/lib/session';
const user: User = {
  id: 'reader-one',
  email: 'reader@example.com',
  displayName: 'Reader',
  role: 'USER',
  preferredLevel: 'BEGINNER',
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const denied = () =>
  response({ error: { code: 'UNAUTHORIZED', message: 'Đăng nhập' } }, 401);
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
beforeEach(() => {
  localStorage.clear();
  useSession.setState({
    user,
    accessToken: 'expired',
    status: 'ready',
    error: null,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useSession.setState({
    user: null,
    accessToken: null,
    status: 'ready',
    error: null,
  });
});
describe('session API client', () => {
  it('refreshes on 401 and retries with the new in-memory bearer token', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(denied())
      .mockResolvedValueOnce(response({ data: { user, accessToken: 'fresh' } }))
      .mockResolvedValueOnce(response({ data: user }));
    vi.stubGlobal('fetch', fetch);
    expect(await request('/me', userResponseSchema)).toEqual({ data: user });
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/me',
      '/api/auth/refresh',
      '/api/me',
    ]);
    expect(fetch.mock.calls[2]![1].headers.Authorization).toBe('Bearer fresh');
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('fresh');
  });
  it('shares one refresh for concurrent 401s and retries each request once', async () => {
    const gate = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementation(async (url: string, init: RequestInit) => {
        if (url === '/api/auth/refresh') return gate.promise;
        return (init.headers as Record<string, string>).Authorization ===
          'Bearer fresh'
          ? response({ data: user })
          : denied();
      });
    vi.stubGlobal('fetch', fetch);
    const a = request('/me', userResponseSchema),
      b = request('/me', userResponseSchema);
    await waitFor(() =>
      expect(
        fetch.mock.calls.filter(([url]) => url === '/api/auth/refresh'),
      ).toHaveLength(1),
    );
    gate.resolve(response({ data: { user, accessToken: 'fresh' } }));
    await Promise.all([a, b]);
    expect(fetch).toHaveBeenCalledTimes(5);
  });
  it.each([0, 429, 500])(
    'does not log out on transient refresh failure %s',
    async (status) => {
      const fetch = vi.fn().mockResolvedValueOnce(denied());
      if (status === 0) fetch.mockRejectedValueOnce(new TypeError('offline'));
      else
        fetch.mockResolvedValueOnce(
          response(
            {
              error: {
                code: status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR',
                message: 'Try later',
              },
            },
            status,
          ),
        );
      vi.stubGlobal('fetch', fetch);
      await expect(request('/me', userResponseSchema)).rejects.toMatchObject({
        status,
      });
      expect(useSession.getState().user).toEqual(user);
      expect(useSession.getState().accessToken).toBe('expired');
    },
  );
  it('only clears session for a definitive refresh rejection', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(denied()).mockResolvedValueOnce(denied()),
    );
    await expect(request('/me', userResponseSchema)).rejects.toMatchObject({
      status: 401,
    });
    expect(useSession.getState().user).toBeNull();
  });
  it('retries a grace conflict without destroying the session', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          response(
            { error: { code: 'REFRESH_CONFLICT', message: 'Retry' } },
            409,
          ),
        )
        .mockResolvedValueOnce(
          response({ data: { user, accessToken: 'fresh' } }),
        ),
    );
    expect(await refreshSession()).toBe(true);
    expect(useSession.getState().user).toEqual(user);
  });
  it('does not resurrect a session when a refresh completes after logout', async () => {
    const gate = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementation((url: string) =>
        url.endsWith('refresh')
          ? gate.promise
          : Promise.resolve(response({ data: { ok: true } })),
      );
    vi.stubGlobal('fetch', fetch);
    const refreshing = refreshSession();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const logout = signOut();
    expect(useSession.getState().user).toEqual(user);
    gate.resolve(response({ data: { user, accessToken: 'late' } }));
    await Promise.all([refreshing, logout]);
    expect(useSession.getState().accessToken).toBeNull();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/refresh',
      '/api/auth/logout',
    ]);
  });
  it.each([0, 429, 500])(
    'keeps the account signed in and does not propagate logout until server confirmation after failure %s',
    async (status) => {
      const fetch = vi.fn();
      if (!status) fetch.mockRejectedValueOnce(new TypeError('offline'));
      else
        fetch.mockResolvedValueOnce(
          response(
            {
              error: {
                code: status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR',
                message: 'Thử lại',
              },
            },
            status,
          ),
        );
      fetch.mockResolvedValueOnce(response({ data: { ok: true } }));
      vi.stubGlobal('fetch', fetch);
      await expect(signOut()).rejects.toMatchObject({ status });
      expect(useSession.getState().user).toEqual(user);
      expect(useSession.getState().accessToken).toBe('expired');
      expect(localStorage.getItem('easyreading-session-event')).toBeNull();
      await signOut();
      expect(useSession.getState().user).toBeNull();
      expect(
        JSON.parse(localStorage.getItem('easyreading-session-event')!).type,
      ).toBe('logout');
    },
  );
  it.each([500, 502])(
    'turns a non-JSON proxy %s into a friendly error preserving its status',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            new Response('<html>Proxy down</html>', { status }),
          ),
      );
      await expect(signIn('google-credential')).rejects.toMatchObject({
        name: 'Error',
        status,
        code: 'INVALID_RESPONSE',
        message: 'Chưa đọc được dữ liệu. Bạn thử lại nhé.',
      });
      expect(useSession.getState().user).toEqual(user);
    },
  );
  it('discards a late user response after logout', async () => {
    const gate = deferred<Response>();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation((url: string) =>
          url === '/api/me'
            ? gate.promise
            : Promise.resolve(response({ data: { ok: true } })),
        ),
    );
    const pending = request('/me', userResponseSchema);
    const assertion = expect(pending).rejects.toMatchObject({
      name: 'AbortError',
    });
    await signOut();
    gate.resolve(response({ data: user }));
    await assertion;
  });
  it('does not establish a late Google session after logout has begun', async () => {
    const gate = deferred<Response>();
    const fetch = vi
      .fn()
      .mockImplementation((url: string) =>
        url === '/api/auth/google'
          ? gate.promise
          : Promise.resolve(response({ data: { ok: true } })),
      );
    vi.stubGlobal('fetch', fetch);
    const signingIn = signIn('google-credential');
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const signingOut = signOut();
    gate.resolve(
      response({ data: { user, accessToken: 'late-google-access' } }),
    );
    expect(await signingIn).toBe(false);
    await signingOut;
    expect(useSession.getState().user).toBeNull();
    expect(useSession.getState().accessToken).toBeNull();
  });
  it('serializes auth work through navigator.locks', async () => {
    const lock = vi.fn(
      async (_name: string, callback: () => Promise<unknown>) => callback(),
    );
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: lock },
    });
    const gate = deferred<void>(),
      order: string[] = [];
    const a = sessionLock(async () => {
      order.push('a');
      await gate.promise;
      order.push('done');
    });
    const b = sessionLock(async () => {
      order.push('b');
    });
    await waitFor(() => expect(order).toEqual(['a']));
    gate.resolve();
    await Promise.all([a, b]);
    expect(order).toEqual(['a', 'done', 'b']);
    expect(lock).toHaveBeenCalledWith(
      'easyreading-session',
      expect.any(Function),
    );
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: undefined,
    });
  });
  it('fallback waits for another tab bakery ticket and stores no tokens', async () => {
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: undefined,
    });
    localStorage.setItem(
      'easyreading-auth-lock:other',
      JSON.stringify({
        id: 'other',
        ticket: 1,
        choosing: false,
        expires: Date.now() + 10000,
      }),
    );
    const work = vi.fn(async () => true);
    const pending = sessionLock(work);
    await waitFor(() => expect(localStorage.length).toBe(2));
    expect(work).not.toHaveBeenCalled();
    localStorage.removeItem('easyreading-auth-lock:other');
    expect(await pending).toBe(true);
    expect(localStorage.length).toBe(0);
  });
  it('propagates logout storage events to this tab', () => {
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'easyreading-session-event',
        newValue: JSON.stringify({ type: 'logout' }),
      }),
    );
    expect(useSession.getState().user).toBeNull();
  });
});
function Location() {
  const location = useLocation();
  return <output>{location.pathname + location.search}</output>;
}
describe('route guards and cache', () => {
  it('waits for bootstrap, then redirects to login preserving an internal target', async () => {
    useSession.setState({ user: null, accessToken: null, status: 'loading' });
    render(
      <MemoryRouter initialEntries={['/library']}>
        <Location />
        <Routes>
          <Route
            path="/library"
            element={
              <RequireSession>
                <p>Private library</p>
              </RequireSession>
            }
          />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Login page')).toBeNull();
    act(() => useSession.setState({ status: 'ready' }));
    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe(
      '/login?returnTo=%2Flibrary',
    );
  });
  it('shows a retryable bootstrap error instead of treating network failure as logout', () => {
    useSession.setState({
      user: null,
      status: 'unavailable',
      error: new Error('Offline'),
    });
    render(
      <MemoryRouter>
        <RequireSession>
          <p>Private</p>
        </RequireSession>
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Offline');
    expect(
      screen.getByRole('button', { name: 'Thử kết nối lại' }),
    ).toBeTruthy();
  });
  it('removes user cache on logout and retains public catalogue cache', async () => {
    const gate = deferred<Response>();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => gate.promise),
    );
    const client = new QueryClient();
    client.setQueryData(['user', user.id, 'bookmarks'], ['secret']);
    client.setQueryData(['books'], ['public']);
    render(
      <QueryClientProvider client={client}>
        <SessionBootstrap />
      </QueryClientProvider>,
    );
    act(() => useSession.setState({ user: null, accessToken: null }));
    expect(client.getQueryData(['user', user.id, 'bookmarks'])).toBeUndefined();
    expect(client.getQueryData(['books'])).toEqual(['public']);
    gate.resolve(denied());
    await waitFor(() => expect(useSession.getState().status).toBe('ready'));
  });
  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\n/evil.example',
    '/..//evil.example',
    '/a/../..//evil.example',
  ])('rejects unsafe return path %s', (path) =>
    expect(internalReturnPath(path)).toBe('/'),
  );
  it('preserves intended internal location', () =>
    expect(internalReturnPath('/read/chapter?level=beginner')).toBe(
      '/read/chapter?level=beginner',
    ));
  it.each([null, '', 'relative'])(
    'defaults an absent or unsafe login target to home: %s',
    (value) => expect(internalReturnPath(value)).toBe('/'),
  );
  it('keeps returnTo when a protected session expires, rather than treating expiry as explicit logout', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Location />
          <Routes>
            <Route
              path="/profile"
              element={
                <RequireSession>
                  <Profile />
                </RequireSession>
              }
            />
            <Route path="/login" element={<p>Login page</p>} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Hồ sơ của bạn' })).toBeTruthy();
    expect(
      (screen.getByRole('option', { name: 'Mầm' }) as HTMLOptionElement).value,
    ).toBe('BEGINNER');
    expect(screen.getByRole('option', { name: 'Sâu' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Bướm' })).toBeTruthy();
    act(() => useSession.setState({ user: null, accessToken: null }));
    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe(
      '/login?returnTo=%2Fprofile',
    );
  });
  it('still prompts for login when a guest visits a protected page after an earlier explicit logout', async () => {
    useSession.setState({
      user: null,
      accessToken: null,
      logoutVersion: useSession.getState().logoutVersion + 1,
    });
    render(
      <MemoryRouter initialEntries={['/library']}>
        <Location />
        <Routes>
          <Route
            path="/library"
            element={
              <RequireSession>
                <p>Private library</p>
              </RequireSession>
            }
          />
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/" element={<p>Home page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe(
      '/login?returnTo=%2Flibrary',
    );
  });
  it('leaves a failed logout error visible on Profile and only redirects after a successful retry', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        response(
          { error: { code: 'INTERNAL_ERROR', message: 'Server unavailable' } },
          500,
        ),
      )
      .mockResolvedValueOnce(response({ data: { ok: true } }));
    vi.stubGlobal('fetch', fetch);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route
              path="/profile"
              element={
                <RequireSession>
                  <Profile />
                </RequireSession>
              }
            />
            <Route path="/login" element={<p>Login page</p>} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Bạn vẫn đang đăng nhập. Server unavailable',
    );
    expect(screen.getByRole('heading', { name: 'Hồ sơ của bạn' })).toBeTruthy();
    expect(screen.queryByText('Login page')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByText('Home page')).toBeTruthy();
  });
  it('schedules refresh from receipt and token lifetime despite a client clock one hour ahead', async () => {
    vi.useFakeTimers();
    const iat = 1700000000;
    vi.setSystemTime((iat + 3600) * 1000);
    const token = `header.${btoa(JSON.stringify({ iat, exp: iat + 900 }))}.signature`;
    const fetch = vi
      .fn()
      .mockImplementation(async () =>
        response({ data: { user, accessToken: token } }),
      );
    vi.stubGlobal('fetch', fetch);
    const client = new QueryClient();
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <QueryClientProvider client={client}>
          <SessionBootstrap />
        </QueryClientProvider>,
      );
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(14 * 60000 - 10000);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    view.unmount();
    client.clear();
  });
});
