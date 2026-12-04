import { describe, expect, it } from 'vitest';
import { healthResponseSchema, levelSchema } from './index';

describe('shared contracts', () => {
  it('accepts a healthy response and rejects other statuses', () => {
    expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({
      status: 'ok',
    });
    expect(healthResponseSchema.safeParse({ status: 'down' }).success).toBe(
      false,
    );
  });

  it('accepts all three reading levels and rejects unknown levels', () => {
    for (const level of ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']) {
      expect(levelSchema.parse(level)).toBe(level);
    }
    expect(levelSchema.safeParse('EXPERT').success).toBe(false);
  });
});
