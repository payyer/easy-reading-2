import { disconnectPrisma, getPrismaClient } from '../src/repositories/prisma';
import { seedBook, seedSummaries } from './seed-data';

async function seed(): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.$transaction(async (transaction) => {
    // A full pipeline import shares Alice's slug. Never replace its first two
    // chapters with the old condensed sample when seeding again.
    const imported = await transaction.chapter.count({
      where: { summary: { book: { slug: seedBook.slug } }, order: { gt: 2 } },
    });
    if (imported > 0) {
      console.log(
        'Alice already has full-length content; sample seed skipped.',
      );
      return;
    }
    const book = await transaction.book.upsert({
      where: { slug: seedBook.slug },
      create: seedBook,
      update: seedBook,
    });

    for (const { chapters, ...data } of seedSummaries) {
      const summary = await transaction.summary.upsert({
        where: { bookId_level: { bookId: book.id, level: data.level } },
        create: { ...data, bookId: book.id },
        update: data,
      });

      for (const chapter of chapters) {
        // Preserve chapter IDs, reading progress, and saved-word references.
        await transaction.chapter.upsert({
          where: {
            summaryId_order: { summaryId: summary.id, order: chapter.order },
          },
          create: { ...chapter, summaryId: summary.id },
          update: chapter,
        });
      }
    }
  });
  console.log('Alice seed complete (existing full-length content preserved).');
}

try {
  await seed();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await disconnectPrisma();
}
