import {
  bookmarksResponseSchema,
  continueResponseSchema,
  okResponseSchema,
} from '@easyreading/shared';
import { queryOptions } from '@tanstack/react-query';
import { request } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
export const bookmarksOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.user.bookmarks(id),
    queryFn: ({ signal }) =>
      request('/me/bookmarks', bookmarksResponseSchema, signal),
  });
export const continueOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.user.continueReading(id),
    queryFn: ({ signal }) =>
      request('/me/continue-reading', continueResponseSchema, signal),
  });
export const setBookmark = (slug: string, bookmarked: boolean) =>
  request(`/me/bookmarks/${slug}`, okResponseSchema, undefined, {
    method: bookmarked ? 'PUT' : 'DELETE',
    body: '{}',
  });
