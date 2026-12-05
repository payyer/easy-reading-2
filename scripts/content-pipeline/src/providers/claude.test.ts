import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ClaudeProvider } from './claude';
import { responseSchema } from '../prompts';
import { outputSchema } from '../schemas';

afterEach(() => vi.unstubAllGlobals());

describe('Claude wire schema (mocked HTTP; no paid calls)', () => {
  it('sends exact API-compatible full and single-level schemas', async () => {
    const sent: Record<string, unknown>[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: unknown, init: RequestInit) => {
        sent.push(JSON.parse(String(init.body)));
        return Response.json({ id: 'batch-test' });
      }),
    );
    const provider = new ClaudeProvider('claude-haiku-5-5', 'dummy-test-key');
    await provider.submitBatch([
      {
        id: 'full',
        prompt: 'source',
        schema: z.toJSONSchema(responseSchema()),
      },
      {
        id: 'repair',
        prompt: 'repair beginner',
        schema: z.toJSONSchema(responseSchema('beginner')),
      },
    ]);
    const requests = sent[0]!.requests as {
      custom_id: string;
      params: {
        output_config: { format: { type: string; schema: unknown } };
        model: string;
        max_tokens: number;
      };
    }[];
    const text = { type: 'string', description: '{minLength: 1}' };
    expect(requests[0]!.params.output_config.format).toEqual({
      type: 'json_schema',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: [
          'beginner',
          'intermediate',
          'advanced',
          'keyVocabulary',
          'quiz',
        ],
        properties: {
          beginner: text,
          intermediate: text,
          advanced: text,
          keyVocabulary: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['word', 'definition'],
              properties: {
                word: { type: 'string' },
                definition: { type: 'string' },
              },
            },
          },
          quiz: {
            type: 'array',
            description: '{maxItems: 5, minItems: 3}',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['question', 'options', 'answer'],
              properties: {
                question: {
                  type: 'string',
                  description: '{minLength: 1, maxLength: 1000}',
                },
                options: {
                  type: 'array',
                  items: {
                    type: 'string',
                    description: '{minLength: 1, maxLength: 500}',
                  },
                  description: '{maxItems: 4, minItems: 4}',
                },
                answer: {
                  type: 'integer',
                  description: '{minimum: 0, maximum: 3}',
                },
              },
            },
          },
        },
      },
    });
    expect(requests[1]!.params.output_config.format).toEqual({
      type: 'json_schema',
      schema: {
        type: 'object',
        properties: { beginner: text },
        required: ['beginner'],
        additionalProperties: false,
      },
    });
    expect(requests.map((r) => r.custom_id)).toEqual(['full', 'repair']);
    for (const r of requests) {
      expect(r.params.model).toBe('claude-haiku-5-5');
      expect(r.params.max_tokens).toBe(24000);
      expect(r.params).not.toHaveProperty('temperature');
    }
    // The transport transform must never weaken local response validation.
    expect(
      outputSchema.safeParse({
        beginner: '',
        intermediate: 'x',
        advanced: 'x',
        keyVocabulary: [],
        quiz: [{ question: 'q', options: ['a'], answer: 7 }],
      }).success,
    ).toBe(false);
    expect(responseSchema('beginner').safeParse({ beginner: '' }).success).toBe(
      false,
    );
  });
});
