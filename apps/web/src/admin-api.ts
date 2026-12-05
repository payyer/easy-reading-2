import { z } from 'zod';
import {
  adminBookSchema,
  adminSummarySchema,
  adminChapterSchema,
  qualityItemSchema,
  regenerationSchema,
  paginationSchema,
} from '@easyreading/shared';
import { request } from './api';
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
