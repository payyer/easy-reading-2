import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RegisterRedirect } from '@/features/auth/auth-ui';
import type {
  CredentialResponse,
  GoogleId,
} from '@/features/auth/google-identity';
import Auth from '@/features/auth/pages/Auth/Auth';
import { signOut, useSession } from '@/lib/session';

const user = {
  id: 'reader',
  email: 'reader@example.com',
  displayName: 'Reader',
  role: 'USER',
  preferredLevel: 'BEGINNER',
};
beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'web-client');
  delete window.google;
  localStorage.clear();
  useSession.setState({
    user: null,
    accessToken: null,
    receivedAt: 0,
    status: 'ready',
    error: null,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.google;
  document.getElementById('google-identity-services')?.remove();
});
function fakeSdk() {
  let callback!: (response: CredentialResponse) => void;
  const sdk: GoogleId = {
    initialize: vi.fn((options) => {
      callback = options.callback;
    }),
    renderButton: vi.fn((element, options) => {
      const button = document.createElement('button');
      button.textContent = 'Continue with Google';
      button.onclick = () =>
        callback({ credential: 'google-id-token', state: options.state });
      element.append(button);
    }),
    disableAutoSelect: vi.fn(),
  };
  return { sdk, emit: (response: CredentialResponse) => callback(response) };
}
function Location() {
  const location = useLocation();
  return (
    <output aria-label="URL">{location.pathname + location.search}</output>
  );
}
function setup(path = '/login?returnTo=%2Flibrary', strict = false) {
  const content = (
    <MemoryRouter initialEntries={[path]}>
      <Location />
      <Routes>
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<RegisterRedirect />} />
        <Route path="/library" element={<h1>Tủ sách của bạn</h1>} />
        <Route path="/profile" element={<h1>Hồ sơ của bạn</h1>} />
      </Routes>
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{content}</StrictMode> : content);
}
async function load(sdk: GoogleId) {
  const script = document.getElementById('google-identity-services')!;
  await act(async () => {
    window.google = { accounts: { id: sdk } };
    fireEvent.load(script);
  });
}
it('uses the official button callback, sends the credential only, and returns to the intended page', async () => {
  const { sdk } = fakeSdk();
  const fetch = vi
    .fn()
    .mockImplementation(
      async () =>
        new Response(JSON.stringify({ data: { user, accessToken: 'access' } })),
    );
  vi.stubGlobal('fetch', fetch);
  setup();
  await load(sdk);
  expect(sdk.initialize).toHaveBeenCalledWith(
    expect.objectContaining({
      client_id: 'web-client',
      ux_mode: 'popup',
      auto_select: false,
    }),
  );
  expect(sdk.renderButton).toHaveBeenCalledWith(
    expect.any(HTMLElement),
    expect.objectContaining({
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'center',
      locale: 'vi',
      width: 280,
    }),
  );
  const officialButton = screen.getByRole('button', {
    name: 'Continue with Google',
  });
  expect(officialButton.closest('.border-2.border-outline')).toBeTruthy();
  expect(
    officialButton.closest('[aria-label="Đăng nhập với Google"]'),
  ).toBeTruthy();
  expect(
    screen.getByRole('link', { name: /Về kệ sách/ }).getAttribute('href'),
  ).toBe('/books');
  expect(
    screen.getByRole('link', { name: /Về EasyReading/ }).getAttribute('href'),
  ).toBe('/about');
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue with Google' }),
    );
  });
  expect(screen.getByRole('heading', { name: 'Tủ sách của bạn' })).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0]![0]).toBe('/api/auth/google');
  expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({
    credential: 'google-id-token',
  });
  expect(useSession.getState().user?.id).toBe('reader');
  expect(JSON.stringify(localStorage)).not.toContain('google-id-token');
});
it('returns home after sign-in with no explicit returnTo', async () => {
  const { sdk } = fakeSdk();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(
        async () =>
          new Response(
            JSON.stringify({ data: { user, accessToken: 'access' } }),
          ),
      ),
  );
  setup('/login');
  await load(sdk);
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue with Google' }),
    );
  });
  expect(screen.getByRole('heading', { name: 'Home page' })).toBeTruthy();
  expect(screen.getByLabelText('URL').textContent).toBe('/');
});
it.each(['/', '/library'])(
  'redirects an existing user to %s only after bootstrap, without flashing the Google button',
  async (target) => {
    useSession.setState({
      user: { ...user, role: 'USER', preferredLevel: 'BEGINNER' },
      status: 'loading',
    });
    setup(`/login?returnTo=${encodeURIComponent(target)}`);
    expect(
      screen.getByText('Đang mở lại phiên của bạn…').getAttribute('role'),
    ).toBe('status');
    expect(document.getElementById('google-identity-services')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Continue with Google' }),
    ).toBeNull();
    await act(async () => useSession.setState({ status: 'ready' }));
    expect(screen.getByLabelText('URL').textContent).toBe(target);
    expect(document.getElementById('google-identity-services')).toBeNull();
  },
);
it('waits to initialize sign-in until bootstrap confirms a guest', async () => {
  useSession.setState({ status: 'loading' });
  setup('/login');
  expect(document.getElementById('google-identity-services')).toBeNull();
  await act(async () => useSession.setState({ status: 'ready' }));
  const script = document.getElementById(
    'google-identity-services',
  ) as HTMLScriptElement;
  expect(script.src).toBe('https://accounts.google.com/gsi/client?hl=vi');
  const { sdk } = fakeSdk();
  await load(sdk);
  expect(
    screen.getByRole('button', { name: 'Continue with Google' }),
  ).toBeTruthy();
});
it('sizes the official button to its slot on resize, without reinitializing Google', async () => {
  vi.stubGlobal('ResizeObserver', undefined);
  const { sdk } = fakeSdk();
  const view = setup();
  const slot = screen.getByLabelText('Đăng nhập với Google');
  Object.defineProperty(slot, 'clientWidth', {
    configurable: true,
    writable: true,
    value: 350,
  });
  await load(sdk);
  expect(vi.mocked(sdk.renderButton).mock.calls.at(-1)![1].width).toBe(350);
  for (const [available, expected] of [
    [240, 240],
    [170, 200],
    [480, 400],
  ]) {
    Object.defineProperty(slot, 'clientWidth', {
      configurable: true,
      value: available,
    });
    fireEvent(window, new Event('resize'));
    expect(vi.mocked(sdk.renderButton).mock.calls.at(-1)![1].width).toBe(
      expected,
    );
    expect(slot.querySelectorAll('button').length).toBe(1);
  }
  expect(sdk.initialize).toHaveBeenCalledTimes(1);
  const count = vi.mocked(sdk.renderButton).mock.calls.length;
  view.unmount();
  fireEvent(window, new Event('resize'));
  expect(sdk.renderButton).toHaveBeenCalledTimes(count);
});
it('observes slot resizing and disconnects the observer on unmount', async () => {
  let onResize!: () => void;
  const observe = vi.fn(),
    disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        onResize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  const { sdk } = fakeSdk();
  const view = setup();
  const slot = screen.getByLabelText('Đăng nhập với Google');
  await load(sdk);
  expect(observe).toHaveBeenCalledWith(slot);
  Object.defineProperty(slot, 'clientWidth', {
    configurable: true,
    value: 300,
  });
  act(() => onResize());
  expect(vi.mocked(sdk.renderButton).mock.calls.at(-1)![1].width).toBe(300);
  view.unmount();
  expect(disconnect).toHaveBeenCalledTimes(1);
});
it('deduplicates the script and initialization under StrictMode and across remounts', async () => {
  const { sdk } = fakeSdk();
  const view = setup(undefined, true);
  expect(
    document.querySelectorAll(
      'script[src^="https://accounts.google.com/gsi/client"]',
    ).length,
  ).toBe(1);
  await load(sdk);
  expect(sdk.initialize).toHaveBeenCalledTimes(1);
  expect(sdk.renderButton).toHaveBeenCalledTimes(1);
  view.unmount();
  await act(async () => {
    setup(undefined, true);
  });
  expect(sdk.initialize).toHaveBeenCalledTimes(1);
  expect(sdk.renderButton).toHaveBeenCalledTimes(2);
});
it('reports script load failure and can retry with one fresh script', async () => {
  setup();
  const failed = document.getElementById('google-identity-services')!;
  await act(async () => {
    fireEvent.error(failed);
  });
  expect(screen.getByRole('alert').textContent).toContain(
    'Chưa mở được đăng nhập Google',
  );
  expect(failed.isConnected).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Thử đăng nhập lại' }));
  expect(
    document.querySelectorAll(
      'script[src^="https://accounts.google.com/gsi/client"]',
    ).length,
  ).toBe(1);
  const { sdk } = fakeSdk();
  await load(sdk);
  expect(
    screen.getByRole('button', { name: 'Continue with Google' }),
  ).toBeTruthy();
});
it('shows missing configuration without loading the Google script', () => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
  setup();
  expect(screen.getByRole('alert').textContent).toContain(
    'Chưa thiết lập đăng nhập Google',
  );
  expect(document.getElementById('google-identity-services')).toBeNull();
});
it('does not initialize a button if the page unmounts before the script finishes', async () => {
  const view = setup();
  const script = document.getElementById('google-identity-services')!;
  view.unmount();
  const { sdk } = fakeSdk();
  await act(async () => {
    window.google = { accounts: { id: sdk } };
    fireEvent.load(script);
  });
  expect(sdk.initialize).not.toHaveBeenCalled();
  expect(sdk.renderButton).not.toHaveBeenCalled();
});
it('ignores callbacks from an unmounted button, including after a new button mounts', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const { sdk, emit } = fakeSdk();
  const view = setup();
  await load(sdk);
  const previousState = vi.mocked(sdk.renderButton).mock.calls[0]![1].state;
  view.unmount();
  await act(async () => {
    setup();
  });
  await act(async () =>
    emit({ credential: 'stale-token', state: previousState }),
  );
  expect(fetch).not.toHaveBeenCalled();
  expect(useSession.getState().user).toBeNull();
});
it('shows API errors without navigating away or discarding the Google button', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'SERVICE_UNAVAILABLE',
              message: 'Google sign-in is temporarily unavailable',
            },
          }),
          { status: 503 },
        ),
    ),
  );
  const { sdk } = fakeSdk();
  setup();
  await load(sdk);
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue with Google' }),
    );
  });
  expect(screen.getByRole('alert').textContent).toContain(
    'temporarily unavailable',
  );
  expect(screen.getByLabelText('URL').textContent).toBe(
    '/login?returnTo=%2Flibrary',
  );
  expect(
    screen.getByRole('button', { name: 'Continue with Google' }),
  ).toBeTruthy();
});
it.each(['/library', '//evil.example', '/..//evil.example'])(
  'redirects legacy register safely: %s',
  (returnTo) => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    setup(`/register?returnTo=${encodeURIComponent(returnTo)}`);
    expect(screen.getByLabelText('URL').textContent).toBe(
      `/login?returnTo=${encodeURIComponent(returnTo === '/library' ? returnTo : '/')}`,
    );
  },
);
it('disables Google auto-selection only after confirmed logout', async () => {
  const { sdk } = fakeSdk();
  window.google = { accounts: { id: sdk } };
  useSession.setState({
    user: { ...user, role: 'USER', preferredLevel: 'BEGINNER' },
    accessToken: 'access',
  });
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { ok: true } })),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(signOut()).rejects.toMatchObject({ status: 0 });
  expect(sdk.disableAutoSelect).not.toHaveBeenCalled();
  await signOut();
  expect(sdk.disableAutoSelect).toHaveBeenCalledTimes(1);
  expect(useSession.getState().user).toBeNull();
});
