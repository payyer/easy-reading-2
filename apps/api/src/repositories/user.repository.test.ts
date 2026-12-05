import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../generated/prisma/client';
import { PrismaUserRepository, type RefreshRecord } from './user.repository';
const now = new Date('2026-12-04T00:00:00Z');
const token: RefreshRecord = {
  userId: 'user',
  tokenHash: 'hash',
  familyId: 'family',
  expiresAt: new Date(now.getTime() + 86400000),
  usedAt: null,
  revokedAt: null,
};
const replacement: RefreshRecord = {
  ...token,
  tokenHash: 'new',
  userId: '',
  familyId: 'placeholder',
};
function fixture(current = token) {
  const calls: string[] = [];
  const tx = {
    $queryRaw: vi.fn(async () => {
      calls.push('lock');
      return [];
    }),
    refreshToken: {
      findUnique: vi.fn(async () => {
        calls.push('lookup');
        return current;
      }),
      findUniqueOrThrow: vi.fn(async () => {
        calls.push('reread');
        return current;
      }),
      updateMany: vi.fn(async () => {
        calls.push('update');
        return { count: 1 };
      }),
      create: vi.fn(async () => {
        calls.push('create');
        return {};
      }),
    },
  };
  const transaction = vi.fn(
    async (fn: (value: typeof tx) => Promise<unknown>) => fn(tx),
  );
  const client = { $transaction: transaction } as unknown as PrismaClient;
  return {
    tx,
    transaction,
    calls,
    repository: new PrismaUserRepository(() => client),
  };
}
describe('Prisma refresh atomicity', () => {
  it('locks the family, rechecks state and conditionally consumes before creating its replacement in one transaction', async () => {
    const f = fixture();
    expect(await f.repository.rotate('hash', replacement, now)).toEqual({
      status: 'ok',
      userId: 'user',
    });
    expect(f.transaction).toHaveBeenCalledTimes(1);
    expect(f.calls).toEqual(['lookup', 'lock', 'reread', 'update', 'create']);
    expect(f.tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: 'hash', usedAt: null, revokedAt: null },
      data: { usedAt: now },
    });
    expect(f.tx.refreshToken.create).toHaveBeenCalledWith({
      data: { ...replacement, userId: 'user', familyId: 'family' },
    });
    const [sql, family] = f.tx.$queryRaw.mock.calls[0] as unknown as [
      TemplateStringsArray,
      string,
    ];
    expect(sql.join('?')).toContain('pg_advisory_xact_lock(hashtext(?))::text');
    expect(family).toBe('family');
  });
  it('never creates a replacement when the conditional update loses', async () => {
    const f = fixture();
    f.tx.refreshToken.updateMany.mockResolvedValue({ count: 0 });
    expect(await f.repository.rotate('hash', replacement, now)).toEqual({
      status: 'conflict',
    });
    expect(f.tx.refreshToken.create).not.toHaveBeenCalled();
  });
  it('returns grace conflict without mutating the family', async () => {
    const f = fixture({ ...token, usedAt: new Date(now.getTime() - 9000) });
    expect(await f.repository.rotate('hash', replacement, now)).toEqual({
      status: 'conflict',
    });
    expect(f.tx.refreshToken.updateMany).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    'atomically revokes a reused family after grace, even if the ancestor expired: %s',
    async (expired) => {
      const f = fixture({
        ...token,
        usedAt: new Date(now.getTime() - 10001),
        ...(expired ? { expiresAt: new Date(now.getTime() - 1) } : {}),
      });
      expect(await f.repository.rotate('hash', replacement, now)).toEqual({
        status: 'reuse',
      });
      expect(f.tx.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { familyId: 'family' },
        data: { revokedAt: now },
      });
      expect(f.tx.refreshToken.create).not.toHaveBeenCalled();
    },
  );
  it('logout shares the rotation family lock before revoking', async () => {
    const f = fixture();
    await f.repository.revoke('hash', now);
    expect(f.calls).toEqual(['lookup', 'lock', 'update']);
    expect(f.tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { familyId: 'family' },
      data: { revokedAt: now },
    });
  });
});

