import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SavedWord } from '@easyreading/shared';
import { Link } from 'react-router-dom';
import { Button, Empty, Skeleton } from '../components';
import { useSession } from '../session';
import { wordsOptions, masterWord, deleteWord } from '../vocabulary-api';
function VocabularyContent({ id }: { id: string }) {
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
      void client.invalidateQueries({ queryKey: ['user', id, 'words'] });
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
      <h1 className="text-3xl font-extrabold">Từ vựng của tôi</h1>
      <label>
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
        <section aria-label="Ôn tập" className="card space-y-4">
          <p role="status">
            Tiến độ: {index}/{queue.length}
          </p>
          {card ? (
            <>
              <h2 className="text-2xl font-bold">{card.word}</h2>
              <Button
                aria-pressed={flipped}
                onClick={() => setFlipped((f) => !f)}
              >
                Lật thẻ
              </Button>
              {flipped && (
                <>
                  <p>{card.definition}</p>
                  <p>{card.contextSentence}</p>
                  <Button
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({
                        word: card.word,
                        mastered: true,
                        review: true,
                      })
                    }
                  >
                    Đã nhớ
                  </Button>
                  <Button
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({
                        word: card.word,
                        mastered: false,
                        review: true,
                      })
                    }
                  >
                    Chưa nhớ
                  </Button>
                </>
              )}
            </>
          ) : (
            <p>Đã hoàn thành lượt ôn tập!</p>
          )}
          <Button disabled={mutation.isPending} onClick={() => setQueue(null)}>
            Kết thúc
          </Button>
        </section>
      )}
      {!query.data.data.length && (
        <Empty title="Chưa có từ vựng.">
          <p>Tra và lưu từ khi đọc sách để bắt đầu.</p>
        </Empty>
      )}
      <ul className="space-y-4">
        {query.data.data
          .filter((row) => !unlearned || !row.mastered)
          .map((row) => (
            <li className="card space-y-3" key={row.word}>
              <h2 className="font-bold">{row.word}</h2>
              <p>{row.definition}</p>
              <p>{row.contextSentence}</p>
              {row.chapterId ? (
                <Link className="text-link" to={`/read/${row.chapterId}`}>
                  Về chương sách
                </Link>
              ) : (
                <p>Chương sách không còn khả dụng.</p>
              )}
              <div className="flex gap-3">
                <Button
                  disabled={mutation.isPending || !!queue}
                  onClick={() =>
                    mutation.mutate({ word: row.word, mastered: !row.mastered })
                  }
                >
                  {row.mastered ? 'Đánh dấu chưa thuộc' : 'Đánh dấu đã thuộc'}
                </Button>
                <Button
                  disabled={mutation.isPending || !!queue}
                  onClick={() => mutation.mutate({ word: row.word })}
                >
                  Xóa {row.word}
                </Button>
              </div>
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
export default function Vocabulary() {
  const id = useSession((s) => s.user?.id);
  return id ? <VocabularyContent key={id} id={id} /> : null;
}
