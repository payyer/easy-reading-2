import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';
import { outputSchema, type Job } from './schemas';
import { readJson, saveJob } from './state';

const editableSchema = outputSchema.partial().extend({
  order: z.number().int().positive(),
  title: z.string().min(1),
  hash: z.string(),
});

/** Canonical JSON ignores whitespace/key ordering while detecting value edits. */
export function artifactDigest(value: unknown): string {
  function canonical(input: unknown): unknown {
    if (Array.isArray(input)) return input.map(canonical);
    if (input && typeof input === 'object')
      return Object.fromEntries(
        Object.entries(input)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([k, v]) => [k, canonical(v)]),
      );
    return input;
  }
  return createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');
}
export function artifactPath(
  root: string,
  slug: string,
  order: number,
): string {
  return join(
    root,
    'content',
    slug,
    `ch${String(order).padStart(2, '0')}.json`,
  );
}

/** Reconcile edits before receiving results or deciding whether a repair should be paid for. */
export async function syncArtifacts(
  root: string,
  job: Job,
): Promise<Set<number>> {
  const protectedOrders = new Set<number>();
  for (const chapter of job.chapters) {
    let raw: Record<string, unknown>;
    try {
      raw = z
        .record(z.string(), z.unknown())
        .parse(
          await readJson(artifactPath(root, job.book.slug, chapter.order)),
        );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw new Error(
        `Chapter ${chapter.order} artifact is invalid; preserved on disk. Correct it before continuing.`,
      );
    }
    const { generatedDigest, ...body } = raw;
    // Legacy files without a digest cannot safely be assumed to be unedited.
    if (
      typeof generatedDigest === 'string' &&
      generatedDigest === artifactDigest(body) &&
      !chapter.handEdited
    )
      continue;
    const parsed = editableSchema.safeParse(raw);
    if (!parsed.success)
      throw new Error(
        `Chapter ${chapter.order} hand-edited artifact is invalid; preserved on disk. Correct its output schema before continuing.`,
      );
    const data = parsed.data;
    if (data.order !== chapter.order || data.hash !== chapter.hash)
      throw new Error(
        `Chapter ${chapter.order} artifact identity changed; preserved on disk. Restore order/hash before continuing.`,
      );
    protectedOrders.add(chapter.order);
    chapter.handEdited = true;
    chapter.title = data.title;
    chapter.values = {
      beginner: data.beginner,
      intermediate: data.intermediate,
      advanced: data.advanced,
    };
    chapter.keyVocabulary = data.keyVocabulary;
    chapter.quiz = data.quiz;
  }
  await saveJob(root, job);
  return protectedOrders;
}