describe('Prisma personal library queries', () => {
  it('looks up accounts only by Google subject, creates USER roles and updates email without changing profile fields', async () => {
    const findUnique = vi.fn(),
      create = vi.fn(),
      update = vi.fn();
    const repository = new PrismaUserRepository(
      () =>
        ({ user: { findUnique, create, update } }) as unknown as PrismaClient,
    );
    await repository.findGoogleUser('subject');
    expect(findUnique).toHaveBeenCalledExactlyOnceWith({
      where: { googleSub: 'subject' },
    });
    await repository.createUser({
      googleSub: 'subject',
      email: 'reader@example.com',
      displayName: 'Reader',
    });
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: {
        googleSub: 'subject',
        email: 'reader@example.com',
        displayName: 'Reader',
        role: 'USER',
      },
    });
    await repository.updateEmail('user-id', 'new@example.com');
    expect(update).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'user-id' },
      data: { email: 'new@example.com' },
    });
  });
  it('uses conflict-ignoring inserts for concurrent bookmark requests, scoped to user and book', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 0 });
    const findUnique = vi.fn().mockResolvedValue({ id: 'book-id' });
    const client = {
      book: { findUnique },
      bookmark: { createMany },
    } as unknown as PrismaClient;
    const repository = new PrismaUserRepository(() => client);
    expect(
      await Promise.all(
        [1, 2, 3].map(() => repository.bookmark('reader', 'alice', true)),
      ),
    ).toEqual([true, true, true]);
    expect(createMany).toHaveBeenCalledTimes(3);
    for (const [input] of createMany.mock.calls)
      expect(input).toEqual({
        data: [{ userId: 'reader', bookId: 'book-id' }],
        skipDuplicates: true,
      });
    expect(findUnique).toHaveBeenCalledWith({
      where: { slug: 'alice' },
      select: { id: true },
    });
    findUnique.mockResolvedValue(null);
    expect(await repository.bookmark('reader', 'missing', true)).toBe(false);
    expect(createMany).toHaveBeenCalledTimes(3);
  });
  it('fetches at most twelve latest-per-book positions with one joined query and no chapter content', async () => {
    const query = vi.fn().mockResolvedValue([
      {
        chapterId: 'next',
        title: 'Next chapter',
        bookSlug: 'alice',
        bookTitle: 'Alice',
        level: 'BEGINNER',
        progressPercent: 0,
      },
    ]);
    const repository = new PrismaUserRepository(
      () => ({ $queryRaw: query }) as unknown as PrismaClient,
    );
    expect(await repository.continueReading('reader')).toEqual([
      {
        chapterId: 'next',
        title: 'Next chapter',
        book: { slug: 'alice', title: 'Alice' },
        level: 'BEGINNER',
        progressPercent: 0,
      },
    ]);
    expect(query).toHaveBeenCalledTimes(1);
    const [parts, userId] = query.mock.calls[0] as unknown as [
      TemplateStringsArray,
      string,
    ];
    const sql = parts.join('?');
    expect(userId).toBe('reader');
    expect(sql).toContain('WHERE p."userId" = ?');
    expect(sql).toContain('DISTINCT ON (s."bookId")');
    expect(sql).toContain('p."updatedAt" DESC, p."chapterId" ASC');
    expect(sql).toContain('LEFT JOIN LATERAL');
    expect(sql).toContain('LIMIT 12');
    expect(sql).not.toContain('"content"');
    expect(sql).toContain(
      'WHERE l."progressPercent" < 98 OR n."id" IS NOT NULL',
    );
  });
});
it('scopes vocabulary queries, returns only contract fields, and preserves mastery on upsert', async () => {
  const savedWord = {
    findMany: vi.fn().mockResolvedValue([]),
    upsert: vi.fn().mockResolvedValue({ word: 'hello', mastered: true }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    findUnique: vi.fn().mockResolvedValue(null),
    deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const repository = new PrismaUserRepository(
    () => ({ savedWord }) as unknown as PrismaClient,
  );
  await repository.words('one', 'hello');
  expect(savedWord.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { userId: 'one', word: { gt: 'hello' } },
      take: 101,
      orderBy: { word: 'asc' },
      select: {
        word: true,
        definition: true,
        contextSentence: true,
        chapterId: true,
        mastered: true,
      },
    }),
  );
  const input = {
    word: 'hello',
    definition: 'greeting',
    contextSentence: 'Hello.',
    chapterId: null,
  };
  await repository.saveWord('one', input);
  expect(savedWord.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { userId_word: { userId: 'one', word: 'hello' } },
      create: { userId: 'one', ...input },
      update: input,
    }),
  );
  await repository.masterWord('one', 'hello', true);
  expect(savedWord.updateMany).toHaveBeenCalledWith({
    where: { userId: 'one', word: 'hello' },
    data: { mastered: true },
  });
  await repository.deleteWord('one', 'hello');
  expect(savedWord.deleteMany).toHaveBeenCalledWith({
    where: { userId: 'one', word: 'hello' },
  });
  savedWord.upsert.mockRejectedValueOnce({ code: 'P2003' });
  await expect(repository.saveWord('one', input)).rejects.toMatchObject({
    status: 404,
  });
});
