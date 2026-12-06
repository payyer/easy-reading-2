import { paths, routePatterns } from '@/lib/paths';
import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RegisterRedirect, RequireSession } from '@/features/auth/auth-ui';
const Admin = lazy(() => import('@/features/admin/pages/Admin/Admin'));
const Auth = lazy(() => import('@/features/auth/pages/Auth/Auth'));
const Profile = lazy(() => import('@/features/profile/pages/Profile/Profile'));
const Vocabulary = lazy(
  () => import('@/features/vocabulary/pages/Vocabulary/Vocabulary'),
);
const Library = lazy(() => import('@/features/library/pages/Library/Library'));
const Home = lazy(() => import('@/features/home/pages/Home/Home'));
const Books = lazy(() => import('@/features/books/pages/Books/Books'));
const BookDetail = lazy(
  () => import('@/features/books/pages/BookDetail/BookDetail'),
);
const Reader = lazy(() => import('@/features/reader/pages/Reader/Reader'));
const About = lazy(() => import('@/features/about/pages/About/About'));
const NotFound = lazy(
  () => import('@/features/not-found/pages/NotFound/NotFound'),
);

export function AppRoutes() {
  return (
    <Routes>
      <Route path={paths.home} element={<Home />} />
      <Route path={routePatterns.adminArea} element={<Admin />} />
      <Route path={paths.books} element={<Books />} />
      <Route path={routePatterns.book} element={<BookDetail />} />
      <Route path={routePatterns.read} element={<Reader />} />
      <Route path={paths.about} element={<About />} />
      <Route path={paths.login()} element={<Auth />} />
      <Route path={paths.register} element={<RegisterRedirect />} />
      <Route
        path={paths.profile}
        element={
          <RequireSession>
            <Profile />
          </RequireSession>
        }
      />
      <Route
        path={paths.library}
        element={
          <RequireSession>
            <Library />
          </RequireSession>
        }
      />
      <Route
        path={paths.vocabulary}
        element={
          <RequireSession>
            <Vocabulary />
          </RequireSession>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
