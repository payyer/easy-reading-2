import {
  storedQuizSchema,
  type AdminBook,
  type AdminBookInput,
  type AdminChapter,
  type AdminChapterInput,
  type AdminSummary,
  type AdminSummaryInput,
  type Level,
} from '@easyreading/shared';
import type { PrismaClient } from '../generated/prisma/client';
import { getPrismaClient } from './prisma';
export type ChapterWrite = AdminChapterInput &
  Pick<AdminChapter, 'wordCount' | 'readabilityScore' | 'estimatedMinutes'>;
export type ChapterContext = AdminChapter & {
  summary: {
    level: Level;
    bookId: string;
    book: { title: string; author: string; slug: string };
  };
};
export interface AdminRepository {
  listBooks(
    page: number,
    limit: number,
  ): Promise<{ data: AdminBook[]; total: number }>;
  findBook(id: string): Promise<AdminBook | null>;
  createBook(data: AdminBookInput): Promise<AdminBook>;
  updateBook(id: string, data: Partial<AdminBookInput>): Promise<AdminBook>;
  deleteBook(id: string): Promise<void>;
  listSummaries(bookId: string): Promise<AdminSummary[]>;
  findSummary(
    id: string,
  ): Promise<{ id: string; bookId: string; level: Level } | null>;
  createSummary(bookId: string, data: AdminSummaryInput): Promise<unknown>;
  updateSummary(id: string, overview: string): Promise<unknown>;
  deleteSummary(id: string): Promise<void>;
  findChapter(id: string): Promise<ChapterContext | null>;
  findAdvanced(
    bookId: string,
    order: number,
  ): Promise<{ content: string } | null>;
  createChapter(summaryId: string, data: ChapterWrite): Promise<AdminChapter>;
  updateChapter(id: string, data: Partial<ChapterWrite>): Promise<AdminChapter>;
  deleteChapter(id: string): Promise<void>;
  scanChapters(
    after: string | undefined,
    take: number,
  ): Promise<ChapterContext[]>;
}
const contextInclude = {
  summary: {
    select: {
      level: true,
      bookId: true,
      book: { select: { title: true, author: true, slug: true } },
    },
  },
} as const;
const quiz = <T extends { quiz: unknown }>(row: T) => ({
  ...row,
  quiz: storedQuizSchema.parse(row.quiz),
});
export class PrismaAdminRepository implements AdminRepository {
  constructor(private readonly client: () => PrismaClient = getPrismaClient) {}
  async listBooks(page: number, limit: number) {
    return this.client().$transaction(
      async (tx) => ({
        data: await tx.book.findMany({
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ title: 'asc' }, { id: 'asc' }],
        }),
        total: await tx.book.count(),
      }),
      { isolationLevel: 'RepeatableRead' },
    );
  }
  findBook(id: string) {
    return this.client().book.findUnique({ where: { id } });
  }
  createBook(data: AdminBookInput) {
    return this.client().book.create({ data });
  }
  updateBook(id: string, data: Partial<AdminBookInput>) {
    return this.client().book.update({ where: { id }, data });
  }
  async deleteBook(id: string) {
    await this.client().book.delete({ where: { id } });
  }
  async listSummaries(bookId: string) {
    return (
      await this.client().summary.findMany({
        where: { bookId },
        orderBy: { level: 'asc' },
        include: { chapters: { orderBy: { order: 'asc' } } },
      })
    ).map((s) => ({ ...s, chapters: s.chapters.map(quiz) }));
  }
  findSummary(id: string) {
    return this.client().summary.findUnique({
      where: { id },
      select: { id: true, bookId: true, level: true },
    });
  }
  createSummary(bookId: string, data: AdminSummaryInput) {
    return this.client().summary.create({ data: { ...data, bookId } });
  }
  updateSummary(id: string, overview: string) {
    return this.client().summary.update({ where: { id }, data: { overview } });
  }
  async deleteSummary(id: string) {
    await this.client().summary.delete({ where: { id } });
  }
  async findChapter(id: string) {
    const row = await this.client().chapter.findUnique({
      where: { id },
      include: contextInclude,
    });
    return row ? quiz(row) : null;
  }
  findAdvanced(bookId: string, order: number) {
    return this.client().chapter.findFirst({
      where: { order, summary: { bookId, level: 'ADVANCED' } },
      select: { content: true },
    });
  }
  async createChapter(summaryId: string, data: ChapterWrite) {
    return quiz(
      await this.client().chapter.create({ data: { ...data, summaryId } }),
    );
  }
  async updateChapter(id: string, data: Partial<ChapterWrite>) {
    return quiz(await this.client().chapter.update({ where: { id }, data }));
  }
  async deleteChapter(id: string) {
    await this.client().chapter.delete({ where: { id } });
  }
  async scanChapters(after: string | undefined, take: number) {
    return (
      await this.client().chapter.findMany({
        where: after ? { id: { gt: after } } : {},
        orderBy: { id: 'asc' },
        take,
        include: contextInclude,
      })
    ).map(quiz);
  }
}
