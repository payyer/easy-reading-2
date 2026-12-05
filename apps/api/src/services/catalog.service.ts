import { storedQuizSchema } from '@easyreading/shared';
import type { BooksQuery, Level } from '@easyreading/shared';
import type { CatalogRepository } from '../repositories/catalog.repository';
import { ApiError } from '../middleware/http';

export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}
  async listBooks(query: BooksQuery) {
    const { books, total } = await this.repository.listBooks(query);
    return {
      data: books,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
  async getBook(slug: string) {
    const book = await this.repository.findBook(slug);
    if (!book) throw new ApiError(404, 'NOT_FOUND', 'Book not found');
    return { data: book };
  }
  async getSummary(slug: string, level: Level) {
    const summary = await this.repository.findSummary(slug, level);
    if (!summary)
      throw new ApiError(404, 'NOT_FOUND', 'Book or summary level not found');
    return { data: summary };
  }
  async getChapter(id: string) {
    const chapter = await this.repository.findChapter(id);
    if (!chapter) throw new ApiError(404, 'NOT_FOUND', 'Chapter not found');
    return {
      data: {
        ...chapter,
        quiz: storedQuizSchema.safeParse(chapter.quiz).data ?? [],
      },
    };
  }
  async listGenres() {
    return { data: await this.repository.listGenres() };
  }
}
