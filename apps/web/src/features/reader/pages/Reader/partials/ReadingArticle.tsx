import { type Chapter } from '@easyreading/shared';
import type { RefObject } from 'react';
import { normalizeWord } from '@/features/reader/lib/dictionary';
const readingSizes: Record<number, string> = {
  '16': 'text-[16px] leading-8',
  '17': 'text-[17px] leading-8',
  '18': 'text-[18px] leading-8',
  '19': 'text-[19px] leading-8',
  '20': 'text-[20px] leading-8',
  '21': 'text-[21px] leading-8',
  '22': 'text-[22px] leading-9',
  '23': 'text-[23px] leading-9',
  '24': 'text-[24px] leading-9',
  '25': 'text-[25px] leading-9',
  '26': 'text-[26px] leading-9',
  '27': 'text-[27px] leading-9',
  '28': 'text-[28px] leading-9',
};
const wordStates = {
  saved: 'bg-word-saved shadow-word-saved rounded-reading px-0.75 py-0',
  selected:
    'bg-word-mark shadow-word rounded-reading px-0.75 py-0 outline-2 outline-solid outline-read-ink outline-offset-1',
  plain: '',
} as const;
function wordClasses(saved: boolean, selected: boolean) {
  return [
    'cursor-pointer hover:bg-word-mark hover:rounded-reading',
    wordStates[saved ? 'saved' : selected ? 'selected' : 'plain'],
  ]
    .filter(Boolean)
    .join(' ');
}
export function ReadingArticle({
  chapter,
  article,
  fontSize,
  lookup,
  savedWords,
  setLookup,
}: {
  chapter: Chapter;
  article: RefObject<HTMLElement | null>;
  fontSize: number;
  lookup: { word: string; context: string } | null;
  savedWords: Set<string | undefined>;
  setLookup: (value: { word: string; context: string }) => void;
}) {
  return (
    <article
      ref={article}
      className={`pixel-frame max-w-reading font-book wrap-anywhere [&_*]:animate-none [&_*]:transition-none bg-read-bg text-read-ink pixel-depth-0 mx-auto my-12 ${readingSizes[fontSize]}`}
    >
      <div className="max-w-reading px-6 py-8 mx-auto my-0" lang="en">
        <div className="font-pixel text-caption leading-4.5 font-bold tracking-pixel uppercase text-read-muted">
          Chapter {chapter.order} · Level{' '}
          {chapter.level === 'BEGINNER'
            ? 1
            : chapter.level === 'INTERMEDIATE'
              ? 2
              : 3}
        </div>
        <p
          className="font-pixel-vi text-ui-sm leading-6 text-read-muted font-normal not-italic mt-0 mb-4 mx-0"
          lang="vi"
        >
          {chapter.book.title} / Chương {chapter.order} ·{' '}
          {chapter.estimatedMinutes} phút đọc
        </p>
        <h1 className="text-3xl leading-9.5 font-semibold mt-2 mb-6 mx-0">
          {chapter.title}
        </h1>
        {chapter.content.trim() ? (
          chapter.content.split(/\r?\n\s*\r?\n/).map((paragraph, i) => (
            <p
              key={i}
              className="whitespace-pre-line mt-0 mb-4 mx-0"
              onClick={(event) => {
                if (window.getSelection()?.toString()) return;
                const target = event.target as HTMLElement;
                const word = normalizeWord(target.dataset.word ?? '');
                if (word) {
                  const offset = Array.from(event.currentTarget.childNodes)
                    .slice(
                      0,
                      Array.from(event.currentTarget.childNodes).indexOf(
                        target,
                      ),
                    )
                    .reduce(
                      (n, node) => n + (node.textContent?.length ?? 0),
                      0,
                    );
                  const sentences = paragraph.match(
                    /[^.!?]+[.!?]*|[.!?]+/g,
                  ) ?? [paragraph];
                  let end = 0;
                  const context =
                    sentences.find((sentence) => {
                      end += sentence.length;
                      return end > offset;
                    }) ?? paragraph;
                  setLookup({ word, context: context.trim() });
                }
              }}
            >
              {paragraph
                .split(/([a-zA-Z]+(?:['’-][a-zA-Z]+)*)/g)
                .map((part, j) =>
                  j % 2 ? (
                    <span
                      key={j}
                      data-word={part}
                      className={wordClasses(
                        savedWords.has(normalizeWord(part)),
                        lookup?.word === normalizeWord(part),
                      )}
                    >
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
            </p>
          ))
        ) : (
          <p className="font-sans mt-0 mb-4 mx-0" lang="vi">
            Chương này chưa có nội dung. Bạn chọn chương khác trong mục lục nhé.
          </p>
        )}
      </div>
    </article>
  );
}
