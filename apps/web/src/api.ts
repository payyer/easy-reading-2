import { queryOptions } from '@tanstack/react-query';
import {
  bookResponseSchema,
  booksResponseSchema,
  chapterResponseSchema,
  genresResponseSchema,
  summaryResponseSchema,
  errorResponseSchema,
  type Level,
  type BooksQuery,
} from '@easyreading/shared';
import type { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
function isAbortError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'AbortError'
  );
}
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { signal });
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Cannot reach the library. Check your connection and try again.',
    );
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'The library returned an unreadable response.',
    );
  }
  if (!response.ok) {
    const parsed = errorResponseSchema.safeParse(body);
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.error.code : 'INVALID_RESPONSE',
      parsed.success
        ? parsed.data.error.message
        : 'The library returned an unexpected error.',
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'The library returned unexpected data. Please try again.',
    );
  return parsed.data;
}
export const booksOptions = (query: BooksQuery) =>
  queryOptions({
    queryKey: ['books', query],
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
    queryKey: ['book', slug],
    queryFn: ({ signal }) =>
      request(`/books/${encodeURIComponent(slug)}`, bookResponseSchema, signal),
  });
export const summaryOptions = (slug: string, level: Level) =>
  queryOptions({
    queryKey: ['summary', slug, level],
    queryFn: ({ signal }) =>
      request(
        `/books/${encodeURIComponent(slug)}/summaries/${level}`,
        summaryResponseSchema,
        signal,
      ),
  });
export const chapterOptions = (id: string) =>
  queryOptions({
    queryKey: ['chapter', id],
    queryFn: ({ signal }) =>
      request(
        `/chapters/${encodeURIComponent(id)}`,
        chapterResponseSchema,
        signal,
      ),
  });
export const genresOptions = queryOptions({
  queryKey: ['genres'],
  queryFn: ({ signal }) => request('/genres', genresResponseSchema, signal),
});
