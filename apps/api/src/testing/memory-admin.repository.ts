import type {
  AdminBook,
  AdminBookInput,
  AdminChapter,
  AdminSummaryInput,
} from '@easyreading/shared';
import type {
  AdminRepository,
  ChapterWrite,
  ChapterContext,
} from '../repositories/admin.repository';
export class MemoryAdminRepository implements AdminRepository {
  books = new Map<string, AdminBook>();
  summaries = new Map<
    string,
    AdminSummaryInput & {
      id: string;
      bookId: string;
      createdAt: string;
      updatedAt: string;
    }
  >();
  chapters = new Map<string, AdminChapter>();
  private sequence = 0;
  private id() {
    return 'c' + String(++this.sequence).padStart(24, '0');
  }
  private timestamps() {
    return {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  private missing() {
    return Object.assign(new Error('Missing'), { code: 'P2025' });
  }
  private conflict() {
    return Object.assign(new Error('Duplicate'), { code: 'P2002' });
  }
  async listBooks(page: number, limit: number) {
    return {
      data: [...this.books.values()].slice((page - 1) * limit, page * limit),
      total: this.books.size,
    };
  }
  async findBook(id: string) {
    return this.books.get(id) ?? null;
  }
  async createBook(data: AdminBookInput) {
    if (
      [...this.books.values()].some(
        (b) => b.slug === data.slug || b.gutenbergId === data.gutenbergId,
      )
    )
      throw this.conflict();
    const book = { ...data, id: this.id(), ...this.timestamps() };
    this.books.set(book.id, book);
    return book;
  }
  async updateBook(id: string, data: Partial<AdminBookInput>) {
    const old = this.books.get(id);
    if (!old) throw this.missing();
    if (
      [...this.books.values()].some(
        (b) =>
          b.id !== id &&
          ((data.slug !== undefined && b.slug === data.slug) ||
            (data.gutenbergId !== undefined &&
              b.gutenbergId === data.gutenbergId)),
      )
    )
      throw this.conflict();
    const row = { ...old, ...data };
    this.books.set(id, row);
    return row;
  }
  async deleteBook(id: string) {
    if (!this.books.delete(id)) throw this.missing();
    for (const s of [...this.summaries.values()])
      if (s.bookId === id) await this.deleteSummary(s.id);
  }
  async listSummaries(bookId: string) {
    return [...this.summaries.values()]
      .filter((s) => s.bookId === bookId)
      .map((s) => ({
        ...s,
        chapters: [...this.chapters.values()]
          .filter((c) => c.summaryId === s.id)
          .sort((a, b) => a.order - b.order),
      }));
  }
  async findSummary(id: string) {
    return this.summaries.get(id) ?? null;
  }
  async createSummary(bookId: string, data: AdminSummaryInput) {
    if (!this.books.has(bookId)) throw this.missing();
    if (
      [...this.summaries.values()].some(
        (s) => s.bookId === bookId && s.level === data.level,
      )
    )
      throw this.conflict();
    const row = { ...data, bookId, id: this.id(), ...this.timestamps() };
    this.summaries.set(row.id, row);
    return row;
  }
  async updateSummary(id: string, overview: string) {
    const row = this.summaries.get(id);
    if (!row) throw this.missing();
    row.overview = overview;
    return row;
  }
  async deleteSummary(id: string) {
    if (!this.summaries.delete(id)) throw this.missing();
    for (const c of this.chapters.values())
      if (c.summaryId === id) this.chapters.delete(c.id);
  }
  async findChapter(id: string): Promise<ChapterContext | null> {
    const chapter = this.chapters.get(id);
    if (!chapter) return null;
    const summary = this.summaries.get(chapter.summaryId)!;
    const book = this.books.get(summary.bookId)!;
    return {
      ...chapter,
      summary: {
        level: summary.level,
        bookId: book.id,
        book: { title: book.title, author: book.author, slug: book.slug },
      },
    };
  }
  async findAdvanced(bookId: string, order: number) {
    const row = [...this.chapters.values()].find(
      (c) =>
        c.order === order &&
        this.summaries.get(c.summaryId)?.bookId === bookId &&
        this.summaries.get(c.summaryId)?.level === 'ADVANCED',
    );
    return row ? { content: row.content } : null;
  }
  async createChapter(summaryId: string, data: ChapterWrite) {
    if (!this.summaries.has(summaryId)) throw this.missing();
    if (
      [...this.chapters.values()].some(
        (c) => c.summaryId === summaryId && c.order === data.order,
      )
    )
      throw this.conflict();
    const row = { ...data, summaryId, id: this.id(), ...this.timestamps() };
    this.chapters.set(row.id, row);
    return row;
  }
  async updateChapter(id: string, data: Partial<ChapterWrite>) {
    const row = this.chapters.get(id);
    if (!row) throw this.missing();
    if (
      [...this.chapters.values()].some(
        (c) =>
          c.id !== id &&
          c.summaryId === row.summaryId &&
          c.order === data.order,
      )
    )
      throw this.conflict();
    const updated = { ...row, ...data };
    this.chapters.set(id, updated);
    return updated;
  }
  async deleteChapter(id: string) {
    if (!this.chapters.delete(id)) throw this.missing();
  }
  async scanChapters(after: string | undefined, take: number) {
    const rows = [...this.chapters.values()]
      .filter((c) => !after || c.id > after)
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, take);
    return Promise.all(rows.map(async (c) => (await this.findChapter(c.id))!));
  }
}
