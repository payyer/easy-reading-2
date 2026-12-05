import { queryOptions } from '@tanstack/react-query';
import {
  bookmarksResponseSchema,
  continueResponseSchema,
} from '@easyreading/shared';
import { request } from './api';
export const bookmarksOptions = (id: string) =>
  queryOptions({
    queryKey: ['user', id, 'bookmarks'],
    queryFn: ({ signal }) =>
      request('/me/bookmarks', bookmarksResponseSchema, signal),
  });
export const continueOptions = (id: string) =>
  queryOptions({
    queryKey: ['user', id, 'continue'],
    queryFn: ({ signal }) =>
      request('/me/continue-reading', continueResponseSchema, signal),
  });
