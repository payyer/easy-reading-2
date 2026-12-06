import {
  adminBookSchema,
  adminChapterSchema,
  adminSummarySchema,
  paginationSchema,
  qualityItemSchema,
  regenerationSchema,
} from '@easyreading/shared';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
export const adminBooksResponse = z.object({
  data: z.array(adminBookSchema),
  meta: paginationSchema,
});
export const adminQualityResponse = z.object({
  data: z.array(qualityItemSchema),
  meta: paginationSchema,
});
export const adminSummariesResponse = z.object({
  data: z.array(adminSummarySchema),
});
export const adminChapterResponse = z.object({ data: adminChapterSchema });
export const adminBookResponse = z.object({ data: adminBookSchema });
export const adminPreviewResponse = z.object({ data: regenerationSchema });
export const adminMutation = (path: string, method: string, body?: unknown) =>
  request('/admin' + path, z.unknown(), undefined, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
export const adminBooksOptions = (page: number) =>
  queryOptions({
    queryKey: queryKeys.admin.books(page),
    queryFn: ({ signal }) =>
      request(`/admin/books?page=${page}&limit=12`, adminBooksResponse, signal),
  });
export const adminBookOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.admin.book(id),
    queryFn: ({ signal }) =>
      request(`/admin/books/${id}`, adminBookResponse, signal),
  });
export const adminSummariesOptions = (bookId: string) =>
  queryOptions({
    queryKey: queryKeys.admin.summaries(bookId),
    queryFn: ({ signal }) =>
      request(
        `/admin/books/${bookId}/summaries`,
        adminSummariesResponse,
        signal,
      ),
  });
export const adminChapterOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.admin.chapter(id),
    queryFn: ({ signal }) =>
      request(`/admin/chapters/${id}`, adminChapterResponse, signal),
  });
export const adminQualityOptions = (page: number, failing: boolean) =>
  queryOptions({
    queryKey: queryKeys.admin.quality(page, failing),
    queryFn: ({ signal }) =>
      request(
        `/admin/quality?page=${page}&limit=12&failingOnly=${failing}`,
        adminQualityResponse,
        signal,
      ),
  });
export const regenerateChapter = (id: string) =>
  request(`/admin/chapters/${id}/regenerate`, adminPreviewResponse, undefined, {
    method: 'POST',
    body: '{}',
  });
