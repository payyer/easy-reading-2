import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  chapterParamsSchema,
  type Chapter,
  type Level,
} from '@easyreading/shared';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { bookOptions, chapterOptions, summaryOptions } from '../api';
import { Button, Failure, Modal, Skeleton } from '../components';
import { mapChapter } from '../reading';
import { usePreferences } from '../preferences';
import { DictionaryPopup } from '../dictionary-popup';
import { normalizeWord } from '../dictionary';
import { ReadAloud } from '../read-aloud';
import { ChapterQuiz } from '../chapter-quiz';
import NotFound from './NotFound';
import { useReadingProgress } from '../use-reading-progress';
import { useSession } from '../session';
function ReaderContent({ chapter }: { chapter: Chapter }) {
  const article = useRef<HTMLElement>(null);
  const userId = useSession((s) => s.user?.id);
  const progress = useReadingProgress(chapter.id, article);
  const { fontSize, theme, setFontSize, setTheme } = usePreferences();
  const book = useQuery(bookOptions(chapter.book.slug));
  const client = useQueryClient();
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
      if (next) navigate(`/read/${next.id}`);
      else
        setNotice('This level has no chapters yet. You can keep reading here.');
    } catch (error) {
      if (!mounted.current) return;
      setSwitchError(
        error instanceof Error ? error : new Error('Unable to switch levels.'),
      );
    } finally {
      if (mounted.current) setSwitching(false);
    }
  }
  return (
    <div className={`reader ${theme === 'dark' ? 'reader-dark' : ''}`}>
      <div className="reader-inner page-container">
        <div className="reader-toolbar">
          <Link
            className="text-link"
            to={`/books/${chapter.book.slug}?level=${chapter.level.toLowerCase()}`}
          >
            ← Contents
          </Link>
          <div className="reader-controls">
            <label>
              Text size{' '}
              <select
                className="input"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
              >
                {Array.from({ length: 13 }, (_, i) => i + 16).map((size) => (
                  <option key={size} value={size}>
                    {size}px
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reading level
              <select
                className="input"
                value={chapter.level}
                disabled={
                  book.isPending || book.isError || switching || !levels.length
                }
                onChange={(e) => void switchLevel(e.target.value as Level)}
              >
                {levels.length ? (
                  levels.map((level) => (
                    <option key={level} value={level}>
                      {level[0] + level.slice(1).toLowerCase()}
                    </option>
                  ))
                ) : (
                  <option value={chapter.level}>
                    {book.isPending
                      ? 'Loading…'
                      : book.isError
                        ? 'Unavailable'
                        : 'No levels'}
                  </option>
                )}
              </select>
            </label>
            <Button
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </Button>
            <Button onClick={() => setHelp(true)}>Reading help</Button>
          </div>
          {(book.isPending ||
            book.isError ||
            !levels.length ||
            switching ||
            switchError ||
            notice) && (
            <div className="reader-toolbar-feedback">
              {book.isPending && <p role="status">Loading available levels…</p>}
              {book.isError && (
                <div className="reader-toolbar-error" role="alert">
                  <p>{book.error.message}</p>
                  <Button onClick={() => void book.refetch()}>
                    Retry levels
                  </Button>
                </div>
              )}
              {book.isSuccess && !levels.length && (
                <p>No other levels are available.</p>
              )}
              {switching && <p role="status">Opening your new level…</p>}
              {switchError && (
                <div className="reader-toolbar-error" role="alert">
                  <p>{switchError.message}</p>
                  <Button onClick={() => void switchLevel(target)}>
                    Retry level change
                  </Button>
                </div>
              )}
              {notice && <p role="status">{notice}</p>}
            </div>
          )}
        </div>
        <div className="reader-toolbar space-y-3">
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
            <Button onClick={progress.retry}>Retry progress</Button>
          </div>
        )}
        <article ref={article} className="reading-content" style={{ fontSize }}>
          <p className="font-sans text-sm">
            {chapter.book.title} / Chapter {chapter.order} ·{' '}
            {chapter.estimatedMinutes} min read
          </p>
          <h1>{chapter.title}</h1>
          {chapter.content.trim() ? (
            chapter.content.split(/\r?\n\s*\r?\n/).map((paragraph, i) => (
              <p
                key={i}
                className="whitespace-pre-line"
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
                      <span key={j} data-word={part}>
                        {part}
                      </span>
                    ) : (
                      part
                    ),
                  )}
              </p>
            ))
          ) : (
            <p>
              This chapter has no text yet. Choose another chapter from the
              contents.
            </p>
          )}
        </article>
        <ChapterQuiz key={chapter.id} quiz={chapter.quiz} />
        <nav aria-label="Chapter navigation" className="chapter-nav">
          {chapter.previousChapterId ? (
            <Link className="button" to={`/read/${chapter.previousChapterId}`}>
              ← Previous chapter
            </Link>
          ) : (
            <span>First chapter</span>
          )}
          {chapter.nextChapterId ? (
            <Link className="button" to={`/read/${chapter.nextChapterId}`}>
              Next chapter →
            </Link>
          ) : (
            <Link className="button" to={`/books/${chapter.book.slug}`}>
              Chapter complete! Back to book →
            </Link>
          )}
        </nav>
        {help && (
          <Modal
            title="Make yourself comfortable"
            onClose={() => setHelp(false)}
          >
            <p>
              Adjust text size and light or dark mode above. Your preferences
              stay on this device. Switching levels opens the same chapter
              number, or the nearest available chapter if it is missing.
            </p>
          </Modal>
        )}
      </div>
    </div>
  );
}
export default function Reader() {
  const { id = '' } = useParams();
  const valid = chapterParamsSchema.safeParse({ id }).success;
  const chapter = useQuery({ ...chapterOptions(id), enabled: valid });
  if (!valid) return <NotFound />;
  if (chapter.isPending) return <Skeleton page />;
  if (chapter.isError)
    return (
      <Failure error={chapter.error} retry={() => void chapter.refetch()} />
    );
  return <ReaderContent key={id} chapter={chapter.data.data} />;
}
