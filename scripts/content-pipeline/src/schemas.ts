import { z } from 'zod';
export const levels = ['beginner', 'intermediate', 'advanced'] as const;
export type Level = (typeof levels)[number];
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
export const overviewsSchema = z.object({
  beginner: z.string().min(1).max(1000),
  intermediate: z.string().min(1).max(1000),
  advanced: z.string().min(1).max(1000),
});
export const bookSchema = z.object({
  slug: slugSchema,
  gutenbergId: z.number().int().positive(),
  title: z.string(),
  author: z.string(),
  publishedYear: z.number().int(),
  genre: z.string(),
  description: z.string(),
  coverUrl: z.url(),
  chapterRegex: z.string(),
  expectedChapters: z.number().int().positive(),
  characters: z.array(z.string()).min(1),
  overviews: overviewsSchema,
});
export type Book = z.infer<typeof bookSchema>;
export const extras = {
  keyVocabulary: z
    .array(z.object({ word: z.string(), definition: z.string() }))
    .min(1),
  quiz: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).length(4),
        answer: z.number().int().min(0).max(3),
      }),
    )
    .min(1),
};
export const outputSchema = z.object({
  beginner: z.string().min(1),
  intermediate: z.string().min(1),
  advanced: z.string().min(1),
  ...extras,
});
export type Output = z.infer<typeof outputSchema>;
export const usageSchema = z.object({
  input: z.number().nonnegative(),
  output: z.number().nonnegative(),
  cacheRead: z.number().nonnegative(),
  cacheWrite: z.number().nonnegative(),
  cost: z.number().nonnegative(),
});
export const chapterSchema = z.object({
  order: z.number().int().positive(),
  sourceChapter: z.number().int().positive(),
  part: z.number().int().positive(),
  title: z.string(),
  text: z.string(),
  hash: z.string(),
  values: z.object({
    beginner: z.string().optional(),
    intermediate: z.string().optional(),
    advanced: z.string().optional(),
  }),
  keyVocabulary: extras.keyVocabulary.optional(),
  quiz: extras.quiz.optional(),
  repairs: z.object({
    beginner: z.number(),
    intermediate: z.number(),
    advanced: z.number(),
  }),
  failures: z.number(),
  needsReview: z.boolean(),
  handEdited: z.boolean().default(false),
});
export const requestSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  chapter: z.number(),
  level: z.enum(levels).optional(),
  errors: z.array(z.string()),
  processed: z.boolean(),
});
export const jobSchema = z.object({
  version: z.literal(1),
  book: bookSchema,
  provider: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  chapters: z.array(chapterSchema),
  batches: z.array(
    z.object({ id: z.string().optional(), requests: z.array(requestSchema) }),
  ),
  usage: z.array(usageSchema),
});
export type Job = z.infer<typeof jobSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type RequestState = z.infer<typeof requestSchema>;
