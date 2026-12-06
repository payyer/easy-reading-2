import { paths } from '@/lib/paths';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { PixelProgress } from '@/components/PixelProgress';
import { Skeleton } from '@/components/Skeleton';
import { useSession } from '@/lib/session';
import { continueOptions } from '@/features/library/api';
export function ContinueReading() {
  const user = useSession((s) => s.user);
  const query = useQuery({
    ...continueOptions(user?.id ?? ''),
    enabled: !!user,
  });
  if (!user) return null;
  return (
    <section className="my-12">
      <h2>Đọc tiếp</h2>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : query.data.data.length ? (
        <ul className="border-t-3 border-t-ink [&_a]:flex [&_a]:flex-wrap [&_a]:justify-between [&_a]:border-b-2 [&_a]:border-b-ink [&_a:hover]:bg-paper-sunk [&_a]:px-2 [&_a]:py-5 [&_a]:gap-3">
          {query.data.data.map((item) => (
            <li key={item.book.slug}>
              <Link to={paths.read(item.chapterId)}>
                {item.book.title} · {item.title} ·{' '}
                <PixelProgress
                  value={item.progressPercent}
                  label="Tiến độ đọc"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Chương mới đang chờ bạn.">
          <p>Mở một chương, Mọt sẽ giữ trang giúp bạn.</p>
        </Empty>
      )}
    </section>
  );
}
