import { books, cliError, ROOT } from './runtime';
import { download } from './gutenberg';
import { splitChapters } from './splitter';
// Free source verification; never constructs an LLM provider or reads an API key.
const rows = [];
for (const book of await books()) {
  try {
    const chapters = splitChapters(
      await download(ROOT, book.gutenbergId),
      book.chapterRegex,
      book.expectedChapters,
    );
    rows.push({
      book: book.slug,
      sourceChapters: new Set(chapters.map((c) => c.sourceChapter)).size,
      parts: chapters.length,
      status: 'verified',
    });
  } catch (error) {
    rows.push({
      book: book.slug,
      sourceChapters: 'unverified',
      parts: 0,
      status: error instanceof Error ? error.message : 'Failed',
    });
    process.exitCode = 1;
  }
}
try {
  console.table(rows);
} catch (error) {
  cliError(error);
}
