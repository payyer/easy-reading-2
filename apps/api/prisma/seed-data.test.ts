import { quizSchema, levelSchema } from '@easyreading/shared';
import { describe, expect, it } from 'vitest';
import { Level } from '../src/generated/prisma/enums';
import {
  countWords,
  READING_WORDS_PER_MINUTE,
  seedBook,
  seedSummaries,
} from './seed-data';

describe('seed content (no database)', () => {
  it('provides exactly the three shared and database levels', () => {
    expect(Object.values(Level).sort()).toEqual(
      [...levelSchema.options].sort(),
    );
    expect(seedSummaries.map(({ level }) => level).sort()).toEqual(
      [...levelSchema.options].sort(),
    );
    expect(seedBook.gutenbergId).toBe(11);
  });

  it('counts contractions, hyphenated words, punctuation, and empty input', () => {
    expect(countWords("Alice's well-known cat smiles.\nAgain! ")).toBe(5);
    expect(countWords('  ... ')).toBe(0);
  });

  for (const summary of seedSummaries) {
    it(`${summary.level} has an overview, unique ordered chapters, and accurate metrics`, () => {
      expect(summary.overview.trim().length).toBeGreaterThan(30);
      expect(summary.chapters.length).toBeGreaterThanOrEqual(2);
      const orders = summary.chapters.map(({ order }) => order);
      expect(new Set(orders).size).toBe(orders.length);
      expect(orders).toEqual(orders.map((_, index) => index + 1));

      for (const chapter of summary.chapters) {
        expect(quizSchema.safeParse(chapter.quiz).success).toBe(true);
        expect(chapter.quiz).toEqual(
          seedSummaries[0]!.chapters[chapter.order - 1]!.quiz,
        );
        // Shared questions must be supported by even the shortest level.
        if (chapter.order === 1)
          for (const fact of ['rabbit', 'watch', 'pool'])
            expect(chapter.content.toLowerCase()).toContain(fact);
        else
          for (const fact of ['tea party', 'garden', 'queen', 'game', 'sister'])
            expect(chapter.content.toLowerCase()).toContain(fact);
        const words = chapter.content.trim().split(/\s+/u).length;
        expect(chapter.wordCount).toBe(words);
        expect(words).toBeGreaterThan(80);
        expect(chapter.estimatedMinutes).toBe(
          Math.max(1, Math.ceil(words / READING_WORDS_PER_MINUTE)),
        );
        const sentences = chapter.content.match(/[^.!?]+[.!?]/gu) ?? [];
        const average = words / sentences.length;
        if (summary.level === 'BEGINNER') {
          expect(average).toBeLessThanOrEqual(12);
          expect(chapter.readabilityScore).toBeGreaterThanOrEqual(80);
        } else if (summary.level === 'INTERMEDIATE') {
          expect(average).toBeGreaterThanOrEqual(12);
          expect(average).toBeLessThanOrEqual(18);
          expect(chapter.readabilityScore).toBeGreaterThanOrEqual(60);
          expect(chapter.readabilityScore).toBeLessThanOrEqual(80);
        } else {
          expect(average).toBeGreaterThanOrEqual(18);
          expect(chapter.readabilityScore).toBeLessThan(60);
        }
      }
    });
  }
});
