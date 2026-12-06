import { useQuery } from '@tanstack/react-query';
import { BookCard } from '@/components/BookCard';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { Mascot } from '@/components/Mascot';
import { Skeleton } from '@/components/Skeleton';
import { useSession } from '@/lib/session';
import { bookmarksOptions } from '@/features/library/api';
export default function Library() {
  const user = useSession((s) => s.user)!;
  const books = useQuery(bookmarksOptions(user.id));
  return (
    <section className="my-12">
      <header
        className="flex items-center mb-8 flex-wrap gap-4"
        role="group"
        aria-label="Kệ sách"
      >
        <Mascot className="w-22 h-15 flex-none" />
        <h1 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
          Tủ sách của bạn
        </h1>
      </header>
      {books.isPending ? (
        <Skeleton />
      ) : books.isError ? (
        <Failure error={books.error} retry={() => void books.refetch()} />
      ) : books.data.data.length ? (
        <div className="grid grid-cols-2 gap-y-8 gap-x-6 mt-6 wide:grid-cols-4">
          {books.data.data.map((book) => (
            <BookCard key={book.slug} book={book} />
          ))}
        </div>
      ) : (
        <Empty title="Tủ sách đang chờ bạn.">
          <p>Lưu một cuốn sách để giữ ở đây nhé.</p>
        </Empty>
      )}
    </section>
  );
}
