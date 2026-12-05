import { z } from 'zod';
import {
  adminBookInputSchema,
  adminBookPatchSchema,
  adminSummaryInputSchema,
  adminSummaryPatchSchema,
  adminChapterInputSchema,
  adminChapterPatchSchema,
  adminBookSchema,
  adminChapterSchema,
  adminSummarySchema,
  adminIdParamsSchema,
  adminPageSchema,
  adminQualityQuerySchema,
  qualityItemSchema,
  regenerationSchema,
  paginationSchema,
} from '@easyreading/shared';
import {
  wordsQuerySchema,
  wordsResponseSchema,
  savedWordResponseSchema,
  saveWordSchema,
  masteredInputSchema,
  wordParamsSchema,
  bookParamsSchema,
  booksQuerySchema,
  bookResponseSchema,
  booksResponseSchema,
  chapterParamsSchema,
  chapterResponseSchema,
  errorResponseSchema,
  genresResponseSchema,
  healthResponseSchema,
  levelSchema,
  summaryParamsSchema,
  summaryResponseSchema,
  googleSignInSchema,
  profilePatchSchema,
  progressInputSchema,
  userResponseSchema,
  sessionResponseSchema,
  okResponseSchema,
  progressResponseSchema,
  bookmarksResponseSchema,
  continueResponseSchema,
  emptyQuerySchema,
} from '@easyreading/shared';

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output' = 'output') => {
  const result = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    unrepresentable: 'any',
    override: (ctx) => {
      if (ctx.zodSchema instanceof z.ZodDate)
        Object.assign(ctx.jsonSchema, { type: 'string', format: 'date-time' });
    },
    io,
  });
  delete result.$schema;
  return result;
};
function parameters(schema: z.ZodType, location: 'query' | 'path') {
  const object = jsonSchema(schema, 'input');
  return Object.entries(object.properties ?? {}).map(([name, value]) => ({
    name,
    in: location,
    required: location === 'path' || object.required?.includes(name) === true,
    schema: name === 'level' ? jsonSchema(levelSchema) : value,
    ...(name === 'level'
      ? { description: 'BEGINNER, INTERMEDIATE or ADVANCED (case-insensitive)' }
      : {}),
  }));
}
const errors = Object.fromEntries(
  [400, 404, 413, 429, 500].map((status) => [
    status,
    {
      description: {
        400: 'Invalid input or JSON',
        404: 'Resource not found',
        413: 'Payload too large',
        429: 'Rate limit exceeded',
        500: 'Internal server error',
      }[status],
      content: {
        'application/json': { schema: jsonSchema(errorResponseSchema) },
      },
    },
  ]),
);
const operation = (
  summary: string,
  schema: z.ZodType,
  errorStatuses: (400 | 404 | 413 | 429 | 500)[],
  params: unknown[] = [],
) => ({
  summary,
  parameters: params,
  responses: {
    '200': {
      description: 'Success',
      content: { 'application/json': { schema: jsonSchema(schema) } },
    },
    ...Object.fromEntries(
      errorStatuses.map((status) => [status, errors[status]]),
    ),
  },
});
export const openApiDocument = {
  openapi: '3.0.3',
  info: { title: 'EasyReading API', version: '1.0.0' },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      refreshCookie: { type: 'apiKey', in: 'cookie', name: 'refresh' },
    },
  },
  paths: {
    ...userPaths(),
    ...adminPaths(),
    '/api/health': {
      get: operation(
        'Process health (not rate limited)',
        healthResponseSchema,
        [400, 413, 500],
      ),
    },
    '/api/books': {
      get: operation(
        'Paginated books; literal case-insensitive title/author search and exact genre filter',
        booksResponseSchema,
        [400, 413, 429, 500],
        parameters(booksQuerySchema, 'query'),
      ),
    },
    '/api/books/{slug}': {
      get: operation(
        'Book detail and available levels',
        bookResponseSchema,
        [400, 404, 413, 429, 500],
        parameters(bookParamsSchema, 'path'),
      ),
    },
    '/api/books/{slug}/summaries/{level}': {
      get: operation(
        'Overview and ordered chapters without content',
        summaryResponseSchema,
        [400, 404, 413, 429, 500],
        parameters(summaryParamsSchema, 'path'),
      ),
    },
    '/api/chapters/{id}': {
      get: operation(
        'Chapter content and adjacent chapter IDs',
        chapterResponseSchema,
        [400, 404, 413, 429, 500],
        parameters(chapterParamsSchema, 'path'),
      ),
    },
    '/api/genres': {
      get: operation(
        'Genres sorted by name with book counts',
        genresResponseSchema,
        [400, 413, 429, 500],
      ),
    },
  },
};

