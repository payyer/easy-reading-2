import { createHash } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { atomic, readJson } from './state';
import { outputSchema, type Output } from './schemas';
export function contentHash(
  text: string,
  version: string,
  model: string,
): string {
  return createHash('sha256')
    .update(JSON.stringify([text, version, model]))
    .digest('hex');
}
export async function cached(
  root: string,
  hash: string,
): Promise<Output | undefined> {
  try {
    return outputSchema.parse(
      await readJson(join(root, 'cache', 'results', `${hash}.json`)),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
}
export async function cacheResult(
  root: string,
  hash: string,
  value: Output,
): Promise<void> {
  await atomic(
    join(root, 'cache', 'results', `${hash}.json`),
    outputSchema.parse(value),
  );
}
export async function invalidateCached(
  root: string,
  hash: string,
): Promise<void> {
  await rm(join(root, 'cache', 'results', `${hash}.json`), { force: true });
}
