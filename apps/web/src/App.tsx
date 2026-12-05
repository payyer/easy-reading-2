import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { ApiError } from './api';
import { Skeleton } from './components';
import { RequireSession, SessionBootstrap, RegisterRedirect } from './auth-ui';
import { refreshSession, useSession } from './session';
const Admin = lazy(() => import('./pages/Admin'));
const Auth = lazy(() => import('./pages/Auth'));
const Profile = lazy(() => import('./pages/Profile'));
const Vocabulary = lazy(() => import('./pages/Vocabulary'));
const Library = lazy(() => import('./pages/Library'));
const Home = lazy(() => import('./pages/Home'));
const Books = lazy(() => import('./pages/Books'));
const BookDetail = lazy(() => import('./pages/BookDetail'));
const Reader = lazy(() => import('./pages/Reader'));
const About = lazy(() => import('./pages/About'));
const NotFound = lazy(() => import('./pages/NotFound'));
const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        count < 1 && error instanceof ApiError && error.status >= 500,
    },
  },
});
function Layout() {
  const user = useSession((s) => s.user);
  const sessionStatus = useSession((s) => s.status);
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  useLayoutEffect(() => {
    const title =
      location.pathname === '/'
        ? 'Big stories. Small steps.'
        : location.pathname === '/books'
          ? 'The bookshelf'
          : location.pathname === '/about'
            ? 'About & sources'
            : location.pathname.startsWith('/read/')
              ? 'Read'
              : location.pathname.startsWith('/books/')
                ? 'Book details'
                : ({
                    '/admin': 'Quản trị',
                    '/login': 'Log in',
                    '/register': 'Register',
                    '/profile': 'Your profile',
                    '/library': 'My library',
                    '/vocabulary': 'Từ vựng của tôi',
                  }[location.pathname] ?? 'Page not found');
    document.title = `${title} | EasyReading`;
    // Comparing paths also skips StrictMode's repeated mount effect.
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner page-container">
          <Link className="brand" to="/">
            EasyReading<span className="text-grass">.</span>
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/books">Books</NavLink>
            <NavLink to="/about">About</NavLink>
            {user ? (
              <>
                <NavLink to="/library">My library</NavLink>
                <NavLink to="/vocabulary">Từ vựng</NavLink>
                <NavLink to="/profile">Profile</NavLink>
                {user.role === 'ADMIN' && <NavLink to="/admin">Admin</NavLink>}
              </>
            ) : sessionStatus === 'loading' ? (
              <span role="status">Restoring session…</span>
            ) : sessionStatus === 'unavailable' ? (
              <button
                className="text-link"
                onClick={() => void refreshSession().catch(() => undefined)}
              >
                Retry session
              </button>
            ) : (
              <NavLink to="/login">Log in</NavLink>
            )}
          </nav>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className={`main-shell page-container ${location.pathname.startsWith('/read/') ? 'reader-shell' : ''}`}
      >
        <Suspense fallback={<Skeleton page />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/admin/*" element={<Admin />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:slug" element={<BookDetail />} />
            <Route path="/read/:id" element={<Reader />} />
            <Route path="/about" element={<About />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/register" element={<RegisterRedirect />} />
            <Route
              path="/profile"
              element={
                <RequireSession>
                  <Profile />
                </RequireSession>
              }
            />
            <Route
              path="/library"
              element={
                <RequireSession>
                  <Library />
                </RequireSession>
              }
            />
            <Route
              path="/vocabulary"
              element={
                <RequireSession>
                  <Vocabulary />
                </RequireSession>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="footer-inner page-container">
          <div>
            <Link className="font-extrabold" to="/">
              EasyReading.
            </Link>
            <p>One page at a time.</p>
          </div>
          <Link to="/about">Sources & disclaimer</Link>
        </div>
      </footer>
    </>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <SessionBootstrap />
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
