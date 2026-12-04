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
import NotFound from './NotFound';
function ReaderContent({ chapter }: { chapter: Chapter }) {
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
  const [help, setHelp] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<Error | null>(null);
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState<Level>(chapter.level);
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
      <div className="reader-toolbar">
        <Link
          className="text-link"
          to={`/books/${chapter.book.slug}?level=${chapter.level.toLowerCase()}`}
        >
          ← Contents
        </Link>
        <div className="flex flex-wrap items-center gap-3">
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
          <Button
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </Button>
          <Button onClick={() => setHelp(true)}>Reading help</Button>
        </div>
        <div>
          {book.isPending ? (
            <p role="status">Loading available levels…</p>
          ) : book.isError ? (
            <Failure error={book.error} retry={() => void book.refetch()} />
          ) : book.data.data.levels.length ? (
            <label>
              Reading level{' '}
              <select
                className="input"
                value={chapter.level}
                disabled={switching}
                onChange={(e) => void switchLevel(e.target.value as Level)}
              >
                {book.data.data.levels.map((level) => (
                  <option key={level} value={level}>
                    {level[0] + level.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>No other levels are available.</p>
          )}
          {switching && <p role="status">Opening your new level…</p>}
          {switchError && (
            <Failure
              error={switchError}
              retry={() => void switchLevel(target)}
            />
          )}
          <p role="status">{notice}</p>
        </div>
      </div>
      <article className="reading-content" style={{ fontSize }}>
        <p className="font-sans text-sm">
          {chapter.book.title} / Chapter {chapter.order} ·{' '}
          {chapter.estimatedMinutes} min read
        </p>
        <h1>{chapter.title}</h1>
        {chapter.content.trim() ? (
          chapter.content.split(/\r?\n\s*\r?\n/).map((paragraph, i) => (
            <p key={i} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))
        ) : (
          <p>
            This chapter has no text yet. Choose another chapter from the
            contents.
          </p>
        )}
      </article>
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
        <Modal title="Make yourself comfortable" onClose={() => setHelp(false)}>
          <p>
            Adjust text size and light or dark mode above. Your preferences stay
            on this device. Switching levels opens the same chapter number, or
            the nearest available chapter if it is missing.
          </p>
        </Modal>
      )}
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
