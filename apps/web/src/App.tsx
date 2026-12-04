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
                : 'Page not found';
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
        <div className="header-inner">
          <Link className="brand" to="/">
            EasyReading<span className="text-grass">.</span>
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/books">Books</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className={`main-shell ${location.pathname.startsWith('/read/') ? 'reader-shell' : ''}`}
      >
        <Suspense fallback={<Skeleton page />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:slug" element={<BookDetail />} />
            <Route path="/read/:id" element={<Reader />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="site-footer">
        <div>
          <Link className="font-extrabold" to="/">
            EasyReading.
          </Link>
          <p>One page at a time.</p>
        </div>
        <Link to="/about">Sources & disclaimer</Link>
      </footer>
    </>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
