import type { Level } from '@easyreading/shared';

// Mọi đường dẫn của trang (URL trên trình duyệt) khai báo ở đây.
// Không dùng cho đường dẫn API: những cái đó nằm trong features/*/api.ts.
export const paths = {
  home: '/',
  homeSection: (id: string) => `/#${id}`,
  about: '/about',
  books: '/books',
  book: (slug: string) => `/books/${slug}`,
  bookAtLevel: (slug: string, level: Level) =>
    `/books/${slug}?level=${level.toLowerCase()}`,
  read: (chapterId: string) => `/read/${chapterId}`,
  login: (returnTo?: string) =>
    returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login',
  register: '/register',
  profile: '/profile',
  library: '/library',
  vocabulary: '/vocabulary',
  admin: '/admin',
  adminQuality: '/admin/quality',
  adminBook: (id: string) => `/admin/books/${id}`,
  adminChapter: (id: string) => `/admin/chapters/${id}`,
};

// Mẫu đường dẫn cho <Route>. Giữ cạnh các hàm trên để hai bên không lệch nhau;
// tests/paths.test.ts kiểm tra từng hàm khớp với mẫu của nó.
export const routePatterns = {
  book: '/books/:slug',
  read: '/read/:id',
  adminArea: '/admin/*',
};

export const isReadPath = (pathname: string) => pathname.startsWith('/read/');
export const isBookPath = (pathname: string) => pathname.startsWith('/books/');
