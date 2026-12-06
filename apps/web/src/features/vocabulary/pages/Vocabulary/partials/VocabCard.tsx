import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import type { SavedWord } from '@easyreading/shared';
import { type ReactNode } from 'react';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
export function VocabCard({
  row,
  onSpeak,
  actions,
}: {
  row: SavedWord;
  onSpeak: () => void;
  actions: ReactNode;
}) {
  return (
    <article className="pixel-frame grid grid-cols-[1fr_auto] gap-y-2 gap-x-4 bg-paper text-ink p-4">
      <h3
        className="font-reading text-ui leading-7 font-semibold m-0"
        lang="en"
      >
        {row.word}
      </h3>
      <Button
        variant="default"
        size="icon"
        aria-label={`Nghe ${row.word}`}
        onClick={onSpeak}
      >
        <Icon name="speaker" />
      </Button>
      <p className="col-span-full font-sans text-body-sm leading-5.5 m-0">
        {row.definition}
      </p>
      <p
        className="col-span-full font-reading italic text-body-sm leading-5.5 text-ink-muted m-0"
        lang="en"
      >
        {row.contextSentence}
      </p>
      <div className="col-span-full flex items-center justify-between font-pixel-vi text-ui-sm leading-5 text-ink-muted flex-wrap gap-3">
        <span className="grid gap-2">
          {row.chapterId ? (
            <TextLink to={paths.read(row.chapterId)}>Về chương sách</TextLink>
          ) : (
            <span>Chương sách không còn khả dụng.</span>
          )}
          <span
            className={
              row.mastered ? 'text-leaf-ink inline-flex items-center gap-1' : ''
            }
          >
            {row.mastered && <Icon name="check" size="sm" />}
            {row.mastered ? 'Đã thuộc' : 'Đang học'}
          </span>
        </span>
        {/* The API exposes binary mastery only, so the meter is full or empty. */}
        <span
          className="inline-flex gap-0.75"
          role="img"
          aria-label={row.mastered ? 'Đã thuộc' : 'Chưa đánh dấu đã thuộc'}
        >
          {Array.from({ length: 5 }, (_, i) => (
            <i
              key={i}
              className="size-3 bg-paper-sunk shadow-pip data-mastered:bg-leaf"
              data-mastered={row.mastered || undefined}
            />
          ))}
        </span>
      </div>
      <div className="col-span-full flex flex-wrap pt-2 gap-4">{actions}</div>
    </article>
  );
}
