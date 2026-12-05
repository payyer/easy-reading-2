import { queryOptions } from '@tanstack/react-query';
import {
  wordsResponseSchema,
  savedWordResponseSchema,
  okResponseSchema,
  type SaveWord,
} from '@easyreading/shared';
import { request } from './api';
export const wordsOptions = (id: string, after = '') =>
  queryOptions({
    queryKey: ['user', id, 'words', after],
    queryFn: ({ signal }) =>
      request(
        `/me/words${after ? `?after=${encodeURIComponent(after)}` : ''}`,
        wordsResponseSchema,
        signal,
      ),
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
