import { join } from 'node:path';
import { atomic } from './state';
import { cacheResult, invalidateCached } from './cache';
import { artifactDigest, artifactPath, syncArtifacts } from './artifacts';
import { levels, outputSchema, type Job } from './schemas';
import { validate, type Lexicon } from './validator';
export async function materialize(
  root: string,
  job: Job,
  lexicon: Lexicon,
): Promise<void> {
  const protectedOrders = await syncArtifacts(root, job);
  const rows = [];
  for (const chapter of job.chapters) {
    const metrics = Object.fromEntries(
      levels.map((l) => [
        l,
        validate(
          chapter.values[l] ?? '',
          l,
          lexicon,
          job.book.characters.map((c) => c.split(':')[0]!),
        ),
      ]),
    );
    const complete =
      levels.every((l) => chapter.values[l] && metrics[l]!.pass) &&
      !!chapter.quiz &&
      !!chapter.keyVocabulary;
    for (const level of levels)
      rows.push({
        chapter: chapter.order,
        level,
        ...metrics[level]!,
        handEdited: chapter.handEdited,
        retries: Math.max(
          0,
          job.batches
            .flatMap((b) => b.requests)
            .filter(
              (r) =>
                r.chapter === chapter.order && (!r.level || r.level === level),
            ).length - 1,
        ),
        status: complete
          ? 'passed'
          : chapter.needsReview || chapter.handEdited
            ? 'needs_review'
            : 'pending',
      });
    // Save partial passing levels as well; import separately requires the full manifest and all levels.
    const artifact = {
      order: chapter.order,
      sourceChapter: chapter.sourceChapter,
      part: chapter.part,
      title: chapter.title,
      hash: chapter.hash,
      status: complete
        ? 'passed'
        : chapter.needsReview || chapter.handEdited
          ? 'needs_review'
          : 'pending',
      ...chapter.values,
      keyVocabulary: chapter.keyVocabulary,
      quiz: chapter.quiz,
      metrics,
    };
    if (!protectedOrders.has(chapter.order))
      await atomic(artifactPath(root, job.book.slug, chapter.order), {
        ...artifact,
        generatedDigest: artifactDigest(artifact),
      });
    if (complete)
      await cacheResult(
        root,
        chapter.hash,
        outputSchema.parse({
          ...chapter.values,
          keyVocabulary: chapter.keyVocabulary,
          quiz: chapter.quiz,
        }),
      );
    else if (chapter.handEdited) await invalidateCached(root, chapter.hash);
  }
  const usage = job.usage.reduce(
    (a, u) => ({
      input: a.input + u.input,
      output: a.output + u.output,
      cacheRead: a.cacheRead + u.cacheRead,
      cacheWrite: a.cacheWrite + u.cacheWrite,
      cost: a.cost + u.cost,
    }),
    { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 },
  );
  await atomic(join(root, 'content', job.book.slug, 'report.json'), {
    book: job.book,
    model: job.model,
    provider: job.provider,
    promptVersion: job.promptVersion,
    chapterCount: job.chapters.length,
    handEdited: job.chapters.some((c) => c.handEdited),
    status: rows.every((r) => r.status === 'passed')
      ? 'passed'
      : rows.some((r) => r.status === 'needs_review')
        ? 'needs_review'
        : 'pending',
    rows,
    usage,
    usageCalls: job.usage,
  });
  console.table(
    rows.map((r) => ({
      chapter: r.chapter,
      level: r.level,
      mean: r.meanSentenceLength.toFixed(2),
      flesch: r.flesch.toFixed(2),
      offList: `${(r.offListRatio * 100).toFixed(2)}%`,
      pass: r.pass,
      retries: r.retries,
      status: r.status,
    })),
  );
  console.log(
    `Tokens: input=${usage.input}, output=${usage.output}, cacheRead=${usage.cacheRead}, cacheWrite=${usage.cacheWrite}; USD ${usage.cost.toFixed(6)}`,
  );
}
