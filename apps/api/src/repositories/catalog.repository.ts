import { storedQuizSchema } from '@easyreading/shared';
import type {
  Book,
  BookDetail,
  BooksQuery,
  Chapter,
  Genre,
  Level,
  Summary,
} from '@easyreading/shared';
import type { PrismaClient, Prisma } from '../generated/prisma/client';
import { getPrismaClient } from './prisma';

export interface CatalogRepository {
  listBooks(query: BooksQuery): Promise<{ books: Book[]; total: number }>;
  findBook(slug: string): Promise<BookDetail | null>;
  findSummary(slug: string, level: Level): Promise<Summary | null>;
  findChapter(id: string): Promise<Chapter | null>;
  listGenres(): Promise<Genre[]>;
}

export const bookSelect = {
  slug: true,
  title: true,
  author: true,
  publishedYear: true,
  genre: true,
  description: true,
  coverUrl: true,
  gutenbergId: true,
} satisfies Prisma.BookSelect;
export const chapterSelect = {
  id: true,
  order: true,
  title: true,
  wordCount: true,
  readabilityScore: true,
  estimatedMinutes: true,
} satisfies Prisma.ChapterSelect;

/** PostgreSQL contains/insensitive equals use ILIKE, including its escape syntax. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
export function booksWhere(query: BooksQuery): Prisma.BookWhereInput {
  return {
    ...(query.q
      ? {
          OR: [
            { title: { contains: escapeLike(query.q), mode: 'insensitive' } },
            { author: { contains: escapeLike(query.q), mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(query.genre
      ? { genre: { equals: escapeLike(query.genre), mode: 'insensitive' } }
      : {}),
  };
}
export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly client: () => PrismaClient = getPrismaClient) {}
  async listBooks(query: BooksQuery) {
    const prisma = this.client();
    const where = booksWhere(query);
    // A single MVCC snapshot keeps count and page consistent during imports.
    return prisma.$transaction(
      async (tx) => {
        const total = await tx.book.count({ where });
        const books = await tx.book.findMany({
          where,
          select: bookSelect,
          orderBy: [{ title: 'asc' }, { id: 'asc' }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        });
        return { books, total };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  async findBook(slug: string): Promise<BookDetail | null> {
    const book = await this.client().book.findUnique({
      where: { slug },
      select: { ...bookSelect, summaries: { select: { level: true } } },
    });
    if (!book) return null;
    const { summaries, ...details } = book;
    const levels: Level[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
    return {
      ...details,
      levels: levels.filter((level) =>
        summaries.some((s) => s.level === level),
      ),
    };
  }
  async findSummary(slug: string, level: Level): Promise<Summary | null> {
    return this.client().summary.findFirst({
      where: { book: { slug }, level },
      select: {
        level: true,
        overview: true,
        chapters: { select: chapterSelect, orderBy: { order: 'asc' } },
      },
    });
  }
  async findChapter(id: string): Promise<Chapter | null> {
    return this.client().$transaction(
      async (tx) => {
        const chapter = await tx.chapter.findUnique({
          where: { id },
          select: {
            ...chapterSelect,
            content: true,
            quiz: true,
            summaryId: true,
            summary: {
              select: {
                level: true,
                book: { select: { slug: true, title: true } },
              },
            },
          },
        });
        if (!chapter) return null;
        const [previous, next] = await Promise.all([
          tx.chapter.findFirst({
            where: {
              summaryId: chapter.summaryId,
              order: { lt: chapter.order },
            },
            orderBy: { order: 'desc' },
            select: { id: true },
          }),
          tx.chapter.findFirst({
            where: {
              summaryId: chapter.summaryId,
              order: { gt: chapter.order },
            },
            orderBy: { order: 'asc' },
            select: { id: true },
          }),
        ]);
        const { summaryId, summary, ...details } = chapter;
        void summaryId;
        return {
          ...details,
          quiz: storedQuizSchema.safeParse(details.quiz).data ?? [],
          book: summary.book,
          level: summary.level,
          previousChapterId: previous?.id ?? null,
          nextChapterId: next?.id ?? null,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  async listGenres(): Promise<Genre[]> {
    const groups = await this.client().book.groupBy({
      by: ['genre'],
      _count: { _all: true },
      orderBy: { genre: 'asc' },
    });
    return groups.map((group) => ({
      name: group.genre,
      bookCount: group._count._all,
    }));
  }
}
