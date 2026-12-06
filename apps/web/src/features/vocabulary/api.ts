import {
  okResponseSchema,
  savedWordResponseSchema,
  wordsResponseSchema,
  type SaveWord,
} from '@easyreading/shared';
import { queryOptions } from '@tanstack/react-query';
import { request } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
export const wordsOptions = (id: string, after = '') =>
  queryOptions({
    queryKey: queryKeys.user.wordsPage(id, after),
    queryFn: ({ signal }) =>
      request(
        `/me/words${after ? `?after=${encodeURIComponent(after)}` : ''}`,
        wordsResponseSchema,
        signal,
      ),
  });
// Toàn bộ từ đã lưu (đi hết các trang), dùng để đánh dấu từ trong trang đọc.
export const wordMarksOptions = (id: string | undefined) =>
  queryOptions({
    queryKey: queryKeys.user.wordMarks(id),
    queryFn: async ({ client }) => {
      const saved: string[] = [];
      let after = '';
      do {
        const page = await client.fetchQuery(wordsOptions(id!, after));
        saved.push(...page.data.map((row) => row.word));
        after = page.next ?? '';
      } while (after);
      return saved;
    },
  });
export const saveWord = (input: SaveWord) =>
  request('/me/words', savedWordResponseSchema, undefined, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
export const masterWord = (word: string, mastered: boolean) =>
  request(
    `/me/words/${encodeURIComponent(word)}`,
    savedWordResponseSchema,
    undefined,
    { method: 'PATCH', body: JSON.stringify({ mastered }) },
  );
export const deleteWord = (word: string) =>
  request(
    `/me/words/${encodeURIComponent(word)}`,
    okResponseSchema,
    undefined,
    { method: 'DELETE' },
  );
