import { disconnectPrisma, getPrismaClient } from '../src/repositories/prisma';
import { seedBook, seedSummaries } from './seed-data';

async function seed(): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.$transaction(async (transaction) => {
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
  console.log('Seeded Alice: 3 levels, 2 chapters per level.');
}

try {
  await seed();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await disconnectPrisma();
}