function userPaths() {
  const result: Record<string, Record<string, unknown>> = {};
  function add(
    path: string,
    method: string,
    summary: string,
    response: z.ZodType,
    body?: z.ZodType,
    security: 'bearerAuth' | 'refreshCookie' | null = 'bearerAuth',
    status = 200,
  ) {
    const params = path.includes('{chapterId}')
      ? [
          {
            name: 'chapterId',
            in: 'path',
            required: true,
            schema: jsonSchema(chapterParamsSchema, 'input').properties?.id,
          },
        ]
      : path.includes('{slug}')
        ? parameters(bookParamsSchema, 'path')
        : [];
    result[path] ??= {};
    result[path][method] = {
      summary,
      parameters: params,
      security: security ? [{ [security]: [] }] : [],
      description:
        'Strict input; no query parameters. Responses use Cache-Control: no-store. Auth endpoints reject untrusted Origin headers. Google sign-in accepts an ID token credential (maximum 8192 characters), verifies signature, audience, issuer, expiry and verified email; accounts are identified only by Google subject. Invalid tokens return 401, email collisions on new subjects return 409, missing configuration or Google key outages return 503. Refresh rotates the Secure, HttpOnly, SameSite=Strict cookie (Path=/api/auth). Within 10 seconds reuse returns REFRESH_CONFLICT (409) without clearing the cookie; later reuse revokes the family.',
      ...(body
        ? {
            requestBody: {
              required: true,
              content: {
                'application/json': { schema: jsonSchema(body, 'input') },
              },
            },
          }
        : {}),
      responses: {
        [status]: {
          description: 'Success',
          content: { 'application/json': { schema: jsonSchema(response) } },
        },
        ...Object.fromEntries(
          [400, 401, 403, 404, 409, 429, 500, 503].map((code) => [
            code,
            {
              description: 'Request failed (409 includes REFRESH_CONFLICT)',
              content: {
                'application/json': { schema: jsonSchema(errorResponseSchema) },
              },
            },
          ]),
        ),
      },
    };
  }
  add(
    '/api/auth/google',
    'post',
    'Verify Google ID token and start a session',
    sessionResponseSchema,
    googleSignInSchema,
    null,
  );
  add(
    '/api/auth/refresh',
    'post',
    'Rotate refresh cookie and issue an access token',
    sessionResponseSchema,
    emptyQuerySchema,
    'refreshCookie',
  );
  add(
    '/api/auth/logout',
    'post',
    'Revoke refresh family and clear cookie',
    okResponseSchema,
    emptyQuerySchema,
    'refreshCookie',
  );
  add('/api/me', 'get', 'Current profile', userResponseSchema);
  add(
    '/api/me',
    'patch',
    'Update display name or default level',
    userResponseSchema,
    profilePatchSchema,
  );
  add(
    '/api/me/progress/{chapterId}',
    'get',
    'Saved chapter progress (null if unread)',
    progressResponseSchema,
  );
  add(
    '/api/me/progress/{chapterId}',
    'put',
    'Save chapter percent (last write wins)',
    progressResponseSchema,
    progressInputSchema,
  );
  add(
    '/api/me/continue-reading',
    'get',
    'Latest chapter per book; advance at 98%, omit completed books; at most 12',
    continueResponseSchema,
  );
  add(
    '/api/me/bookmarks',
    'get',
    'My bookmarked books',
    bookmarksResponseSchema,
  );
  add(
    '/api/me/bookmarks/{slug}',
    'put',
    'Bookmark a book idempotently',
    okResponseSchema,
    emptyQuerySchema,
  );
  add(
    '/api/me/bookmarks/{slug}',
    'delete',
    'Remove bookmark idempotently',
    okResponseSchema,
  );
  add(
    '/api/me/words',
    'get',
    'My words, alphabetical cursor; at most 100, follow next as after',
    wordsResponseSchema,
  );
  add(
    '/api/me/words',
    'put',
    'Upsert normalized word; preserve mastered status',
    savedWordResponseSchema,
    saveWordSchema,
  );
  add(
    '/api/me/words/{word}',
    'patch',
    'Set remembered status',
    savedWordResponseSchema,
    masteredInputSchema,
  );
  add(
    '/api/me/words/{word}',
    'delete',
    'Delete word idempotently',
    okResponseSchema,
  );
  for (const method of ['patch', 'delete'])
    Object.assign(result['/api/me/words/{word}']![method] as object, {
      parameters: parameters(wordParamsSchema, 'path'),
    });
  Object.assign(result['/api/me/words']!.get as object, {
    parameters: parameters(wordsQuerySchema, 'query'),
    description:
      'Bearer subject scope; no-store. Follow next cursor until null to review all words.',
  });
  return result;
}

