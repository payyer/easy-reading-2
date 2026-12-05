import type {
  SaveWord,
  SavedWord,
  Book,
  ContinueReadingItem,
  ProfilePatch,
  Progress,
  User,
} from '@easyreading/shared';
import type { PrismaClient } from '../generated/prisma/client';
import { ApiError } from '../middleware/http';
import { getPrismaClient } from './prisma';
import { bookSelect } from './catalog.repository';

const wordSelect = {
  word: true,
  definition: true,
  contextSentence: true,
  chapterId: true,
  mastered: true,
} as const;
export type StoredUser = User & { googleSub: string };
export type RefreshRecord = {
  tokenHash: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
};
export type Rotation =
  | { status: 'ok'; userId: string }
  | { status: 'invalid' | 'conflict' | 'reuse' };
export interface UserRepository {
  words(userId: string, after?: string): Promise<SavedWord[]>;
  saveWord(userId: string, input: SaveWord): Promise<SavedWord>;
  masterWord(
    userId: string,
    word: string,
    mastered: boolean,
  ): Promise<SavedWord | null>;
  deleteWord(userId: string, word: string): Promise<void>;
  findGoogleUser(googleSub: string): Promise<StoredUser | null>;
  getUser(id: string): Promise<StoredUser | null>;
  createUser(
    input: Pick<StoredUser, 'email' | 'googleSub' | 'displayName'>,
  ): Promise<StoredUser>;
  updateEmail(id: string, email: string): Promise<StoredUser>;
  updateUser(id: string, patch: ProfilePatch): Promise<StoredUser>;
  addRefresh(record: RefreshRecord): Promise<void>;
  rotate(
    hash: string,
    replacement: RefreshRecord,
    now: Date,
  ): Promise<Rotation>;
  revoke(hash: string, now: Date): Promise<void>;
  getProgress(userId: string, chapterId: string): Promise<Progress | null>;
  putProgress(
    userId: string,
    chapterId: string,
    percent: number,
  ): Promise<Progress>;
  continueReading(userId: string): Promise<ContinueReadingItem[]>;
  bookmarks(userId: string): Promise<Book[]>;
  bookmark(userId: string, slug: string, enabled: boolean): Promise<boolean>;
}
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly client: () => PrismaClient = getPrismaClient) {}
  words(userId: string, after?: string) {
    return this.client().savedWord.findMany({
      where: { userId, ...(after ? { word: { gt: after } } : {}) },
      orderBy: { word: 'asc' },
      take: 101,
      select: wordSelect,
    });
  }
  async saveWord(userId: string, input: SaveWord) {
    try {
      return await this.client().savedWord.upsert({
        where: { userId_word: { userId, word: input.word } },
        create: { userId, ...input },
        update: input,
        select: wordSelect,
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2003'
      )
        throw new ApiError(404, 'NOT_FOUND', 'Chapter not found');
      throw error;
    }
  }
  async masterWord(userId: string, word: string, mastered: boolean) {
    await this.client().savedWord.updateMany({
      where: { userId, word },
      data: { mastered },
    });
    return this.client().savedWord.findUnique({
      where: { userId_word: { userId, word } },
      select: wordSelect,
    });
  }
  async deleteWord(userId: string, word: string) {
    await this.client().savedWord.deleteMany({ where: { userId, word } });
  }
  findGoogleUser(googleSub: string) {
    return this.client().user.findUnique({ where: { googleSub } });
  }
  getUser(id: string) {
    return this.client().user.findUnique({ where: { id } });
  }
  createUser(input: Pick<StoredUser, 'email' | 'googleSub' | 'displayName'>) {
    return this.client().user.create({ data: { ...input, role: 'USER' } });
  }
  updateEmail(id: string, email: string) {
    return this.client().user.update({ where: { id }, data: { email } });
  }
  updateUser(id: string, patch: ProfilePatch) {
    return this.client().user.update({ where: { id }, data: patch });
  }
  async addRefresh(record: RefreshRecord) {
    await this.client().refreshToken.create({ data: record });
  }
  async rotate(
    hash: string,
    replacement: RefreshRecord,
    now: Date,
  ): Promise<Rotation> {
    return this.client().$transaction(async (tx) => {
      const token = await tx.refreshToken.findUnique({
        where: { tokenHash: hash },
      });
      if (!token) return { status: 'invalid' };
      // Family lock serializes rotation, reuse detection and logout, including child tokens.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${token.familyId}))::text`;
      const current = await tx.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hash },
      });
      if (current.revokedAt) return { status: 'invalid' };
      if (current.usedAt) {
        if (now.getTime() - current.usedAt.getTime() <= 10000)
          return { status: 'conflict' };
        await tx.refreshToken.updateMany({
          where: { familyId: current.familyId },
          data: { revokedAt: now },
        });
        return { status: 'reuse' };
      }
      if (current.expiresAt <= now) return { status: 'invalid' };
      const updated = await tx.refreshToken.updateMany({
        where: { tokenHash: hash, usedAt: null, revokedAt: null },
        data: { usedAt: now },
      });
      if (updated.count !== 1) return { status: 'conflict' };
      await tx.refreshToken.create({
        data: {
          ...replacement,
          familyId: current.familyId,
          userId: current.userId,
        },
      });
      return { status: 'ok', userId: current.userId };
    });
  }
  async revoke(hash: string, now: Date) {
    await this.client().$transaction(async (tx) => {
      const token = await tx.refreshToken.findUnique({
        where: { tokenHash: hash },
      });
      if (!token) return;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${token.familyId}))::text`;
      await tx.refreshToken.updateMany({
        where: { familyId: token.familyId },
        data: { revokedAt: now },
      });
    });
  }
  async getProgress(userId: string, chapterId: string) {
    const row = await this.client().readingProgress.findUnique({
      where: { userId_chapterId: { userId, chapterId } },
    });
    return row
      ? {
          chapterId: row.chapterId,
          progressPercent: row.progressPercent,
          updatedAt: row.updatedAt.toISOString(),
        }
      : null;
  }
  async putProgress(
    userId: string,
    chapterId: string,
    progressPercent: number,
  ) {
    const row = await this.client().readingProgress.upsert({
      where: { userId_chapterId: { userId, chapterId } },
      create: { userId, chapterId, progressPercent },
      update: { progressPercent },
    });
    return {
      chapterId: row.chapterId,
      progressPercent: row.progressPercent,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
  async continueReading(userId: string): Promise<ContinueReadingItem[]> {
    // Reduce to the latest position per book in PostgreSQL, then join only the
    // metadata needed by the home page. Never transfer chapter text or all progress.
    const rows = await this.client().$queryRaw<
      (Omit<ContinueReadingItem, 'book'> & {
        bookSlug: string;
        bookTitle: string;
      })[]
    >`
      WITH latest AS (
        SELECT DISTINCT ON (s."bookId")
          p."updatedAt", p."chapterId", p."progressPercent",
          c."summaryId", c."order", c."title", s."bookId", s."level"
        FROM "ReadingProgress" p
        JOIN "Chapter" c ON c."id" = p."chapterId"
        JOIN "Summary" s ON s."id" = c."summaryId"
        WHERE p."userId" = ${userId}
        ORDER BY s."bookId", p."updatedAt" DESC, p."chapterId" ASC
      )
      SELECT
        CASE WHEN l."progressPercent" >= 98 THEN n."id" ELSE l."chapterId" END AS "chapterId",
        CASE WHEN l."progressPercent" >= 98 THEN n."title" ELSE l."title" END AS "title",
        CASE WHEN l."progressPercent" >= 98 THEN 0 ELSE l."progressPercent" END AS "progressPercent",
        l."level", b."slug" AS "bookSlug", b."title" AS "bookTitle"
      FROM latest l
      JOIN "Book" b ON b."id" = l."bookId"
      LEFT JOIN LATERAL (
        SELECT "id", "title" FROM "Chapter"
        WHERE l."progressPercent" >= 98 AND "summaryId" = l."summaryId" AND "order" > l."order"
        ORDER BY "order" ASC LIMIT 1
      ) n ON true
      WHERE l."progressPercent" < 98 OR n."id" IS NOT NULL
      ORDER BY l."updatedAt" DESC, l."bookId" ASC
      LIMIT 12
    `;
    return rows.map(({ bookSlug, bookTitle, ...row }) => ({
      ...row,
      book: { slug: bookSlug, title: bookTitle },
    }));
  }
  async bookmarks(userId: string) {
    const rows = await this.client().bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { book: { select: bookSelect } },
    });
    return rows.map((row) => row.book);
  }
  async bookmark(userId: string, slug: string, enabled: boolean) {
    const book = await this.client().book.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!book) return false;
    const bookId = book.id;
    if (enabled)
      await this.client().bookmark.createMany({
        data: [{ userId, bookId }],
        skipDuplicates: true,
      });
    else await this.client().bookmark.deleteMany({ where: { userId, bookId } });
    return true;
  }
}
