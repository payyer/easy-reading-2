import { normalizedWordSchema } from '@easyreading/shared';
import { z } from 'zod';
export function normalizeWord(raw: string) {
  return normalizedWordSchema.safeParse(
    raw.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, ''),
  ).data;
}
const responseSchema = z
  .array(
    z.object({
      phonetic: z.string().optional(),
      phonetics: z
        .array(
          z.object({
            text: z.string().optional(),
            audio: z.string().optional(),
          }),
        )
        .optional(),
      meanings: z
        .array(
          z.object({
            definitions: z
              .array(z.object({ definition: z.string().min(1) }))
              .min(1),
          }),
        )
        .min(1),
    }),
  )
  .min(1);
const definitionSchema = z.object({
  definition: z.string().min(1).max(4000),
  phonetic: z.string().max(500).optional(),
  audio: z
    .url()
    .refine((url) => new URL(url).protocol === 'https:')
    .optional(),
});
export type Definition = z.infer<typeof definitionSchema>;
const storageKey = 'easyreading.dictionary.v1';
const maxEntries = 100;
const persistedSchema = z
  .array(z.tuple([normalizedWordSchema, definitionSchema]))
  .max(maxEntries);
function readStored(): Map<string, Definition> {
  try {
    return new Map(
      persistedSchema.parse(
        JSON.parse(localStorage.getItem(storageKey) ?? '[]'),
      ),
    );
  } catch {
    return new Map();
  }
}
const stored = readStored();
function persist(word: string, definition: Definition) {
  stored.delete(word);
  stored.set(word, definition);
  while (stored.size > maxEntries) stored.delete(stored.keys().next().value!);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...stored]));
  } catch {
    // Memory caching still works when storage is unavailable or full.
  }
}
// Inflight requests and known misses are session-only. Failed requests are evicted.
const cache = new Map<string, Promise<Definition | null>>();
export function lookupWord(raw: string): Promise<Definition | null> {
  const word = normalizeWord(raw);
  if (!word) return Promise.reject(new Error('Từ không hợp lệ.'));
  const existing = cache.get(word);
  if (existing) return existing;
  const saved = stored.get(word);
  if (saved) return Promise.resolve(saved);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const result = (async () => {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: controller.signal },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Không thể tra từ. Vui lòng thử lại.');
    const rows = responseSchema.parse(await response.json());
    const phonetics = rows.flatMap((row) => row.phonetics ?? []);
    const audio = phonetics
      .map((p) => p.audio)
      .find((url) => {
        try {
          return !!url && new URL(url).protocol === 'https:';
        } catch {
          return false;
        }
      });
    const definition = definitionSchema.parse({
      definition: rows[0]!.meanings[0]!.definitions[0]!.definition,
      phonetic:
        rows.find((r) => r.phonetic?.trim())?.phonetic ??
        phonetics.find((p) => p.text?.trim())?.text,
      audio,
    });
    persist(word, definition);
    return definition;
  })()
    .catch((error) => {
      cache.delete(word);
      throw error;
    })
    .finally(() => clearTimeout(timer));
  cache.set(word, result);
  return result;
}
