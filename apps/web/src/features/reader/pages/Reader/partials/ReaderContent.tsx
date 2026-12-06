import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { Select } from '@/components/Input';
import { type Chapter, type Level } from '@easyreading/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Modal } from '@/components/Modal';
import { levelNames } from '@/lib/labels';
import { usePreferences } from '@/lib/preferences';
import { useSession } from '@/lib/session';
import { bookOptions, summaryOptions } from '@/features/books/api';
import { wordMarksOptions } from '@/features/vocabulary/api';
import { ChapterQuiz } from './ChapterQuiz';
import { normalizeWord } from '@/features/reader/lib/dictionary';
import { DictionaryPopup } from './DictionaryPopup';
import { ReadAloud } from './ReadAloud';
import { mapChapter } from '@/features/reader/lib/reading';
import { useReadingProgress } from '@/features/reader/hooks/use-reading-progress';
import { ChapterNavigation } from './ChapterNavigation';
import { ReadingArticle } from './ReadingArticle';
export function ReaderContent({ chapter }: { chapter: Chapter }) {
  const article = useRef<HTMLElement>(null);
  const userId = useSession((s) => s.user?.id);
  const progress = useReadingProgress(chapter.id, article);
  const client = useQueryClient();
  const words = useQuery({
    ...wordMarksOptions(userId),
    enabled: !!userId,
  });
  const savedWords = new Set(words.data?.map(normalizeWord) ?? []);
  const { fontSize, setFontSize } = usePreferences();
  const book = useQuery(bookOptions(chapter.book.slug));
  const navigate = useNavigate();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [lookup, setLookup] = useState<{
    word: string;
    context: string;
  } | null>(null);
  const [help, setHelp] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<Error | null>(null);
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState<Level>(chapter.level);
  const levels = book.data?.data.levels ?? [];
  useEffect(() => {
    document.title = `${chapter.title} · ${chapter.book.title} | EasyReading`;
  }, [chapter.title, chapter.book.title]);
  async function switchLevel(level: Level) {
    setTarget(level);
    setSwitching(true);
    setSwitchError(null);
    setNotice('');
    try {
      const { data } = await client.fetchQuery(
        summaryOptions(chapter.book.slug, level),
      );
      if (!mounted.current) return;
      const next = mapChapter(data.chapters, chapter.order);
      if (next) navigate(paths.read(next.id));
      else setNotice('Trình độ này chưa có chương. Bạn cứ đọc tiếp ở đây nhé.');
    } catch (error) {
      if (!mounted.current) return;
      setSwitchError(
        error instanceof Error ? error : new Error('Chưa đổi được trình độ.'),
      );
    } finally {
      if (mounted.current) setSwitching(false);
    }
  }
  return (
    <div className="min-h-svh pt-6 pb-12 bg-read-bg text-read-ink">
      <div className="reader-inner w-full max-w-page px-page-gutter mx-auto">
        <div className="grid bg-paper-sunk text-ink border-2 border-outline p-4 gap-5">
          <TextLink
            className="justify-self-start"
            to={paths.bookAtLevel(chapter.book.slug, chapter.level)}
          >
            ← Mục lục
          </TextLink>
          <div className="grid grid-cols-2 items-end text-ui-sm md:grid-cols-[8rem_13rem_max-content] gap-4">
            <label className="min-w-0 font-pixel-vi font-normal tracking-normal text-ui leading-6">
              Cỡ chữ{' '}
              <Select
                className="h-13"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
              >
                {Array.from({ length: 13 }, (_, i) => i + 16).map((size) => (
                  <option key={size} value={size}>
                    {size === 22 ? 'Chữ lớn · 22px' : `${size}px`}
                  </option>
                ))}
              </Select>
            </label>
            <label className="min-w-0 font-pixel-vi font-normal tracking-normal text-ui leading-6">
              Trình độ đọc
              <Select
                className="h-13"
                value={chapter.level}
                disabled={
                  book.isPending || book.isError || switching || !levels.length
                }
                onChange={(e) => void switchLevel(e.target.value as Level)}
              >
                {levels.length ? (
                  levels.map((level) => (
                    <option key={level} value={level}>
                      {levelNames[level]}
                    </option>
                  ))
                ) : (
                  <option value={chapter.level}>
                    {book.isPending
                      ? 'Đang tải…'
                      : book.isError
                        ? 'Chưa sẵn sàng'
                        : 'Chưa có trình độ'}
                  </option>
                )}
              </Select>
            </label>
            <Button
              className="w-full min-w-0 h-13"
              onClick={() => setHelp(true)}
            >
              Gợi ý đọc
            </Button>
          </div>
          {(book.isPending ||
            book.isError ||
            !levels.length ||
            switching ||
            switchError ||
            notice) && (
            <div className="grid leading-copy gap-3">
              {book.isPending && <p role="status">Đang tìm các trình độ…</p>}
              {book.isError && (
                <div className="flex flex-wrap items-center gap-4" role="alert">
                  <p>{book.error.message}</p>
                  <Button onClick={() => void book.refetch()}>
                    Tải lại trình độ
                  </Button>
                </div>
              )}
              {book.isSuccess && !levels.length && (
                <p>Chưa có trình độ khác.</p>
              )}
              {switching && <p role="status">Đang mở trình độ mới…</p>}
              {switchError && (
                <div className="flex flex-wrap items-center gap-4" role="alert">
                  <p>{switchError.message}</p>
                  <Button onClick={() => void switchLevel(target)}>
                    Thử đổi lại trình độ
                  </Button>
                </div>
              )}
              {notice && <p role="status">{notice}</p>}
            </div>
          )}
        </div>
        <div className="space-y-3 grid bg-paper-sunk text-ink border-2 border-outline mt-4 p-4 gap-5">
          <ReadAloud text={chapter.content} />
          <p className="text-sm">Nhấp vào từ để tra nghĩa.</p>
        </div>
        {lookup && (
          <DictionaryPopup
            key={`${lookup.word}:${userId ?? 'guest'}`}
            word={lookup.word}
            context={lookup.context}
            chapterId={chapter.id}
            close={() => setLookup(null)}
          />
        )}
        {progress.error && (
          <div role="alert">
            <p>{progress.error}</p>
            <Button onClick={progress.retry}>Lưu lại tiến độ</Button>
          </div>
        )}
        <ReadingArticle
          chapter={chapter}
          article={article}
          fontSize={fontSize}
          lookup={lookup}
          savedWords={savedWords}
          setLookup={setLookup}
        />
        <ChapterQuiz key={chapter.id} quiz={chapter.quiz} />
        <ChapterNavigation chapter={chapter} />
        {help && (
          <Modal title="Đọc thật thoải mái nhé" onClose={() => setHelp(false)}>
            <p>
              Chọn cỡ chữ ở trên. Lựa chọn được lưu trên thiết bị này. Khi đổi
              trình độ, bạn sẽ đến chương cùng số hoặc chương gần nhất.
            </p>
          </Modal>
        )}
      </div>
    </div>
  );
}
