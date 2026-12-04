import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { z } from 'zod';
import { bookSchema, slugSchema, type Book } from './schemas';
import { readJson } from './state';
import { safeErrorMessage } from './providers/errors';
export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export function isMain(url: string): boolean {
  return (
    !!process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === url
  );
}
export async function books(root = ROOT): Promise<Book[]> {
  return z
    .array(bookSchema)
    .parse(await readJson(join(root, 'books.config.json')));
}
export async function findBook(slug: string, root = ROOT): Promise<Book> {
  slugSchema.parse(slug);
  const book = (await books(root)).find((b) => b.slug === slug);
  if (!book) throw new Error(`Unknown book ${slug}`);
  return book;
}
// Print useful, redacted diagnostics without dumping SDK objects or headers.
export function cliError(error: unknown): void {
  console.error(
    error instanceof z.ZodError
      ? 'Invalid configuration or content; check schemas.'
      : safeErrorMessage(error),
  );
  process.exitCode = 1;
}
