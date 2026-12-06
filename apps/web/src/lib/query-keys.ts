import type { BooksQuery, Level } from '@easyreading/shared';

// Mọi queryKey của TanStack Query khai báo ở đây để không gõ tay nhiều nơi.
export const queryKeys = {
  books: (query: BooksQuery) => ['books', query] as const,
  book: (slug: string) => ['book', slug] as const,
  summary: (slug: string, level: Level) => ['summary', slug, level] as const,
  genres: ['genres'] as const,
  chapter: (id: string) => ['chapter', id] as const,

  // Dữ liệu riêng của người đọc: bị xoá khỏi cache khi đổi tài khoản.
  user: {
    all: ['user'] as const,
    bookmarks: (userId: string) => ['user', userId, 'bookmarks'] as const,
    continueReading: (userId: string) => ['user', userId, 'continue'] as const,
    words: (userId: string | undefined) => ['user', userId, 'words'] as const,
    wordsPage: (userId: string, after: string) =>
      ['user', userId, 'words', after] as const,
    wordMarks: (userId: string | undefined) =>
      ['user', userId, 'words', { view: 'reader-marks' }] as const,
  },

  admin: {
    all: ['admin'] as const,
    books: (page: number) => ['admin', 'books', page] as const,
    book: (id: string) => ['admin', 'book', id] as const,
    summaries: (bookId: string) => ['admin', 'summaries', bookId] as const,
    chapter: (id: string) => ['admin', 'chapter', id] as const,
    quality: (page: number, failing: boolean) =>
      ['admin', 'quality', page, failing] as const,
  },
};
