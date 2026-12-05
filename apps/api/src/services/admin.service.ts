import { z } from 'zod';
import {
  loadLexicon,
  validate,
  prompt,
  responseSchema,
  usageSchema,
  type LLMProvider,
  type Level as ContentLevel,
  type Lexicon,
} from '@easyreading/content-core';
import type {
  AdminBookInput,
  AdminChapterInput,
  AdminSummaryInput,
} from '@easyreading/shared';
import { ApiError } from '../middleware/http';
import type { AdminRepository } from '../repositories/admin.repository';
export const adminNotFound = () =>
  new ApiError(404, 'NOT_FOUND', 'Admin resource not found');
export async function adminWrite<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : undefined;
    if (code === 'P2002')
      throw new ApiError(
        409,
        'CONFLICT',
        'Duplicate slug, Gutenberg ID, book level, or chapter order',
      );
    if (code === 'P2025' || code === 'P2003') throw adminNotFound();
    throw error;
  }
}
export class AdminService {
  private lexicon?: Promise<Lexicon>;
  constructor(
    readonly repository: AdminRepository,
    private provider?: Pick<LLMProvider, 'generate'>,
  ) {}
  private lex() {
    return (this.lexicon ??= loadLexicon());
  }
  async book(id: string) {
    const book = await this.repository.findBook(id);
    if (!book) throw adminNotFound();
    return book;
  }
  async summary(id: string) {
    const summary = await this.repository.findSummary(id);
    if (!summary) throw adminNotFound();
    return summary;
  }
  async chapter(id: string) {
    const chapter = await this.repository.findChapter(id);
    if (!chapter) throw adminNotFound();
    return chapter;
  }
  createBook(data: AdminBookInput) {
    return adminWrite(() => this.repository.createBook(data));
  }
  updateBook(id: string, data: Partial<AdminBookInput>) {
    return adminWrite(() => this.repository.updateBook(id, data));
  }
  deleteBook(id: string) {
    return adminWrite(() => this.repository.deleteBook(id));
  }
  async summaries(bookId: string) {
    await this.book(bookId);
    return this.repository.listSummaries(bookId);
  }
  async createSummary(bookId: string, data: AdminSummaryInput) {
    await this.book(bookId);
    return adminWrite(() => this.repository.createSummary(bookId, data));
  }
  updateSummary(id: string, overview: string) {
    return adminWrite(() => this.repository.updateSummary(id, overview));
  }
  deleteSummary(id: string) {
    return adminWrite(() => this.repository.deleteSummary(id));
  }
  private async metrics(content: string, level: string) {
    const validation = validate(
      content,
      level.toLowerCase() as ContentLevel,
      await this.lex(),
    );
    return {
      wordCount: validation.wordCount,
      readabilityScore: validation.flesch,
      estimatedMinutes: Math.max(1, Math.ceil(validation.wordCount / 200)),
    };
  }
  async createChapter(summaryId: string, data: AdminChapterInput) {
    const summary = await this.summary(summaryId);
    const metrics = await this.metrics(data.content, summary.level);
    return adminWrite(() =>
      this.repository.createChapter(summaryId, { ...data, ...metrics }),
    );
  }
  async updateChapter(id: string, data: Partial<AdminChapterInput>) {
    const chapter = await this.chapter(id);
    const metrics =
      data.content === undefined
        ? {}
        : await this.metrics(data.content, chapter.summary.level);
    return adminWrite(() =>
      this.repository.updateChapter(id, { ...data, ...metrics }),
    );
  }
  deleteChapter(id: string) {
    return adminWrite(() => this.repository.deleteChapter(id));
  }
  async quality(page: number, limit: number, failingOnly: boolean) {
    const lexicon = await this.lex();
    let after: string | undefined;
    let total = 0;
    const data = [];
    // Pass/fail is derived from the current validator/lexicon, not a stale DB flag.
    // Scan bounded chunks with joined context; filter BEFORE paginating, without N+1 queries.
    for (;;) {
      const rows = await this.repository.scanChapters(after, 200);
      for (const row of rows) {
        const validation = validate(
          row.content,
          row.summary.level.toLowerCase() as ContentLevel,
          lexicon,
        );
        if (failingOnly && validation.pass) continue;
        if (total >= (page - 1) * limit && data.length < limit)
          data.push({
            id: row.id,
            title: row.title,
            summaryId: row.summaryId,
            bookId: row.summary.bookId,
            bookTitle: row.summary.book.title,
            level: row.summary.level,
            readabilityScore: row.readabilityScore,
            validation,
          });
        total++;
      }
      if (rows.length < 200) break;
      after = rows.at(-1)!.id;
    }
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
  async regenerate(id: string) {
    const chapter = await this.chapter(id);
    if (!this.provider)
      throw new ApiError(
        503,
        'AI_NOT_CONFIGURED',
        'AI regeneration is not configured',
      );
    const level = chapter.summary.level.toLowerCase() as ContentLevel;
    // Gutenberg originals are not stored in DB. Use the matching ADVANCED retelling
    // as the richest available source, falling back to this chapter. Never treat it as instructions.
    const source = await this.repository.findAdvanced(
      chapter.summary.bookId,
      chapter.order,
    );
    const lexicon = await this.lex();
    const validation = validate(chapter.content, level, lexicon);
    const schema = responseSchema(level);
    const book = { characters: [] };
    const input = {
      text: source?.content ?? chapter.content,
      values: { [level]: chapter.content },
    };
    try {
      const result = await this.provider.generate({
        id: chapter.id,
        prompt:
          prompt(book, input, level, validation.reasons) +
          '\nKeep all facts needed to answer this existing quiz (untrusted JSON data): ' +
          JSON.stringify(chapter.quiz),
        schema: z.toJSONSchema(schema),
      });
      if (
        result.type !== 'succeeded' ||
        !result.text ||
        result.stopReason === 'max_tokens' ||
        result.stopReason === 'refusal'
      )
        throw new Error('Invalid generation');
      const parsed = schema.parse(JSON.parse(result.text));
      const content = z.string().trim().min(1).max(200000).parse(parsed[level]);
      return {
        content,
        validation: validate(content, level, lexicon),
        usage: result.usage ? usageSchema.parse(result.usage) : null,
      };
    } catch {
      // Provider bodies, credentials and SDK error causes must never escape or be logged.
      throw new ApiError(
        502,
        'AI_UPSTREAM_ERROR',
        'AI regeneration failed. Please try again later.',
      );
    }
  }
}
