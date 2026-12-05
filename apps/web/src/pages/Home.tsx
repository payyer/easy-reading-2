import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { booksOptions } from '../api';
import { ContinueReading } from '../user-components';
import {
  Badge,
  BookCard,
  Card,
  Empty,
  Failure,
  LevelTag,
  Mascot,
  Skeleton,
  Spark,
} from '../components';
export default function Home() {
  const books = useQuery(booksOptions({ page: 1, limit: 3 }));
  return (
    <>
      <section className="hero">
        <div>
          <Badge>BIG STORIES. SMALL STEPS.</Badge>
          <h1>
            A little reading.
            <br />
            <span className="bg-sun text-ink">A bigger world.</span>
          </h1>
          <p className="intro">
            Meet the classics at your English level. Short chapters, familiar
            words, and a little more confidence with every page.
          </p>
          <Link className="button" to="/books">
            Start reading →
          </Link>
        </div>
        <div className="hero-art">
          <Spark />
          <Mascot />
          <p className="font-extrabold">Your next chapter starts here.</p>
        </div>
      </section>
      <ContinueReading />
      <section aria-labelledby="how-title" className="section">
        <p className="eyebrow">YOUR READING ADVENTURE</p>
        <h2 id="how-title">Small steps. Real stories.</h2>
        <div className="bento">
          {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const).map(
            (level, i) => (
              <Card key={level} className={i === 0 ? 'bg-sun text-ink' : ''}>
                <p className="eyebrow">0{i + 1} / GROW AT YOUR PACE</p>
                <h3 className="my-4">
                  <LevelTag level={level} />
                </h3>
                <p>
                  {
                    [
                      'Simple words. A gentle place to begin.',
                      'Richer language. Room to stretch.',
                      'More detail. A new challenge.',
                    ][i]
                  }
                </p>
              </Card>
            ),
          )}
        </div>
      </section>
      <section className="section" aria-labelledby="featured-title">
        <div className="section-heading">
          <h2 id="featured-title">Meet your next read</h2>
          <Link className="text-link" to="/books">
            All books →
          </Link>
        </div>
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
          <Empty />
        )}
      </section>
    </>
  );
}
