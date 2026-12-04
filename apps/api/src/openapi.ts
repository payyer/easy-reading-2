import { z } from 'zod';
import {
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
} from '@easyreading/shared';

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output' = 'output') => {
  const result = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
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
  paths: {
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
