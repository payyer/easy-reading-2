import type { SavedWord } from '@easyreading/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Empty } from '@/components/Empty';
import { Skeleton } from '@/components/Skeleton';
import { pronounceWord } from '@/lib/speech';
import {
  deleteWord,
  masterWord,
  wordsOptions,
} from '@/features/vocabulary/api';
import { VocabCard } from './VocabCard';
import { ReviewSession } from './ReviewSession';
const actionClasses = 'handheld:text-ui handheld:px-3';
export function VocabularyContent({ id }: { id: string }) {
  const stopPlayback = useRef<(() => void) | undefined>(undefined);
  const [audioError, setAudioError] = useState(false);
  useEffect(() => () => stopPlayback.current?.(), []);
  const [after, setAfter] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [unlearned, setUnlearned] = useState(true);
  // Snapshot the queue, including definitions. Refetches never change its order or cursor.
  const [queue, setQueue] = useState<SavedWord[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(false);
  const query = useQuery(wordsOptions(id, after));
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (action: {
      word: string;
      mastered?: boolean;
      review?: boolean;
    }) => {
      if (action.mastered === undefined) await deleteWord(action.word);
      else await masterWord(action.word, action.mastered);
      return action;
    },
    onSuccess: (action) => {
      void client.invalidateQueries({ queryKey: queryKeys.user.words(id) });
      if (action.review) {
        setIndex((i) => i + 1);
        setFlipped(false);
      }
    },
  });
  async function review() {
    setStarting(true);
    setStartError(false);
    try {
      const rows: SavedWord[] = [];
      let cursor = '';
      do {
        const page = await client.fetchQuery({
          ...wordsOptions(id, cursor),
          staleTime: 0,
        });
        rows.push(...page.data);
        cursor = page.next ?? '';
      } while (cursor);
      setQueue(rows.filter((row) => !unlearned || !row.mastered));
      setIndex(0);
      setFlipped(false);
    } catch {
      setStartError(true);
    } finally {
      setStarting(false);
    }
  }
  if (query.isPending) return <Skeleton />;
  if (query.isError)
    return (
      <div role="alert">
        <p>Chưa tải được từ vựng. Vui lòng thử lại.</p>
        <Button onClick={() => void query.refetch()}>Thử lại</Button>
      </div>
    );
  const card = queue?.[index];
  return (
    <div className="space-y-6 py-8">
      <h1 className="text-3xl font-extrabold font-pixel-vi font-normal tracking-normal text-title leading-8">
        Từ vựng của tôi
      </h1>
      <label className="font-pixel-vi font-normal tracking-normal text-ui leading-6">
        <input
          type="checkbox"
          checked={unlearned}
          disabled={!!queue || starting}
          onChange={(e) => setUnlearned(e.target.checked)}
        />{' '}
        Chỉ từ chưa thuộc
      </label>{' '}
      <Button
        disabled={starting || mutation.isPending}
        onClick={() => void review()}
      >
        {starting ? 'Đang chuẩn bị…' : 'Bắt đầu ôn tập'}
      </Button>
      {(startError || mutation.isError) && (
        <p role="alert">Không thể cập nhật từ vựng. Vui lòng thử lại.</p>
      )}
      {queue && (
        <ReviewSession
          queue={queue}
          index={index}
          card={card}
          flipped={flipped}
          setFlipped={setFlipped}
          busy={mutation.isPending}
          onReview={(mastered) =>
            mutation.mutate({ word: card!.word, mastered, review: true })
          }
          onEnd={() => setQueue(null)}
        />
      )}
      {!query.data.data.length && (
        <Empty title="Chưa có từ vựng.">
          <p>Tra và lưu từ khi đọc sách để bắt đầu.</p>
        </Empty>
      )}
      {audioError && (
        <p role="alert">Chưa phát được âm thanh. Vui lòng thử nghe lại.</p>
      )}
      <ul className="grid gap-6">
        {query.data.data
          .filter((row) => !unlearned || !row.mastered)
          .map((row) => (
            <li key={row.word}>
              <VocabCard
                row={row}
                onSpeak={() => {
                  stopPlayback.current?.();
                  setAudioError(false);
                  stopPlayback.current = pronounceWord(
                    row.word,
                    undefined,
                    () => setAudioError(true),
                  );
                }}
                actions={
                  <>
                    <Button
                      className={actionClasses}
                      disabled={mutation.isPending || !!queue}
                      onClick={() =>
                        mutation.mutate({
                          word: row.word,
                          mastered: !row.mastered,
                        })
                      }
                    >
                      {row.mastered
                        ? 'Đánh dấu chưa thuộc'
                        : 'Đánh dấu đã thuộc'}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={mutation.isPending || !!queue}
                      onClick={() => mutation.mutate({ word: row.word })}
                    >
                      Xóa {row.word}
                    </Button>
                  </>
                }
              />
            </li>
          ))}
      </ul>
      {!!query.data.data.length &&
        !query.data.data.some((row) => !unlearned || !row.mastered) && (
          <p>
            Không có từ chưa thuộc trên trang này. Chọn trang tiếp theo hoặc bỏ
            bộ lọc.
          </p>
        )}
      <div className="flex gap-3">
        <Button
          disabled={!history.length || !!queue || starting}
          onClick={() => {
            setAfter(history[history.length - 1]!);
            setHistory((h) => h.slice(0, -1));
          }}
        >
          Trang trước
        </Button>
        <Button
          disabled={!query.data.next || !!queue || starting}
          onClick={() => {
            setHistory((h) => [...h, after]);
            setAfter(query.data.next!);
          }}
        >
          Trang sau
        </Button>
      </div>
    </div>
  );
}
