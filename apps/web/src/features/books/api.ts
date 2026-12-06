import {
  bookResponseSchema,
  booksResponseSchema,
  genresResponseSchema,
  summaryResponseSchema,
  type BooksQuery,
  type Level,
} from '@easyreading/shared';
import { queryOptions } from '@tanstack/react-query';
import { request } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
export const booksOptions = (query: BooksQuery) =>
  queryOptions({
    queryKey: queryKeys.books(query),
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({
        page: String(query.page),
        limit: String(query.limit),
      });
      if (query.q) params.set('q', query.q);
      if (query.genre) params.set('genre', query.genre);
      return request(`/books?${params}`, booksResponseSchema, signal);
    },
  });
export const bookOptions = (slug: string) =>
  queryOptions({
    queryKey: queryKeys.book(slug),
    queryFn: ({ signal }) =>
      request(`/books/${encodeURIComponent(slug)}`, bookResponseSchema, signal),
  });
export const summaryOptions = (slug: string, level: Level) =>
  queryOptions({
    queryKey: queryKeys.summary(slug, level),
    queryFn: ({ signal }) =>
      request(
        `/books/${encodeURIComponent(slug)}/summaries/${level}`,
        summaryResponseSchema,
        signal,
      ),
  });
export const genresOptions = queryOptions({
  queryKey: queryKeys.genres,
  queryFn: ({ signal }) => request('/genres', genresResponseSchema, signal),
});
