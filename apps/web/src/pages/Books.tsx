import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom';
import { booksOptions, genresOptions } from '../api';
import { bookSearch, parseBookSearch } from '../reading';
import {
  BookCard,
  Button,
  Empty,
  Failure,
  Input,
  Skeleton,
} from '../components';
export default function Books() {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseBookSearch(params), [params]);
  const canonical = bookSearch(query).toString();
  useEffect(() => {
    if (params.toString() !== canonical)
      setParams(canonical, { replace: true });
  }, [params, canonical, setParams]);
  const location = useLocation();
  const navigationType = useNavigationType();
  const [draftState, setDraftState] = useState({
    locationKey: location.key,
    value: query.q ?? '',
    pendingSearch: null as string | null,
  });
  // Keep the exact input for our debounce; external navigation restores the URL value.
  if (draftState.locationKey !== location.key) {
    const fromDraft =
      navigationType === 'REPLACE' &&
      draftState.pendingSearch === location.search.slice(1);
    setDraftState({
      locationKey: location.key,
      value: fromDraft ? draftState.value : (query.q ?? ''),
      pendingSearch: null,
    });
  }
  const draft = draftState.value;
  const resultsRef = useRef<HTMLDivElement>(null);
  const previousQuery = useRef(query);
  useLayoutEffect(() => {
    const previous = previousQuery.current;
    previousQuery.current = query;
    if (
      previous.page === query.page ||
      previous.q !== query.q ||
      previous.genre !== query.genre
    )
      return;
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [query]);
  const books = useQuery(booksOptions(query));
  const genres = useQuery(genresOptions);
  useEffect(() => {
    if (!books.data) return;
    const lastPage = Math.max(1, books.data.meta.totalPages);
    if (query.page > lastPage) {
      setParams(bookSearch({ ...query, page: lastPage }), { replace: true });
    }
  }, [books.data, query, setParams]);
  function update(values: Partial<typeof query>) {
    setParams(bookSearch({ ...query, ...values }));
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const q = draft.trim() || undefined;
      if (q !== query.q) {
        const next = bookSearch({ ...query, page: 1, q });
        setDraftState((current) => ({
          ...current,
          pendingSearch: next.toString(),
        }));
        setParams(next, { replace: true });
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, query, setParams]);
  return (
    <>
      <p className="eyebrow">THE BOOKSHELF</p>
      <h1>Find a world to get lost in.</h1>
      <p className="intro">
        Classic stories, one manageable chapter at a time.
      </p>
      <div className="filters">
        <label>
          Search title or author
          <Input
            type="search"
            maxLength={200}
            value={draft}
            onChange={(e) =>
              setDraftState((current) => ({
                ...current,
                value: e.target.value,
              }))
            }
          />
        </label>
        <label>
          Genre
          <select
            className="input"
            value={query.genre ?? ''}
            onChange={(e) =>
              update({ genre: e.target.value || undefined, page: 1 })
            }
          >
            <option value="">All genres</option>
            {query.genre &&
              !genres.data?.data.some((g) => g.name === query.genre) && (
                <option>{query.genre}</option>
              )}
            {genres.data?.data.map((g) => (
              <option key={g.name} value={g.name}>
                {g.name} ({g.bookCount})
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="genre-status" role="status">
        {genres.isPending
          ? 'Loading genres\u2026'
          : genres.data?.data.length === 0
            ? 'No genres are available yet.'
            : ''}
      </p>
      {genres.isError && (
        <Failure error={genres.error} retry={() => void genres.refetch()} />
      )}

      <div
        ref={resultsRef}
        tabIndex={-1}
        aria-live="polite"
        aria-labelledby="results-title"
      >
        <h2 id="results-title" className="mt-8">
          Search results
        </h2>
        {books.isPending ? (
          <Skeleton />
        ) : books.isError ? (
          <Failure error={books.error} retry={() => void books.refetch()} />
        ) : (
          <>
            <p className="my-6">
              {books.data.meta.total}{' '}
              {books.data.meta.total === 1 ? 'story' : 'stories'} found
            </p>
            {books.data.data.length ? (
              <div className="book-grid">
                {books.data.data.map((book) => (
                  <BookCard key={book.slug} book={book} />
                ))}
              </div>
            ) : (
              <Empty title="No books on this shelf.">
                <p>Try another search, genre, or page.</p>
                <Button
                  onClick={() => {
                    setDraftState((current) => ({
                      ...current,
                      value: '',
                      pendingSearch: null,
                    }));
                    setParams({});
                  }}
                >
                  Reset filters
                </Button>
              </Empty>
            )}
            <nav aria-label="Book pages" className="chapter-nav">
              <Button
                disabled={query.page <= 1}
                onClick={() => update({ page: query.page - 1 })}
              >
                ← Previous
              </Button>
              <span>
                Page {query.page} of {Math.max(1, books.data.meta.totalPages)}
              </span>
              <Button
                disabled={query.page >= books.data.meta.totalPages}
                onClick={() => update({ page: query.page + 1 })}
              >
                Next →
              </Button>
            </nav>
          </>
        )}
      </div>
    </>
  );
}
