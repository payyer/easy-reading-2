import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Command } from 'commander';
import { z } from 'zod';
import { locked, readJob, saveJob } from './state';
import { levels, outputSchema, slugSchema, type Job } from './schemas';
import { PROMPT_VERSION } from './prompts';
import { request, send } from './submit';
import { validate, loadLexicon, type Lexicon } from './validator';
import { materialize } from './report';
import type { LLMProvider, LLMResult } from './providers/types';
import { createProvider } from './providers/factory';
import { cliError, isMain, ROOT } from './runtime';
import { syncArtifacts } from './artifacts';

function apply(
  job: Job,
  r: Job['batches'][number]['requests'][number],
  result: LLMResult,
): void {
  const chapter = job.chapters.find((c) => c.order === r.chapter)!;
  if (result.usage) job.usage.push(result.usage);
  r.processed = true;
  // Account for late paid responses without replacing a human edit.
  if (chapter.handEdited) return;
  try {
    if (result.type !== 'succeeded') throw new Error(result.type);
    if (result.stopReason !== 'end_turn')
      throw new Error(`Incomplete stop reason ${result.stopReason}`);
    const parsed: unknown = JSON.parse(result.text ?? '');
    if (r.level) {
      const value = z.object({ [r.level]: z.string().min(1) }).parse(parsed);
      chapter.values[r.level] = value[r.level];
    } else {
      const value = outputSchema.parse(parsed);
      chapter.values = {
        beginner: value.beginner,
        intermediate: value.intermediate,
        advanced: value.advanced,
      };
      chapter.keyVocabulary = value.keyVocabulary;
      chapter.quiz = value.quiz;
    }
  } catch {
    chapter.failures++;
    if (chapter.failures > 2) chapter.needsReview = true;
  }
}
export async function collect(
  root: string,
  slug: string,
  provider: LLMProvider,
  model: string,
  lexicon?: Lexicon,
  attach?: string,
): Promise<boolean> {
  return locked(root, async () => {
    const job = await readJob(root, slug);
    const lex = lexicon ?? (await loadLexicon(root));
    if (
      job.provider !== provider.name ||
      job.model !== model ||
      job.promptVersion !== PROMPT_VERSION
    )
      throw new Error(
        'Job provider/model/prompt mismatch; use the original configuration.',
      );
    const uncertain = job.batches.filter((b) => !b.id);
    if (attach) {
      if (uncertain.length !== 1)
        throw new Error('Expected exactly one uncertain intent');
      uncertain[0]!.id = attach;
      await saveJob(root, job);
    } else if (uncertain.length)
      throw new Error(
        'Uncertain submission; use --attach-batch after matching custom IDs in Console.',
      );
    await syncArtifacts(root, job);
    let unfinished = false;
    for (const batch of job.batches) {
      if (batch.requests.every((r) => r.processed)) continue;
      const status = await provider.getBatchStatus(batch.id!);
      console.log(`${slug}: ${batch.id} ${JSON.stringify(status.progress)}`);
      if (!status.ended) {
        unfinished = true;
        continue;
      }
      for await (const result of provider.getBatchResults(batch.id!)) {
        const r = batch.requests.find((r) => r.id === result.id);
        if (!r)
          throw new Error('Result custom_id does not match persisted intent');
        if (r.processed) continue;
        apply(job, r, result);
        await saveJob(root, job);
      }
      // An ended batch with missing results is a bounded failure, never an unbounded wait.
      for (const r of batch.requests.filter((r) => !r.processed)) {
        apply(job, r, { id: r.id, type: 'expired' });
        await saveJob(root, job);
      }
    }
    if (!unfinished) {
      const pending = [];
      for (const chapter of job.chapters) {
        if (chapter.needsReview || chapter.handEdited) continue;
        if (
          !levels.every((l) => chapter.values[l]) ||
          !chapter.quiz ||
          !chapter.keyVocabulary
        ) {
          pending.push(
            request(chapter.order, undefined, [
              'Previous result failed transport or JSON schema validation',
            ]),
          );
          continue;
        }
        for (const level of levels) {
          const checked = validate(
            chapter.values[level]!,
            level,
            lex,
            job.book.characters.map((c) => c.split(':')[0]!),
          );
          if (checked.pass) continue;
          if (chapter.repairs[level] >= 2) {
            chapter.needsReview = true;
            continue;
          }
          chapter.repairs[level]++;
          pending.push(request(chapter.order, level, checked.reasons));
        }
      }
      await saveJob(root, job);
      if (pending.length) {
        await send(root, job, provider, pending);
        unfinished = true;
      }
    }
    await materialize(root, job, lex);
    return unfinished;
  });
}
export async function collectAll(
  root: string,
  provider: LLMProvider,
  model: string,
  options: { book?: string; attachBatch?: string } = {},
  lexicon?: Lexicon,
): Promise<boolean> {
  if (options.attachBatch && !options.book)
    throw new Error('--attach-batch requires --book');
  const slugs = options.book
    ? [slugSchema.parse(options.book)]
    : (await readdir(join(root, 'jobs')))
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -5));
  let pending = false;
  for (const slug of slugs)
    pending =
      (await collect(
        root,
        slug,
        provider,
        model,
        lexicon,
        options.attachBatch,
      )) || pending;
  return pending;
}
if (isMain(import.meta.url)) {
  const cli = new Command()
    .option('--book <slug>')
    .option('--wait')
    .option('--attach-batch <id>');
  cli.parse();
  try {
    const opts = cli.opts<{
      book?: string;
      wait?: boolean;
      attachBatch?: string;
    }>();
    if (opts.attachBatch && !opts.book)
      throw new Error('--attach-batch requires --book');
    const { provider, model } = createProvider();
    let polling = true;
    while (polling) {
      polling = await collectAll(ROOT, provider, model, opts);
      opts.attachBatch = undefined;
      if (!opts.wait) break;
      if (polling) await new Promise((resolve) => setTimeout(resolve, 60000));
    }
  } catch (error) {
    cliError(error);
  }
}
