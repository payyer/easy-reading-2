import { paths } from '@/lib/paths';
import { type Level } from '@easyreading/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { Skeleton } from '@/components/Skeleton';
import { summaryOptions } from '@/features/books/api';

export function Chapters({ slug, level }: { slug: string; level: Level }) {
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
        <ol className="border-t-3 border-t-ink [&_a]:flex [&_a]:flex-wrap [&_a]:justify-between [&_a]:border-b-2 [&_a]:border-b-ink [&_a:hover]:bg-paper-sunk [&_a]:px-2 [&_a]:py-5 [&_a]:gap-3">
          {summary.data.data.chapters.map((ch) => (
            <li key={ch.id}>
              <Link to={paths.read(ch.id)}>
                <span className="font-bold font-pixel" lang="en">
                  {String(ch.order).padStart(2, '0')} / {ch.title}
                </span>
                <span>
                  {ch.estimatedMinutes}
                  phút →
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <Empty title="Chương mới đang được viết.">
          <p>Trình độ này chưa có chương. Bạn chọn trình độ khác nhé.</p>
        </Empty>
      )}
    </>
  );
}
