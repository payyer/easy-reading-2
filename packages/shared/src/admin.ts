import { z } from 'zod';
import {
  levelSchema,
  quizSchema,
  chapterParamsSchema,
  booksQuerySchema,
} from './core';
const text = (max: number) => z.string().trim().min(1).max(max);
const nonempty = (value: object) => Object.keys(value).length > 0;
export const adminIdParamsSchema = chapterParamsSchema;
export const adminPageSchema = booksQuerySchema.pick({
  page: true,
  limit: true,
});
export const adminQualityQuerySchema = adminPageSchema
  .extend({
    failingOnly: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .strict();
export const adminBookInputSchema = z
  .object({
    slug: text(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: text(300),
    author: text(300),
    publishedYear: z
      .number()
      .int()
      .min(-5000)
      .max(3000)
      .nullable()
      .default(null),
    genre: text(100),
    description: text(20000),
    coverUrl: z
      .url()
      .refine((v) => /^https?:\/\//i.test(v))
      .nullable()
      .default(null),
    gutenbergId: z.number().int().positive().max(2147483647),
  })
  .strict();
export const adminBookPatchSchema = adminBookInputSchema
  .partial()
  .refine(nonempty, 'Provide a book field');
export const adminSummaryInputSchema = z
  .object({ level: levelSchema, overview: text(20000) })
  .strict();
export const adminSummaryPatchSchema = adminSummaryInputSchema.pick({
  overview: true,
});
export const adminChapterInputSchema = z
  .object({
    order: z.number().int().positive().max(2147483647),
    title: text(300),
    content: text(200000),
    quiz: quizSchema,
  })
  .strict();
export const adminChapterPatchSchema = adminChapterInputSchema
  .partial()
  .refine(nonempty, 'Provide a chapter field');
const timestamps = {
  createdAt: z.union([z.string(), z.date()]),
  updatedAt: z.union([z.string(), z.date()]),
};
export const adminBookSchema = adminBookInputSchema.extend({
  id: z.string(),
  ...timestamps,
});
export const adminChapterSchema = adminChapterInputSchema.extend({
  id: z.string(),
  summaryId: z.string(),
  wordCount: z.number(),
  readabilityScore: z.number(),
  estimatedMinutes: z.number(),
  ...timestamps,
  // Imported legacy chapters may have no quiz yet; writes require quizSchema.
  quiz: z.union([quizSchema, z.array(z.never()).length(0)]),
});
export const adminSummarySchema = adminSummaryInputSchema.extend({
  id: z.string(),
  bookId: z.string(),
  ...timestamps,
  chapters: z.array(adminChapterSchema),
});
export const contentValidationSchema = z.object({
  wordCount: z.number(),
  meanSentenceLength: z.number(),
  flesch: z.number(),
  offListRatio: z.number(),
  reasons: z.array(z.string()),
  pass: z.boolean(),
});
export const regenerationSchema = z.object({
  content: z.string(),
  validation: contentValidationSchema,
  usage: z
    .object({
      input: z.number(),
      output: z.number(),
      cacheRead: z.number(),
      cacheWrite: z.number(),
      cost: z.number(),
    })
    .nullable(),
});
export const qualityItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  bookTitle: z.string(),
  bookId: z.string(),
  summaryId: z.string(),
  level: levelSchema,
  readabilityScore: z.number(),
  validation: contentValidationSchema,
});
export type AdminBookInput = z.infer<typeof adminBookInputSchema>;
export type AdminChapterInput = z.infer<typeof adminChapterInputSchema>;
export type AdminSummaryInput = z.infer<typeof adminSummaryInputSchema>;
export type AdminBook = z.infer<typeof adminBookSchema>;
export type AdminChapter = z.infer<typeof adminChapterSchema>;
export type AdminSummary = z.infer<typeof adminSummarySchema>;
export type Regeneration = z.infer<typeof regenerationSchema>;
