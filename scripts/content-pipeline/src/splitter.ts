export interface SourceChapter {
  order: number;
  sourceChapter: number;
  part: number;
  title: string;
  text: string;
}
export function splitChapters(
  text: string,
  pattern: string,
  expected?: number,
  maxWords = 4000,
): SourceChapter[] {
  if (maxWords < 1) throw new Error('maxWords must be positive');
  const matches = [...text.matchAll(new RegExp(pattern, 'gm'))];
  if (
    !matches.length ||
    (expected !== undefined && matches.length !== expected)
  )
    throw new Error(
      `Chapter count ${matches.length}; expected ${expected ?? 'at least one'} (check TOC/edition)`,
    );
  const result: SourceChapter[] = [];
  matches.forEach((match, index) => {
    const body = text
      .slice(match.index + match[0].length, matches[index + 1]?.index)
      .trim();
    const words = body.split(/\s+/).filter(Boolean);
    if (!words.length) throw new Error('Empty source chapter');
    for (
      let offset = 0, part = 1;
      offset < words.length;
      offset += maxWords, part++
    )
      result.push({
        order: result.length + 1,
        sourceChapter: index + 1,
        part,
        title: `${match[0].trim()}${words.length > maxWords ? ` (part ${part})` : ''}`,
        text: words.slice(offset, offset + maxWords).join(' '),
      });
  });
  return result;
}
