import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { atomicText } from './state';
export function cleanGutenberg(raw: string): string {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const start = /^\*\*\* START OF .*?\*\*\*.*$/m.exec(text);
  const end = /^\*\*\* END OF .*?\*\*\*.*$/m.exec(text);
  if (!start || !end || end.index <= start.index)
    throw new Error('Missing Gutenberg boundaries');
  return text.slice(start.index + start[0].length, end.index).trim();
}
export async function download(root: string, id: number): Promise<string> {
  const path = join(root, 'cache', `${id}.txt`);
  try {
    return cleanGutenberg(await readFile(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const response = await fetch(
    `https://www.gutenberg.org/ebooks/${id}.txt.utf-8`,
  );
  if (!response.ok) throw new Error(`Gutenberg HTTP ${response.status}`);
  const raw = await response.text();
  const cleaned = cleanGutenberg(raw);
  await atomicText(path, raw);
  return cleaned;
}
