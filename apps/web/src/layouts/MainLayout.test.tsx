import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { lazy } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useSession } from '@/lib/session';
import { MainLayout } from './MainLayout';

const user = {
  id: 'reader',
  email: 'reader@example.com',
  displayName: 'Reader',
  role: 'USER' as const,
  preferredLevel: 'BEGINNER' as const,
};
const scroll = vi.fn();
const originalScroll = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollIntoView',
);
beforeEach(() => {
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scroll,
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  scroll.mockClear();
  localStorage.removeItem('er-motion');
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
  if (originalScroll)
    Object.defineProperty(
      HTMLElement.prototype,
      'scrollIntoView',
      originalScroll,
    );
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});
function setup(path = '/about') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <MainLayout>
          <h1>Page content</h1>
        </MainLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it.each(['/', '/about', '/books', '/login', '/read/chapter'])(
  'shows one shared header and footer on %s without a theme toggle',
  (path) => {
    setup(path);
    expect(screen.getByRole('banner').classList.contains('bg-bg')).toBe(true);
    expect(screen.getByRole('contentinfo').classList.contains('bg-ink')).toBe(
      true,
    );
    expect(
      within(screen.getByRole('contentinfo'))
        .getByRole('link', { name: 'Nguồn sách và lưu ý' })
        .getAttribute('href'),
    ).toBe('/about');
    expect(
      screen.queryByRole('button', { name: /chế độ (đêm|ngày)/i }),
    ).toBeNull();
  },
);
it.each(['/', '/about'])(
  'uses home section targets and only a login action while logged out on %s',
  (path) => {
    setup(path);
    const nav = within(screen.getByRole('navigation', { name: 'Chính' }));
    for (const [label, id] of [
      ['Ba trình độ', 'levels'],
      ['Đọc thử', 'demo'],
      ['Thư viện', 'books'],
      ['Sổ từ vựng', 'vocab'],
    ]) {
      expect(nav.getByRole('link', { name: label }).getAttribute('href')).toBe(
        `/#${id}`,
      );
    }
    const accounts = document.querySelector('header > div > div')!;
    expect(accounts.querySelectorAll('a')).toHaveLength(1);
    expect(
      within(accounts as HTMLElement)
        .getByRole('link', { name: 'Đăng nhập' })
        .getAttribute('href'),
    ).toBe('/login');
    expect(screen.queryByRole('link', { name: 'Đăng ký' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const mobile = within(
      screen.getByRole('navigation', { name: 'Menu di động' }),
    );
    expect(
      mobile.getByRole('link', { name: 'Thư viện' }).getAttribute('href'),
    ).toBe('/#books');
    expect(
      mobile.getByRole('link', { name: 'Đăng nhập' }).getAttribute('href'),
    ).toBe('/login');
    expect(mobile.queryByRole('link', { name: 'Đăng ký' })).toBeNull();
  },
);
it.each(['USER', 'ADMIN'] as const)(
  'uses signed-in destinations in desktop and mobile navigation for %s',
  (role) => {
    useSession.setState({ user: { ...user, role } });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    for (const name of ['Chính', 'Menu di động']) {
      const nav = within(screen.getByRole('navigation', { name }));
      expect(
        nav.getByRole('link', { name: 'Thư viện' }).getAttribute('href'),
      ).toBe('/books');
      expect(
        nav.getByRole('link', { name: 'Sổ từ vựng' }).getAttribute('href'),
      ).toBe('/vocabulary');
      expect(
        nav.getByRole('link', { name: 'Ba trình độ' }).getAttribute('href'),
      ).toBe('/#levels');
      expect(
        nav.getByRole('link', { name: 'Đọc thử' }).getAttribute('href'),
      ).toBe('/#demo');
    }
    const accounts = within(
      document.querySelector('header > div > div') as HTMLElement,
    );
    expect(
      accounts.getByRole('link', { name: 'Tủ sách' }).getAttribute('href'),
    ).toBe('/library');
    expect(
      accounts.getByRole('link', { name: 'Hồ sơ' }).getAttribute('href'),
    ).toBe('/profile');
    if (role === 'ADMIN') {
      expect(
        accounts.getByRole('link', { name: 'Quản trị' }).getAttribute('href'),
      ).toBe('/admin');
      expect(
        accounts
          .getByRole('link', { name: 'Quản trị' })
          .classList.contains('compact:hidden'),
      ).toBe(true);
    } else
      expect(accounts.queryByRole('link', { name: 'Quản trị' })).toBeNull();
    const mobile = within(
      screen.getByRole('navigation', { name: 'Menu di động' }),
    );
    expect(
      mobile.getByRole('link', { name: 'Tủ sách' }).getAttribute('href'),
    ).toBe('/library');
    expect(
      mobile.getByRole('link', { name: 'Hồ sơ' }).getAttribute('href'),
    ).toBe('/profile');
    if (role === 'ADMIN') {
      expect(
        mobile.getByRole('link', { name: 'Quản trị' }).getAttribute('href'),
      ).toBe('/admin');
      expect(
        mobile
          .getByRole('link', { name: 'Quản trị' })
          .classList.contains('compact:hidden'),
      ).toBe(false);
    }
  },
);
it.each(['/', '/#demo'])(
  'scrolls home to the top when clicking the logo from %s',
  (path) => {
    setup(path);
    expect(window.scrollTo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: 'EasyReading' }));
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 0,
      behavior: 'instant',
    });
  },
);
it.each(['loading', 'unavailable'] as const)(
  'preserves the %s session state in both account areas',
  (status) => {
    useSession.setState({ status });
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    for (const region of [
      document.querySelector('header > div > div'),
      document.getElementById('landing-menu'),
    ]) {
      const account = within(region as HTMLElement);
      if (status === 'loading')
        expect(account.getByRole('status').textContent).toContain(
          'Đang mở lại phiên…',
        );
      else
        expect(
          account.getByRole('button', { name: 'Thử kết nối lại' }),
        ).toBeTruthy();
      expect(account.queryByRole('link', { name: 'Đăng nhập' })).toBeNull();
    }
  },
);
it.each(['/about', '/#demo'])(
  'scrolls to a hash after the lazy home content mounts from %s',
  async (path) => {
    let finish!: (module: { default: () => React.JSX.Element }) => void;
    const Home = lazy(
      () =>
        new Promise<{ default: () => React.JSX.Element }>((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <MemoryRouter initialEntries={[path]}>
        <MainLayout>
          <Routes>
            <Route path="/about" element={<h1>About</h1>} />
            <Route path="/" element={<Home />} />
          </Routes>
        </MainLayout>
      </MemoryRouter>,
    );
    if (path === '/about')
      fireEvent.click(screen.getByRole('link', { name: 'Đọc thử' }));
    expect(scroll).not.toHaveBeenCalled();
    await act(async () =>
      finish({ default: () => <section id="demo">Demo</section> }),
    );
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(scroll.mock.instances.at(-1)).toBe(document.getElementById('demo'));
  },
);
