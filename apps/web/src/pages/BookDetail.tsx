import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookParamsSchema, levelSchema, type Level } from '@easyreading/shared';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { bookOptions, summaryOptions } from '../api';
import {
  Badge,
  Cover,
  Empty,
  Failure,
  LevelTag,
  Skeleton,
} from '../components';
import NotFound from './NotFound';
import { useSession } from '../session';
import { BookmarkToggle } from '../user-components';
function Chapters({ slug, level }: { slug: string; level: Level }) {
  const summary = useQuery(summaryOptions(slug, level));
  if (summary.isPending) return <Skeleton />;
  if (summary.isError)
    return (
      <Failure error={summary.error} retry={() => void summary.refetch()} />
    );
  return (
    <>
      <p className="my-6 max-w-prose leading-relaxed">
        {summary.data.data.overview}
      </p>
      {summary.data.data.chapters.length ? (
        <ol className="chapter-list">
          {summary.data.data.chapters.map((ch) => (
            <li key={ch.id}>
              <Link to={`/read/${ch.id}`}>
                <span className="font-bold">
                  {String(ch.order).padStart(2, '0')} / {ch.title}
                </span>
                <span>{ch.estimatedMinutes} min →</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <Empty title="Chapters are growing.">
          <p>This level has no chapters yet. Try another available level.</p>
        </Empty>
      )}
    </>
  );
}
export default function BookDetail() {
  const user = useSession((s) => s.user);
  const { slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const valid = bookParamsSchema.safeParse({ slug }).success;
  const book = useQuery({ ...bookOptions(slug), enabled: valid });
  useEffect(() => {
    if (book.data) document.title = book.data.data.title + ' | EasyReading';
  }, [book.data]);
  if (!valid) return <NotFound />;
  if (book.isPending) return <Skeleton page />;
  if (book.isError)
    return <Failure error={book.error} retry={() => void book.refetch()} />;
  const data = book.data.data;
  const parsed = levelSchema.safeParse(params.get('level')?.toUpperCase());
  const level =
    parsed.success && data.levels.includes(parsed.data)
      ? parsed.data
      : !params.has('level') &&
          user &&
          data.levels.includes(user.preferredLevel)
        ? user.preferredLevel
        : data.levels[0];
  return (
    <>
      <Link className="text-link" to="/books">
        ← The bookshelf
      </Link>
      <section className="book-detail section">
        <Cover book={data} />
        <div>
          <Badge>{data.genre}</Badge>
          <h1>{data.title}</h1>
          <p className="font-bold">
            {data.author}
            {data.publishedYear !== null ? ` · ${data.publishedYear}` : ''}
          </p>
          <p className="my-6 leading-relaxed">{data.description}</p>
          <div className="book-actions">
            <BookmarkToggle slug={slug} />
            <a
              className="text-link"
              href={`https://www.gutenberg.org/ebooks/${data.gutenbergId}`}
            >
              Original on Project Gutenberg ↗
            </a>
          </div>
        </div>
      </section>
      <section aria-labelledby="level-title">
        <h2 id="level-title">Choose your reading level</h2>
        {params.has('level') &&
          (!parsed.success || !data.levels.includes(parsed.data)) && (
            <p role="status">
              That level is unavailable. Showing the first available level.
            </p>
          )}
        <div className="my-6 flex flex-wrap gap-4">
          {data.levels.map((l) => (
            <button
              className="button"
              key={l}
              aria-pressed={l === level}
              onClick={() => setParams({ level: l.toLowerCase() })}
            >
              <LevelTag level={l} />
            </button>
          ))}
        </div>
        {level ? (
          <Chapters key={level} slug={slug} level={level} />
        ) : (
          <Empty title="This story is still growing.">
            <p>No reading levels are available yet.</p>
          </Empty>
        )}
      </section>
    </>
  );
}
