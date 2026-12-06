import { chapterResponseSchema } from '@easyreading/shared';
import { queryOptions } from '@tanstack/react-query';
import { request } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
export const chapterOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.chapter(id),
    queryFn: ({ signal }) =>
      request(
        `/chapters/${encodeURIComponent(id)}`,
        chapterResponseSchema,
        signal,
      ),
  });
