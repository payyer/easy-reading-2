import type { SavedWord } from '@easyreading/shared';
import type { Dispatch, SetStateAction } from 'react';
import { Button } from '@/components/Button';
import { PixelProgress } from '@/components/PixelProgress';

const reviewCardClasses =
  'space-y-4 border-2 border-outline bg-paper text-ink p-6';

export function ReviewSession({
  queue,
  index,
  card,
  flipped,
  setFlipped,
  busy,
  onReview,
  onEnd,
}: {
  queue: SavedWord[];
  index: number;
  card: SavedWord | undefined;
  flipped: boolean;
  setFlipped: Dispatch<SetStateAction<boolean>>;
  busy: boolean;
  onReview: (mastered: boolean) => void;
  onEnd: () => void;
}) {
  return (
    <section aria-label="Ôn tập" className={reviewCardClasses}>
      <PixelProgress value={index} max={queue.length} label="Tiến độ ôn tập" />
      {card ? (
        <>
          <h2
            className="font-reading text-ui leading-7 font-semibold m-0"
            lang="en"
          >
            {card.word}
          </h2>
          <Button aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
            Lật thẻ
          </Button>
          {flipped && (
            <>
              <p className="col-span-full font-sans text-body-sm leading-5.5 m-0">
                {card.definition}
              </p>
              <p
                className="col-span-full font-reading italic text-body-sm leading-5.5 text-ink-muted m-0"
                lang="en"
              >
                {card.contextSentence}
              </p>
              <Button disabled={busy} onClick={() => onReview(true)}>
                Đã nhớ
              </Button>
              <Button disabled={busy} onClick={() => onReview(false)}>
                Chưa nhớ
              </Button>
            </>
          )}
        </>
      ) : (
        <p>Đã hoàn thành lượt ôn tập!</p>
      )}
      <Button disabled={busy} onClick={onEnd}>
        Kết thúc
      </Button>
    </section>
  );
}
