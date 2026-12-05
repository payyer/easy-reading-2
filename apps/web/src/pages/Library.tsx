import { useQuery } from '@tanstack/react-query';
import { useSession } from '../session';
import { bookmarksOptions } from '../user-api';
import { BookCard, Empty, Failure, Skeleton } from '../components';
export default function Library() {
  const user = useSession((s) => s.user)!;
  const books = useQuery(bookmarksOptions(user.id));
  return (
    <section className="section">
      <h1>My library</h1>
      {books.isPending ? (
        <Skeleton />
      ) : books.isError ? (
        <Failure error={books.error} retry={() => void books.refetch()} />
      ) : books.data.data.length ? (
        <div className="book-grid">
          {books.data.data.map((book) => (
            <BookCard key={book.slug} book={book} />
          ))}
        </div>
      ) : (
        <Empty title="Your library is ready.">
          <p>Bookmark a book to keep it here.</p>
        </Empty>
      )}
    </section>
  );
}
