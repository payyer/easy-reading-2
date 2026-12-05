import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { okResponseSchema } from '@easyreading/shared';
import { useSession } from './session';
import { request } from './api';
import { bookmarksOptions, continueOptions } from './user-api';
import { Button, Empty, Failure, Skeleton } from './components';
export function ContinueReading() {
  const user = useSession((s) => s.user);
  const query = useQuery({
    ...continueOptions(user?.id ?? ''),
    enabled: !!user,
  });
  if (!user) return null;
  return (
    <section className="section">
      <h2>Continue reading</h2>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : query.data.data.length ? (
        <ul className="chapter-list">
          {query.data.data.map((item) => (
            <li key={item.book.slug}>
              <Link to={`/read/${item.chapterId}`}>
                {item.book.title} · {item.title} ·{' '}
                {Math.round(item.progressPercent)}%
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Your next chapter awaits.">
          <p>Start a chapter and your place will be saved here.</p>
        </Empty>
      )}
    </section>
  );
}
export function BookmarkToggle({ slug }: { slug: string }) {
  const user = useSession((s) => s.user);
  const client = useQueryClient();
  const query = useQuery({
    ...bookmarksOptions(user?.id ?? ''),
    enabled: !!user,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user)
    return (
      <Link
        className="button"
        to={`/login?returnTo=${encodeURIComponent(`/books/${slug}`)}`}
      >
        Log in to bookmark
      </Link>
    );
  const saved = query.data?.data.some((b) => b.slug === slug) ?? false;
  async function toggle() {
    setBusy(true);
    setError('');
    try {
      await request(`/me/bookmarks/${slug}`, okResponseSchema, undefined, {
        method: saved ? 'DELETE' : 'PUT',
        body: '{}',
      });
      await client.invalidateQueries(bookmarksOptions(user!.id));
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save bookmark',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="bookmark-action">
      {query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <Button
          disabled={busy || query.isPending}
          aria-pressed={saved}
          onClick={() => void toggle()}
        >
          {query.isPending
            ? 'Loading bookmark…'
            : busy
              ? 'Saving…'
              : saved
                ? 'Remove bookmark'
                : 'Bookmark book'}
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
