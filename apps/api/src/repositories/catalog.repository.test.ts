import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../generated/prisma/client';
import {
  booksWhere,
  escapeLike,
  PrismaCatalogRepository,
} from './catalog.repository';

function fixture() {
  const tx = {
    book: {
      count: vi.fn().mockResolvedValue(3),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      groupBy: vi.fn(),
    },
    summary: { findFirst: vi.fn() },
    chapter: { findUnique: vi.fn(), findFirst: vi.fn() },
  };
  const transaction = vi.fn(
    async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
  );
  const client = {
    ...tx,
    $transaction: transaction,
  } as unknown as PrismaClient;
  return {
    tx,
    transaction,
    repository: new PrismaCatalogRepository(() => client),
  };
}
describe('Prisma catalog queries', () => {
  it('escapes all ILIKE metacharacters including backslashes', () => {
    expect(escapeLike('50%_\\')).toBe('50\\%\\_\\\\');
    expect(
      booksWhere({ page: 1, limit: 12, q: '%_\\', genre: 'Sci_Fi%' }),
    ).toEqual({
      OR: [
        { title: { contains: '\\%\\_\\\\', mode: 'insensitive' } },
        { author: { contains: '\\%\\_\\\\', mode: 'insensitive' } },
      ],
      genre: { equals: 'Sci\\_Fi\\%', mode: 'insensitive' },
    });
    expect(booksWhere({ page: 1, limit: 12 })).toEqual({});
  });
  it('reads count/page from one snapshot with bounded pagination and a unique tiebreaker', async () => {
    const { tx, transaction, repository } = fixture();
    const query = { page: 3, limit: 5, q: 'Alice', genre: 'Fantasy' };
    expect(await repository.listBooks(query)).toEqual({ books: [], total: 3 });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(tx.book.count).toHaveBeenCalledExactlyOnceWith({
      where: booksWhere(query),
    });
    expect(tx.book.findMany).toHaveBeenCalledWith({
      where: booksWhere(query),
      select: expect.objectContaining({ title: true, author: true }),
      skip: 10,
      take: 5,
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
    });
    const select = tx.book.findMany.mock.calls[0]?.[0].select;
    expect(select).not.toHaveProperty('id');
    expect(select).not.toHaveProperty('bookmarks');
    expect(select).not.toHaveProperty('createdAt');
  });
  it('sorts available levels explicitly and removes the internal summaries relation', async () => {
    const { tx, repository } = fixture();
    tx.book.findUnique.mockResolvedValue({
      slug: 'alice',
      summaries: [
        { level: 'ADVANCED' },
        { level: 'BEGINNER' },
        { level: 'INTERMEDIATE' },
      ],
    });
    expect(await repository.findBook('alice')).toEqual({
      slug: 'alice',
      levels: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
    });
    tx.book.findUnique.mockResolvedValue(null);
    expect(await repository.findBook('missing')).toBeNull();
  });
  it('selects summary chapters by ascending order without chapter content', async () => {
    const { tx, repository } = fixture();
    tx.summary.findFirst.mockResolvedValue(null);
    expect(await repository.findSummary('alice', 'BEGINNER')).toBeNull();
    expect(tx.summary.findFirst).toHaveBeenCalledWith({
      where: { book: { slug: 'alice' }, level: 'BEGINNER' },
      select: {
        level: true,
        overview: true,
        chapters: {
          orderBy: { order: 'asc' },
          select: expect.objectContaining({ id: true, title: true }),
        },
      },
    });
    expect(
      tx.summary.findFirst.mock.calls[0]?.[0].select.chapters.select,
    ).not.toHaveProperty('content');
  });
  it('finds nearest previous/next in the same summary even with order gaps', async () => {
    const { tx, transaction, repository } = fixture();
    tx.chapter.findUnique.mockResolvedValue({
      id: 'current',
      order: 7,
      content: 'text',
      summaryId: 'summary',
      summary: { level: 'BEGINNER', book: { slug: 'alice', title: 'Alice' } },
    });
    tx.chapter.findFirst
      .mockResolvedValueOnce({ id: 'previous' })
      .mockResolvedValueOnce({ id: 'next' });
    const chapter = await repository.findChapter('current');
    expect(chapter).toEqual({
      id: 'current',
      order: 7,
      content: 'text',
      quiz: [],
      level: 'BEGINNER',
      book: { slug: 'alice', title: 'Alice' },
      previousChapterId: 'previous',
      nextChapterId: 'next',
    });
    expect(tx.chapter.findFirst).toHaveBeenNthCalledWith(1, {
      where: { summaryId: 'summary', order: { lt: 7 } },
      orderBy: { order: 'desc' },
      select: { id: true },
    });
    expect(tx.chapter.findFirst).toHaveBeenNthCalledWith(2, {
      where: { summaryId: 'summary', order: { gt: 7 } },
      orderBy: { order: 'asc' },
      select: { id: true },
    });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
  });
  it('returns null neighbors at boundaries and no neighbors for a missing chapter', async () => {
    const { tx, repository } = fixture();
    tx.chapter.findUnique.mockResolvedValue({
      id: 'only',
      order: 1,
      summaryId: 'summary',
      summary: { level: 'BEGINNER', book: { slug: 'alice', title: 'Alice' } },
    });
    tx.chapter.findFirst.mockResolvedValue(null);
    expect(await repository.findChapter('only')).toMatchObject({
      previousChapterId: null,
      nextChapterId: null,
    });
    tx.chapter.findFirst.mockClear();
    tx.chapter.findUnique.mockResolvedValue(null);
    expect(await repository.findChapter('missing')).toBeNull();
    expect(tx.chapter.findFirst).not.toHaveBeenCalled();
  });
  it('groups genre counts sorted by name', async () => {
    const { tx, repository } = fixture();
    tx.book.groupBy.mockResolvedValue([
      { genre: 'Fantasy', _count: { _all: 3 } },
    ]);
    expect(await repository.listGenres()).toEqual([
      { name: 'Fantasy', bookCount: 3 },
    ]);
    expect(tx.book.groupBy).toHaveBeenCalledExactlyOnceWith({
      by: ['genre'],
      _count: { _all: true },
      orderBy: { genre: 'asc' },
    });
  });
});
