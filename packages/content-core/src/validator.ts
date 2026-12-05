// The declaration must follow source types into API/pipeline TypeScript compilation.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./wink.d.ts" />
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { syllable } from 'syllable';
import lemma from 'wink-lemmatizer';
import { levels, type Book, type Level } from './schemas';
export function validateOverviews(book: Book, lexicon: Lexicon): void {
  for (const level of levels) {
    const result = validate(
      book.overviews[level],
      level,
      lexicon,
      book.characters.map((c) => c.split(':')[0]!),
    );
    if (!result.pass)
      throw new Error(
        `${book.slug} ${level} overview: ${result.reasons.join('; ')}`,
      );
  }
}
export interface Lexicon {
  beginner: Set<string>;
  intermediate: Set<string>;
}
export async function loadLexicon(
  root = fileURLToPath(new URL('../', import.meta.url)),
): Promise<Lexicon> {
  const csv = await readFile(join(root, 'wordlists', 'ngsl.csv'), 'utf8');
  const rows = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((row) => row.split(',').map((x) => x.replace(/^"|"$/g, '').trim()));
  const ranked = rows
    .filter((r) => /^\d+$/.test(r[1] ?? '') && /^[a-z]+$/i.test(r[0] ?? ''))
    .sort((a, b) => Number(a[1]) - Number(b[1]));
  if (ranked.length < 2800)
    throw new Error('Official NGSL statistics CSV missing or invalid');
  const supplementary =
    (await readFile(join(root, 'wordlists', 'supplementary.csv'), 'utf8'))
      .toLowerCase()
      .match(/[a-z]+/g) ?? [];
  return {
    beginner: new Set(ranked.slice(0, 1000).map((r) => r[0]!.toLowerCase())),
    intermediate: new Set([
      ...ranked.map((r) => r[0]!.toLowerCase()),
      ...supplementary,
    ]),
  };
}
export function tokens(text: string): string[] {
  return text.match(/[\p{L}]+(?:['’][\p{L}]+)*/gu) ?? [];
}
export function sentences(text: string): string[] {
  return text
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|St)\./gi, '$1')
    .split(/[.!?]+["”’']*(?:\s+|$)/)
    .filter((s) => tokens(s).length);
}
export function roots(word: string): string[] {
  const w = word
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/'s$|s'$/, '');
  const contractions: Record<string, string[]> = {
    "can't": ['can', 'not'],
    "won't": ['will', 'not'],
    "i'm": ['i', 'be'],
    "it's": ['it', 'be'],
  };
  const expanded = contractions[word.toLowerCase().replace(/’/g, "'")];
  if (expanded) return expanded;
  const pronouns: Record<string, string> = {
    him: 'he',
    his: 'he',
    her: 'she',
    hers: 'she',
    them: 'they',
    their: 'they',
    theirs: 'they',
    us: 'we',
    our: 'we',
    ours: 'we',
    me: 'i',
    my: 'i',
    mine: 'i',
    others: 'other',
  };
  if (pronouns[w]) return [w, pronouns[w]];
  const base = w.replace(/n't$/, '').replace(/'(re|ve|ll|d)$/, '');
  return [
    base,
    lemma.noun(base),
    lemma.verb(base),
    lemma.adjective(base),
    lemma.verb(lemma.noun(base)),
  ];
}
export function validate(
  text: string,
  level: Level,
  lexicon: Lexicon,
  names: string[] = [],
) {
  const words = tokens(text);
  const count = words.length;
  const sentenceCount = sentences(text).length;
  const mean = count / Math.max(1, sentenceCount);
  const flesch = count
    ? 206.835 -
      1.015 * mean -
      (84.6 * words.reduce((sum, w) => sum + Math.max(1, syllable(w)), 0)) /
        count
    : 0;
  const normalizeName = (word: string) =>
    word.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
  const proper = new Set(
    names
      .flatMap(tokens)
      .filter((w) => /^[A-Z]/.test(w))
      .map(normalizeName),
  );
  for (const sentence of sentences(text))
    for (const w of tokens(sentence).slice(1))
      if (/^[A-Z][a-z]+$/.test(w) && !lexicon.intermediate.has(w.toLowerCase()))
        proper.add(normalizeName(w));
  const eligible = words.filter((w) => !proper.has(normalizeName(w)));
  const off =
    level === 'advanced'
      ? []
      : eligible.filter((w) => !roots(w).some((r) => lexicon[level].has(r)));
  const ratio = off.length / Math.max(1, eligible.length);
  const reasons: string[] = [];
  if (!count) reasons.push('Empty text');
  if (level === 'beginner' && mean > 12)
    reasons.push(`Mean sentence length ${mean.toFixed(2)} > 12`);
  if (level === 'intermediate' && (mean < 12 || mean > 18))
    reasons.push(`Mean sentence length ${mean.toFixed(2)} outside 12–18`);
  if (level === 'advanced' && mean < 18)
    reasons.push(`Mean sentence length ${mean.toFixed(2)} < 18`);
  if (level === 'beginner' && flesch < 80)
    reasons.push(`Flesch ${flesch.toFixed(2)} < 80`);
  if (level === 'intermediate' && (flesch < 60 || flesch > 80))
    reasons.push(`Flesch ${flesch.toFixed(2)} outside 60–80`);
  if (level === 'advanced' && flesch >= 60)
    reasons.push(`Flesch ${flesch.toFixed(2)} >= 60`);
  if (ratio > 0.05)
    reasons.push(
      `Off-list ${(ratio * 100).toFixed(2)}% > 5%: ${[...new Set(off.map((w) => w.toLowerCase()))].slice(0, 20).join(', ')}`,
    );
  return {
    wordCount: count,
    meanSentenceLength: mean,
    flesch,
    offListRatio: ratio,
    reasons,
    pass: reasons.length === 0,
  };
}
