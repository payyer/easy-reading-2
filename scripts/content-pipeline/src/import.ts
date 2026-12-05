import { join } from 'node:path';
import { Command } from 'commander';
import { z } from 'zod';
import { bookSchema, levels, outputSchema, slugSchema } from './schemas';
import { readJson, locked } from './state';
import {
  validate,
  validateOverviews,
  loadLexicon,
  tokens,
  type Lexicon,
} from './validator';
import { cliError, isMain, ROOT } from './runtime';
import type { Level } from '../../../packages/shared/src/index';

const artifactSchema = outputSchema.extend({
  order: z.number().int().positive(),
  title: z.string(),
  status: z.enum(['passed', 'pending', 'needs_review']),
});
const manifestSchema = z.object({
  book: bookSchema,
  chapterCount: z.number().int().positive(),
  status: z.enum(['passed', 'pending', 'needs_review']),
  handEdited: z.boolean().default(false),
});
type BookData = z.infer<typeof bookSchema>;
type DbBook = Pick<
  BookData,
  | 'slug'
  | 'gutenbergId'
  | 'title'
  | 'author'
  | 'publishedYear'
  | 'genre'
  | 'description'
  | 'coverUrl'
>;
interface ChapterData {
  order: number;
  title: string;
  content: string;
  quiz: z.infer<typeof outputSchema>['quiz'];
  wordCount: number;
  readabilityScore: number;
  estimatedMinutes: number;
}
// A narrow port lets offline tests exercise the real import logic without a database.
export interface ImportTransaction {
  book: {
    upsert(args: {
      where: { slug: string };
      create: DbBook;
      update: DbBook;
    }): Promise<{ id: string }>;
  };
  summary: {
    upsert(args: {
      where: { bookId_level: { bookId: string; level: Level } };
      create: { bookId: string; level: Level; overview: string };
      update: { overview: string };
    }): Promise<{ id: string }>;
  };
  chapter: {
    upsert(args: {
      where: { summaryId_order: { summaryId: string; order: number } };
      create: ChapterData & { summaryId: string };
      update: ChapterData;
    }): Promise<unknown>;
    findMany(args: {
      where: { summaryId: string; order: { gt: number } };
      select: {
        id: true;
        _count: { select: { readingProgress: true; savedWords: true } };
      };
    }): Promise<
      { id: string; _count: { readingProgress: number; savedWords: number } }[]
    >;
    deleteMany(args: { where: { id: { in: string[] } } }): Promise<unknown>;
  };
}
export interface ImportDatabase {
  $transaction<T>(
    action: (tx: ImportTransaction) => Promise<T>,
    options?: { isolationLevel: 'Serializable' },
  ): Promise<T>;
}
export async function importBook(
  root: string,
  slug: string,
  database: ImportDatabase,
  handFixed = false,
  lexicon?: Lexicon,
): Promise<void> {
  slugSchema.parse(slug);
  await locked(root, async () => {
    const folder = join(root, 'content', slug);
    const manifest = manifestSchema.parse(
      await readJson(join(folder, 'report.json')),
    );
    if (manifest.book.slug !== slug) throw new Error('Manifest slug mismatch');
    if ((manifest.status !== 'passed' || manifest.handEdited) && !handFixed)
      throw new Error(
        'Book incomplete or needs_review. Review all chapters and use --hand-fixed only after manual correction.',
      );
    const lex = lexicon ?? (await loadLexicon(root));
    validateOverviews(manifest.book, lex);
    const chapters: z.infer<typeof artifactSchema>[] = [];
    for (let order = 1; order <= manifest.chapterCount; order++) {
      const chapter = artifactSchema.parse(
        await readJson(
          join(folder, `ch${String(order).padStart(2, '0')}.json`),
        ),
      );
      if (chapter.order !== order) throw new Error('Chapter order mismatch');
      // Hand-fixed waives automated quality thresholds, never missing levels, quiz, or vocabulary.
      if (
        !handFixed &&
        (chapter.status !== 'passed' ||
          levels.some(
            (l) =>
              !validate(
                chapter[l],
                l,
                lex,
                manifest.book.characters.map((c) => c.split(':')[0]!),
              ).pass,
          ))
      )
        throw new Error(`Chapter ${order} needs review`);
      chapters.push(chapter);
    }
    await database.$transaction(
      async (tx) => {
        const {
          slug: bookSlug,
          gutenbergId,
          title,
          author,
          publishedYear,
          genre,
          description,
          coverUrl,
        } = manifest.book;
        const data = {
          slug: bookSlug,
          gutenbergId,
          title,
          author,
          publishedYear,
          genre,
          description,
          coverUrl,
        };
        const book = await tx.book.upsert({
          where: { slug },
          create: data,
          update: data,
        });
        for (const level of levels) {
          const dbLevel = level.toUpperCase() as Level;
          const overview = manifest.book.overviews[level];
          const summary = await tx.summary.upsert({
            where: { bookId_level: { bookId: book.id, level: dbLevel } },
            create: { bookId: book.id, level: dbLevel, overview },
            update: { overview },
          });
          const stale = await tx.chapter.findMany({
            where: { summaryId: summary.id, order: { gt: chapters.length } },
            select: {
              id: true,
              _count: { select: { readingProgress: true, savedWords: true } },
            },
          });
          if (
            stale.some((c) => c._count.readingProgress || c._count.savedWords)
          )
            throw new Error(
              'Stale chapters have user references; import refused to preserve progress and saved words. Resolve chapter mapping manually.',
            );
          await tx.chapter.deleteMany({
            where: { id: { in: stale.map((c) => c.id) } },
          });
          for (const chapter of chapters) {
            const content = chapter[level];
            const wordCount = tokens(content).length;
            const data = {
              order: chapter.order,
              title: chapter.title,
              content,
              quiz: chapter.quiz,
              wordCount,
              readabilityScore: validate(content, level, lex).flesch,
              estimatedMinutes: Math.max(1, Math.ceil(wordCount / 150)),
            };
            await tx.chapter.upsert({
              where: {
                summaryId_order: {
                  summaryId: summary.id,
                  order: chapter.order,
                },
              },
              create: { ...data, summaryId: summary.id },
              update: data,
            });
          }
        }
      },
      { isolationLevel: 'Serializable' },
    );
    console.log(`Imported ${slug}: ${chapters.length} chapters × 3 levels`);
  });
}
if (isMain(import.meta.url)) {
  const cli = new Command()
    .requiredOption('--book <slug>')
    .option(
      '--hand-fixed',
      'Attest every chapter was manually reviewed and corrected',
    );
  cli.parse();
  try {
    const { getPrismaClient, disconnectPrisma } =
      await import('../../../apps/api/src/repositories/prisma');
    try {
      const opts = cli.opts<{ book: string; handFixed?: boolean }>();
      await importBook(ROOT, opts.book, getPrismaClient(), opts.handFixed);
    } finally {
      await disconnectPrisma();
    }
  } catch (error) {
    cliError(error);
  }
}
