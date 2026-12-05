import { z } from 'zod';

export const healthResponseSchema = z.object({ status: z.literal('ok') });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const levelSchema = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']);
export type Level = z.infer<typeof levelSchema>;

const textInput = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((s) => !s.includes('\0'), 'NUL bytes are not allowed');
const integerQuery = (fallback: string, max: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, 'Expected a positive integer')
    .default(fallback)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max));
export const booksQuerySchema = z
  .object({
    page: integerQuery('1', 100000),
    limit: integerQuery('12', 50),
    q: textInput(200).optional(),
    genre: textInput(100).optional(),
  })
  .strict();
export const bookParamsSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});
export const summaryParamsSchema = bookParamsSchema.extend({
  level: z
    .string()
    .transform((s) => s.toUpperCase())
    .pipe(levelSchema),
});
export const chapterParamsSchema = z.object({
  id: z
    .string()
    .regex(/^c[a-z0-9]{24}$/)
    .max(25),
});
export const emptyQuerySchema = z.object({}).strict();
export const bookSchema = z.object({
  slug: z.string(),
  title: z.string(),
  author: z.string(),
  publishedYear: z.number().int().nullable(),
  genre: z.string(),
  description: z.string(),
  coverUrl: z.string().nullable(),
  gutenbergId: z.number().int(),
});
export const bookDetailSchema = bookSchema.extend({
  levels: z.array(levelSchema),
});
export const chapterListItemSchema = z.object({
  id: z.string(),
  order: z.number().int(),
  title: z.string(),
  wordCount: z.number().int(),
  readabilityScore: z.number(),
  estimatedMinutes: z.number().int(),
});
export const summarySchema = z.object({
  level: levelSchema,
  overview: z.string(),
  chapters: z.array(chapterListItemSchema),
});
export const quizQuestionSchema = z
  .object({
    question: textInput(1000),
    options: z.array(textInput(500)).length(4),
    answer: z.number().int().min(0).max(3),
  })
  .strict();
export const quizSchema = z.array(quizQuestionSchema).min(3).max(5);
export const storedQuizSchema = z.union([
  quizSchema,
  z.array(quizQuestionSchema).length(0),
]);
export const chapterSchema = chapterListItemSchema.extend({
  content: z.string(),
  quiz: storedQuizSchema.default([]),
  book: z.object({ slug: z.string(), title: z.string() }),
  level: levelSchema,
  previousChapterId: z.string().nullable(),
  nextChapterId: z.string().nullable(),
});
export const genreSchema = z.object({
  name: z.string(),
  bookCount: z.number().int().nonnegative(),
});
export const paginationSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});
export const booksResponseSchema = z.object({
  data: z.array(bookSchema),
  meta: paginationSchema,
});
export const bookResponseSchema = z.object({ data: bookDetailSchema });
export const summaryResponseSchema = z.object({ data: summarySchema });
export const chapterResponseSchema = z.object({ data: chapterSchema });
export const genresResponseSchema = z.object({ data: z.array(genreSchema) });
export const errorCodeSchema = z.enum([
  'UNAUTHORIZED',
  'FORBIDDEN',
  'CONFLICT',
  'REFRESH_CONFLICT',
  'AI_NOT_CONFIGURED',
  'AI_UPSTREAM_ERROR',
  'SERVICE_UNAVAILABLE',
  'VALIDATION_ERROR',
  'INVALID_JSON',
  'PAYLOAD_TOO_LARGE',
  'NOT_FOUND',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  'BAD_REQUEST',
]);
export const errorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  }),
});
export type BooksQuery = z.infer<typeof booksQuerySchema>;
export type BookParams = z.infer<typeof bookParamsSchema>;
export type SummaryParams = z.infer<typeof summaryParamsSchema>;
export type ChapterParams = z.infer<typeof chapterParamsSchema>;
export type Book = z.infer<typeof bookSchema>;
export type BookDetail = z.infer<typeof bookDetailSchema>;
export type Summary = z.infer<typeof summarySchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type Genre = z.infer<typeof genreSchema>;
export type BooksResponse = z.infer<typeof booksResponseSchema>;
export type BookResponse = z.infer<typeof bookResponseSchema>;
export type SummaryResponse = z.infer<typeof summaryResponseSchema>;
export type ChapterResponse = z.infer<typeof chapterResponseSchema>;
export type GenresResponse = z.infer<typeof genresResponseSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const googleSignInSchema = z
  .object({ credential: z.string().min(1).max(8192) })
  .strict();
export const profilePatchSchema = z
  .object({
    displayName: textInput(80).optional(),
    preferredLevel: levelSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a profile field');
export const userSchema = z.object({
  id: z.string(),
  email: z.email(),
  displayName: z.string(),
  role: z.enum(['USER', 'ADMIN']),
  preferredLevel: levelSchema,
});
export const userResponseSchema = z.object({ data: userSchema });
export const sessionResponseSchema = z.object({
  data: z.object({ user: userSchema, accessToken: z.string() }),
});
export const okResponseSchema = z.object({
  data: z.object({ ok: z.literal(true) }),
});
export const progressInputSchema = z
  .object({ progressPercent: z.number().min(0).max(100) })
  .strict();
export const progressSchema = progressInputSchema.extend({
  chapterId: z.string(),
  updatedAt: z.string(),
});
export const progressResponseSchema = z.object({
  data: progressSchema.nullable(),
});
export const bookmarksResponseSchema = z.object({ data: z.array(bookSchema) });
export const continueItemSchema = z.object({
  chapterId: z.string(),
  title: z.string(),
  book: z.object({ slug: z.string(), title: z.string() }),
  level: levelSchema,
  progressPercent: z.number(),
});
export const continueResponseSchema = z.object({
  data: z.array(continueItemSchema),
});
export type User = z.infer<typeof userSchema>;
export type ProfilePatch = z.infer<typeof profilePatchSchema>;
export type Progress = z.infer<typeof progressSchema>;
export type ContinueReadingItem = z.infer<typeof continueItemSchema>;

export const normalizedWordSchema = textInput(100)
  .transform((s) => s.toLowerCase().replaceAll('’', "'"))
  .pipe(z.string().regex(/^[a-z]+(?:['-][a-z]+)*$/));
export const wordParamsSchema = z
  .object({ word: normalizedWordSchema })
  .strict();
export const saveWordSchema = z
  .object({
    word: normalizedWordSchema,
    definition: textInput(4000),
    contextSentence: textInput(2000),
    chapterId: chapterParamsSchema.shape.id.nullable(),
  })
  .strict();
export const masteredInputSchema = z.object({ mastered: z.boolean() }).strict();
export const savedWordSchema = saveWordSchema.extend({ mastered: z.boolean() });
export const savedWordResponseSchema = z.object({ data: savedWordSchema });
export const wordsQuerySchema = z
  .object({ after: normalizedWordSchema.optional() })
  .strict();
export const wordsResponseSchema = z.object({
  data: z.array(savedWordSchema).max(100),
  next: z.string().nullable(),
});
export type SaveWord = z.infer<typeof saveWordSchema>;
export type SavedWord = z.infer<typeof savedWordSchema>;
