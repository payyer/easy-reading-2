import { useQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom';
import { BookCard } from '@/components/BookCard';
import { Button } from '@/components/Button';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { Skeleton } from '@/components/Skeleton';
import { genreLabel } from '@/lib/labels';
import { booksOptions, genresOptions } from '@/features/books/api';
import { FilterChip } from './partials/FilterChip';
import { bookSearch, parseBookSearch } from '@/features/books/lib/book-search';
import { CatalogHeading } from './partials/CatalogHeading';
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
      <CatalogHeading
        draft={draft}
        onChange={(value) =>
          setDraftState((current) => ({ ...current, value }))
        }
      />

      <div
        className="flex flex-wrap mb-8 gap-3"
        role="group"
        aria-label="Thể loại"
      >
        <FilterChip
          aria-pressed={!query.genre}
          onClick={() => update({ genre: undefined, page: 1 })}
        >
          Tất cả thể loại
        </FilterChip>
        {query.genre &&
          !genres.data?.data.some((g) => g.name === query.genre) && (
            <FilterChip
              aria-pressed={true}
              onClick={() => update({ genre: undefined, page: 1 })}
            >
              {query.genre}
            </FilterChip>
          )}
        {genres.data?.data.map((g) => (
          <FilterChip
            key={g.name}
            aria-pressed={query.genre === g.name}
            onClick={() =>
              update({
                genre: query.genre === g.name ? undefined : g.name,
                page: 1,
              })
            }
          >
            {genreLabel(g.name)} ({g.bookCount})
          </FilterChip>
        ))}
      </div>
      <p className="min-h-6" role="status">
        {genres.isPending
          ? 'Đang tải thể loại…'
          : genres.data?.data.length === 0
            ? 'Chưa có thể loại nào.'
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
        <h2
          id="results-title"
          className="mt-8 font-pixel-vi font-normal tracking-normal text-title leading-8"
        >
          Sách dành cho bạn
        </h2>
        {books.isPending ? (
          <Skeleton />
        ) : books.isError ? (
          <Failure error={books.error} retry={() => void books.refetch()} />
        ) : (
          <>
            <p className="my-6">{books.data.meta.total} cuốn sách</p>
            {books.data.data.length ? (
              <div className="grid grid-cols-2 gap-y-8 gap-x-6 mt-6 wide:grid-cols-4">
                {books.data.data.map((book) => (
                  <BookCard key={book.slug} book={book} />
                ))}
              </div>
            ) : (
              <Empty title="Kệ này chưa có sách.">
                <p>Bạn thử từ khóa hoặc thể loại khác nhé.</p>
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
                  Xóa bộ lọc
                </Button>
              </Empty>
            )}
            <nav
              aria-label="Các trang sách"
              className="flex items-center justify-between flex-wrap mt-10 mb-4 font-pixel-vi font-normal tracking-normal text-ui leading-6 gap-5"
            >
              <Button
                disabled={query.page <= 1}
                onClick={() => update({ page: query.page - 1 })}
              >
                ← Trang trước
              </Button>
              <span>
                Trang {query.page} / {Math.max(1, books.data.meta.totalPages)}
              </span>
              <Button
                disabled={query.page >= books.data.meta.totalPages}
                onClick={() => update({ page: query.page + 1 })}
              >
                Trang sau →
              </Button>
            </nav>
          </>
        )}
      </div>
    </>
  );
}
