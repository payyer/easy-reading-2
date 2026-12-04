import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { bookSchema, jobSchema, slugSchema, type Job } from './schemas';
export async function atomic(path: string, value: unknown): Promise<void> {
  await atomicText(path, JSON.stringify(value, null, 2) + '\n');
}
export async function atomicText(path: string, value: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  const file = await open(temp, 'wx');
  try {
    await file.writeFile(value);
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(temp, path);
}
export async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'));
}
export function jobPath(root: string, slug: string): string {
  return join(root, 'jobs', `${slugSchema.parse(slug)}.json`);
}
export async function readJob(root: string, slug: string): Promise<Job> {
  // Upgrade earlier v1 checkpoints without discarding their batch IDs or usage.
  const raw = z
    .object({ book: bookSchema.partial({ overviews: true }) })
    .passthrough()
    .parse(await readJson(jobPath(root, slug)));
  if (!raw.book.overviews) {
    const configured = z
      .array(bookSchema)
      .parse(await readJson(join(root, 'books.config.json')))
      .find((b) => b.slug === raw.book.slug);
    if (!configured)
      throw new Error('Missing configured overviews for legacy job');
    raw.book.overviews = configured.overviews;
  }
  return jobSchema.parse(raw);
}
export async function saveJob(root: string, job: Job): Promise<void> {
  await atomic(jobPath(root, job.book.slug), job);
}
export async function locked<T>(
  root: string,
  action: () => Promise<T>,
): Promise<T> {
  await mkdir(join(root, 'jobs'), { recursive: true });
  const path = join(root, 'jobs', '.lock');
  let file;
  try {
    file = await open(path, 'wx');
  } catch {
    throw new Error(
      'Pipeline locked. After verifying no process is running, remove jobs/.lock.',
    );
  }
  try {
    await file.writeFile(JSON.stringify({ pid: process.pid }));
    return await action();
  } finally {
    await file.close();
    await rm(path);
  }
}
