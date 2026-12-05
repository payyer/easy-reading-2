import { describe, it, expect, vi } from 'vitest';
import type { PrismaClient } from '../generated/prisma/client';
import { PrismaAdminRepository } from './admin.repository';
function fixture() {
  const tx = {
    book: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(8),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    summary: { findMany: vi.fn().mockResolvedValue([]) },
    chapter: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
      findUnique: vi.fn().mockResolvedValue(null),
    },
  };
  const transaction = vi.fn(
    async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  );
  const repository = new PrismaAdminRepository(
    () => ({ ...tx, $transaction: transaction }) as unknown as PrismaClient,
  );
  return { tx, transaction, repository };
}
describe('Prisma admin repository', () => {
  it('paginates all book fields with deterministic order in one snapshot', async () => {
    const f = fixture();
    expect(await f.repository.listBooks(2, 5)).toEqual({ data: [], total: 8 });
    expect(f.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(f.tx.book.findMany).toHaveBeenCalledWith({
      skip: 5,
      take: 5,
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
    });
  });
  it('loads chapter quality context in bounded keyset batches without per-row queries', async () => {
    const f = fixture();
    await f.repository.scanChapters('cursor', 200);
    expect(f.tx.chapter.findMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: { gt: 'cursor' } },
      orderBy: { id: 'asc' },
      take: 200,
      include: {
        summary: {
          select: {
            level: true,
            bookId: true,
            book: { select: { title: true, author: true, slug: true } },
          },
        },
      },
    });
    expect(f.tx.chapter.findUnique).not.toHaveBeenCalled();
  });
  it('loads summaries and ordered chapters together', async () => {
    const f = fixture();
    await f.repository.listSummaries('book-id');
    expect(f.tx.summary.findMany).toHaveBeenCalledExactlyOnceWith({
      where: { bookId: 'book-id' },
      orderBy: { level: 'asc' },
      include: { chapters: { orderBy: { order: 'asc' } } },
    });
  });
  it('uses matching chapter order and book when selecting the advanced source', async () => {
    const f = fixture();
    await f.repository.findAdvanced('book', 7);
    expect(f.tx.chapter.findFirst).toHaveBeenCalledWith({
      where: { order: 7, summary: { bookId: 'book', level: 'ADVANCED' } },
      select: { content: true },
    });
  });
  it('lets Prisma unique and missing errors reach the service translator', async () => {
    const f = fixture();
    const error = { code: 'P2002' };
    f.tx.book.update.mockRejectedValueOnce(error);
    await expect(f.repository.updateBook('id', { slug: 'taken' })).rejects.toBe(
      error,
    );
    f.tx.book.delete.mockRejectedValueOnce({ code: 'P2025' });
    await expect(f.repository.deleteBook('missing')).rejects.toMatchObject({
      code: 'P2025',
    });
  });
});
