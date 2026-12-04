import { randomUUID } from 'node:crypto';
import { Command } from 'commander';
import { z } from 'zod';
import { cached, contentHash } from './cache';
import { download } from './gutenberg';
import { splitChapters } from './splitter';
import { locked, readJob, saveJob } from './state';
import { levels, type Book, type Job, type RequestState } from './schemas';
import { prompt, PROMPT_VERSION, responseSchema } from './prompts';
import type { LLMProvider } from './providers/types';
import { createProvider } from './providers/factory';
import { cliError, findBook, isMain, ROOT } from './runtime';
import {
  loadLexicon,
  validate,
  validateOverviews,
  type Lexicon,
} from './validator';
import { materialize } from './report';
import { isDefinitiveRejection } from './providers/errors';
import { syncArtifacts } from './artifacts';

export function request(
  chapter: number,
  level?: RequestState['level'],
  errors: string[] = [],
): RequestState {
  return {
    id: `ch${chapter}_${randomUUID().replaceAll('-', '')}`,
    chapter,
    level,
    errors,
    processed: false,
  };
}
export async function send(
  root: string,
  job: Job,
  provider: LLMProvider,
  requests: RequestState[],
): Promise<void> {
  if (!requests.length) return;
  if (job.batches.some((b) => !b.id))
    throw new Error(
      'Uncertain submission: attach the existing batch ID before continuing.',
    );
  const batch: Job['batches'][number] = { requests };
  job.batches.push(batch);
  // Durable intent BEFORE the only paid side effect. Never automatically repeat an uncertain call.
  await saveJob(root, job);
  try {
    batch.id = await provider.submitBatch(
      requests.map((r) => {
        const chapter = job.chapters.find((c) => c.order === r.chapter)!;
        return {
          id: r.id,
          prompt: prompt(job.book, chapter, r.level, r.errors),
          schema: z.toJSONSchema(responseSchema(r.level)),
        };
      }),
    );
  } catch (error) {
    if (isDefinitiveRejection(error)) {
      job.batches.pop();
      for (const r of requests)
        if (r.level)
          job.chapters.find((c) => c.order === r.chapter)!.repairs[r.level] =
            Math.max(
              0,
              job.chapters.find((c) => c.order === r.chapter)!.repairs[
                r.level
              ] - 1,
            );
      await saveJob(root, job);
    }
    throw error;
  }
  await saveJob(root, job);
  console.log(`Stored batch ${batch.id}`);
}
export async function submit(
  root: string,
  book: Book,
  provider: LLMProvider,
  model: string,
  source?: string,
  lexicon?: Lexicon,
): Promise<Job> {
  return locked(root, async () => {
    let existing: Job | undefined;
    try {
      existing = await readJob(root, book.slug);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    if (existing) {
      if (
        existing.provider !== provider.name ||
        existing.model !== model ||
        existing.promptVersion !== PROMPT_VERSION
      )
        throw new Error(
          'Job provider/model/prompt mismatch; use the original configuration.',
        );
      if (existing.batches.some((b) => !b.id))
        throw new Error(
          'Uncertain submission: recover with collect --attach-batch.',
        );
      const lex = lexicon ?? (await loadLexicon(root));
      await materialize(root, existing, lex);
      if (existing.batches.length === 0) {
        const pending = existing.chapters
          .filter((c) => !c.handEdited && !levels.every((l) => c.values[l]))
          .map((c) => request(c.order));
        await send(root, existing, provider, pending);
      }
      console.log('Job already exists; use collect.');
      return existing;
    }
    const lex = lexicon ?? (await loadLexicon(root));
    validateOverviews(book, lex);
    const chapters = splitChapters(
      source ?? (await download(root, book.gutenbergId)),
      book.chapterRegex,
      book.expectedChapters,
    );
    const job: Job = {
      version: 1,
      book,
      provider: provider.name,
      model,
      promptVersion: PROMPT_VERSION,
      chapters: [],
      batches: [],
      usage: [],
    };
    for (const chapter of chapters) {
      const hash = contentHash(
        chapter.text,
        PROMPT_VERSION,
        `${provider.name}/${model}`,
      );
      const hit = await cached(root, hash);
      const valid =
        hit &&
        levels.every(
          (l) =>
            validate(
              hit[l],
              l,
              lex,
              book.characters.map((c) => c.split(':')[0]!),
            ).pass,
        );
      job.chapters.push({
        ...chapter,
        hash,
        values: valid
          ? {
              beginner: hit.beginner,
              intermediate: hit.intermediate,
              advanced: hit.advanced,
            }
          : {},
        keyVocabulary: valid ? hit.keyVocabulary : undefined,
        quiz: valid ? hit.quiz : undefined,
        repairs: { beginner: 0, intermediate: 0, advanced: 0 },
        failures: 0,
        needsReview: false,
        handEdited: false,
      });
    }
    await syncArtifacts(root, job);
    // An empty checkpoint can resume after a crash before the first submission intent.
    const pending = job.chapters
      .filter((c) => !c.handEdited && !c.values.beginner)
      .map((c) => request(c.order));
    if (pending.length) await send(root, job, provider, pending);
    else await saveJob(root, job);
    await materialize(root, job, lex);
    return job;
  });
}
if (isMain(import.meta.url)) {
  const cli = new Command().requiredOption('--book <slug>');
  cli.parse();
  try {
    const { provider, model } = createProvider();
    await submit(
      ROOT,
      await findBook(cli.opts<{ book: string }>().book),
      provider,
      model,
    );
  } catch (error) {
    cliError(error);
  }
}
