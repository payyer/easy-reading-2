import { paths } from '@/lib/paths';
import { TextLink, ExternalTextLink } from '@/components/TextLink';
import { bookParamsSchema, levelSchema } from '@easyreading/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/Badge';
import { Cover } from '@/components/Cover';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { Skeleton } from '@/components/Skeleton';
import { genreLabel } from '@/lib/labels';
import { useSession } from '@/lib/session';
import { BookmarkToggle } from './partials/BookmarkToggle';
import NotFound from '@/features/not-found/pages/NotFound/NotFound';
import { bookOptions } from '@/features/books/api';
import { Tabs } from './partials/Tabs';
import { Chapters } from './partials/Chapters';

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
      <TextLink to={paths.books}>← Về kệ sách</TextLink>
      <section className="grid sm:grid-cols-[240px_minmax(0,_1fr)] my-12 gap-8">
        <Cover book={data} level={level} className="sm:h-80" />
        <div>
          <Badge>{genreLabel(data.genre)}</Badge>
          <h1 className="font-pixel" lang="en">
            {data.title}
          </h1>
          <p className="font-bold" lang="en">
            {data.author}
            {data.publishedYear !== null ? ` · ${data.publishedYear}` : ''}
          </p>
          <p className="my-6 leading-relaxed" lang="en">
            {data.description}
          </p>
          <div className="flex flex-wrap items-start gap-y-5 gap-x-6 mt-6">
            <BookmarkToggle slug={slug} />
            <ExternalTextLink
              className="inline-flex items-center min-h-13 max-w-full leading-copy"
              href={`https://www.gutenberg.org/ebooks/${data.gutenbergId}`}
            >
              Xem bản gốc trên Project Gutenberg ↗
            </ExternalTextLink>
          </div>
        </div>
      </section>
      <section aria-labelledby="level-title">
        <h2
          className="font-pixel-vi font-normal tracking-normal text-title leading-8"
          id="level-title"
        >
          Chọn trình độ của bạn
        </h2>
        {params.has('level') &&
          (!parsed.success || !data.levels.includes(parsed.data)) && (
            <p role="status">
              Chưa có trình độ này. Mọt đã chọn trình độ đầu tiên cho bạn.
            </p>
          )}
        <div className="border-b-3 border-b-outline pt-1 my-6">
          <Tabs
            levels={data.levels}
            value={level}
            onChange={(l) => setParams({ level: l.toLowerCase() })}
          />
        </div>
        {level ? (
          <Chapters key={level} slug={slug} level={level} />
        ) : (
          <Empty title="Sách đang được chuẩn bị.">
            <p>Chưa có bản đọc ở trình độ nào.</p>
          </Empty>
        )}
      </section>
    </>
  );
}