function adminPaths() {
  const result: Record<string, Record<string, unknown>> = {};
  const paginated = (schema: z.ZodType) =>
    z.object({ data: z.array(schema), meta: paginationSchema });
  const summaryRecord = adminSummarySchema.omit({ chapters: true });
  const add = (
    path: string,
    method: string,
    summary: string,
    response: z.ZodType,
    body?: z.ZodType,
    query?: z.ZodType,
  ) => {
    const status =
      method === 'post' && !path.endsWith('/regenerate') ? 201 : 200;
    const responses: Record<string, unknown> = {
      [status]: {
        description: 'Success',
        headers: {
          'Cache-Control': { schema: { type: 'string' }, example: 'no-store' },
        },
        content: { 'application/json': { schema: jsonSchema(response) } },
      },
    };
    for (const code of [
      400,
      401,
      403,
      404,
      409,
      413,
      429,
      500,
      ...(path.endsWith('/regenerate') ? [502, 503] : []),
    ])
      responses[code] = {
        description:
          (
            {
              401: 'Authentication required',
              403: 'ADMIN role required',
              409: 'Unique slug, Gutenberg ID, book level or chapter order conflict',
              429: 'AI user quota exceeded (default 20/hour)',
              502: 'AI upstream failure (sanitized)',
              503: 'AI_NOT_CONFIGURED',
            } as Record<number, string>
          )[code] ?? 'Request failed',
        content: {
          'application/json': { schema: jsonSchema(errorResponseSchema) },
        },
      };
    (result[path] ??= {})[method] = {
      summary,
      description:
        'ADMIN only. Cache-Control: no-store.' +
        (path.endsWith('/regenerate')
          ? ' Normal provider API; preview only, never persists. Level from stored summary; source is matching ADVANCED chapter or current chapter. Usage cost is an estimate in USD.'
          : ''),
      security: [{ bearerAuth: [] }],
      parameters: [
        ...(path.includes('{id}')
          ? parameters(adminIdParamsSchema, 'path')
          : []),
        ...(query ? parameters(query, 'query') : []),
      ],
      ...(body
        ? {
            requestBody: {
              required: true,
              content: {
                'application/json': { schema: jsonSchema(body, 'input') },
              },
            },
          }
        : {}),
      responses,
    };
  };
  add(
    '/api/admin/books',
    'get',
    'List all book fields',
    paginated(adminBookSchema),
    undefined,
    adminPageSchema,
  );
  add(
    '/api/admin/books',
    'post',
    'Create book',
    z.object({ data: adminBookSchema }),
    adminBookInputSchema,
  );
  add(
    '/api/admin/books/{id}',
    'get',
    'Get book',
    z.object({ data: adminBookSchema }),
  );
  add(
    '/api/admin/books/{id}',
    'patch',
    'Edit book',
    z.object({ data: adminBookSchema }),
    adminBookPatchSchema,
  );
  add(
    '/api/admin/books/{id}',
    'delete',
    'Delete book and dependent content',
    okResponseSchema,
  );
  add(
    '/api/admin/books/{id}/summaries',
    'get',
    'List summaries and chapters',
    z.object({ data: z.array(adminSummarySchema) }),
  );
  add(
    '/api/admin/books/{id}/summaries',
    'post',
    'Create unique book level',
    z.object({ data: summaryRecord }),
    adminSummaryInputSchema,
  );
  add(
    '/api/admin/summaries/{id}',
    'patch',
    'Edit overview',
    z.object({ data: summaryRecord }),
    adminSummaryPatchSchema,
  );
  add(
    '/api/admin/summaries/{id}',
    'delete',
    'Delete summary and chapters',
    okResponseSchema,
  );
  add(
    '/api/admin/summaries/{id}/chapters',
    'post',
    'Create chapter and compute metrics',
    z.object({ data: adminChapterSchema }),
    adminChapterInputSchema,
  );
  add(
    '/api/admin/chapters/{id}',
    'get',
    'Get chapter for editing',
    z.object({ data: adminChapterSchema }),
  );
  add(
    '/api/admin/chapters/{id}',
    'patch',
    'Edit chapter; recompute metrics on content save',
    z.object({ data: adminChapterSchema }),
    adminChapterPatchSchema,
  );
  add('/api/admin/chapters/{id}', 'delete', 'Delete chapter', okResponseSchema);
  add(
    '/api/admin/quality',
    'get',
    'Paginated current validator report; filter before pagination',
    paginated(qualityItemSchema),
    undefined,
    adminQualityQuerySchema,
  );
  add(
    '/api/admin/chapters/{id}/regenerate',
    'post',
    'Generate an unsaved preview',
    z.object({ data: regenerationSchema }),
    z.object({}).strict(),
  );
  return result;
}
