import { paths } from '@/lib/paths';
import { SectionKicker, SectionHeading } from '@/components/SectionHeading';
import { homeButtonClasses } from '@/features/home/components/home-button-styles';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Empty } from '@/components/Empty';
import { Failure } from '@/components/Failure';
import { PixelArt } from '@/components/pixel-art/PixelArt';
import { Skeleton } from '@/components/Skeleton';
import { genreLabel } from '@/lib/labels';
import { booksOptions } from '@/features/books/api';
import { ShelfCover } from './ShelfCover';
import { ShelfScroll } from '@/features/home/components/ShelfScroll';

const shelfCardClasses = [
  'pixel-frame flex-[0_0_220px] min-w-0 flex flex-col bg-paper text-ink no-underline [&_h3]:font-art-pixel [&_h3]:text-ui-sm',
  '[&_h3]:leading-5.75 [&_h3]:font-semibold compact:flex-[0_0_160px] compact:snap-start compact:[&_h3]:text-base',
  'compact:[&_h3]:leading-5 hover:pixel-depth-2 hover:-translate-1 transition-transform duration-step ease-pixel [&_h3]:m-0',
].join(' ');

const bookShelfClasses = [
  'flex overflow-x-auto pt-10 pr-3 pb-6 pl-1 mt-2 [&::-webkit-scrollbar]:h-5 [&::-webkit-scrollbar-button]:hidden',
  '[&::-webkit-scrollbar-track]:bg-paper-sunk [&::-webkit-scrollbar-track]:shadow-track',
  '[&::-webkit-scrollbar-thumb]:bg-leaf [&::-webkit-scrollbar-thumb]:shadow-scroll-thumb',
  '[&::-webkit-scrollbar-thumb:hover]:bg-sun [&::-webkit-scrollbar-thumb:hover]:shadow-scroll-thumb-active',
  '[&::-webkit-scrollbar-thumb:active]:bg-sun [&::-webkit-scrollbar-thumb:active]:shadow-track',
  '[@supports(not_selector(::-webkit-scrollbar))]:[scrollbar-color:var(--leaf)_var(--paper-sunk)] relative compact:snap-x compact:snap-mandatory',
  'compact:scroll-px-6 compact:scroll-py-0 compact:pt-7 compact:pb-5 compact:mt-0 gap-8 [&::-webkit-scrollbar-track]:mx-3 [&::-webkit-scrollbar-track]:my-0',
  'compact:px-6 compact:gap-5',
].join(' ');

export function BooksSection() {
  const books = useQuery(booksOptions({ page: 1, limit: 6 }));
  const bookShelf = books.isPending ? (
    <Skeleton />
  ) : books.isError ? (
    <Failure error={books.error} retry={() => void books.refetch()} />
  ) : !books.data.data.length ? (
    <Empty />
  ) : (
    <ShelfScroll className={bookShelfClasses} label="Kệ sách kinh điển">
      {books.data.data.map((book, index) => (
        <Link
          className={shelfCardClasses}
          to={paths.book(book.slug)}
          key={book.slug}
        >
          <ShelfCover coverUrl={book.coverUrl} index={index} />
          <div className="flex flex-col pt-3.5 pb-4 compact:pt-2.5 compact:pb-3 px-4 gap-1.5 compact:px-3 compact:gap-1">
            <span className="font-art-vi text-ui-sm leading-5 text-ink-muted">
              {genreLabel(book.genre)}
            </span>
            <h3 lang="en">{book.title}</h3>
            <span className="font-art-sans text-caption leading-4.5 text-ink-muted">
              {book.author}
            </span>
          </div>
        </Link>
      ))}
    </ShelfScroll>
  );
  return (
    <section
      id="books"
      className="compact:flex compact:flex-col compact:pt-16 compact:pb-14 max-w-310 pt-26 pb-24 compact:px-0 px-8 mx-auto my-0"
      aria-labelledby="landing-title-3"
    >
      <div className="compact:contents flex items-end flex-wrap gap-6">
        <div className="compact:flex-auto flex-[1_1_480px] compact:px-5 compact:py-0">
          <SectionKicker>WORLD 3 · KỆ SÁCH</SectionKicker>
          <SectionHeading id="landing-title-3">
            Những cuốn kinh điển đang chờ bạn
          </SectionHeading>
          <p className="mt-3 mb-0 max-w-160 text-ink-muted compact:mt-2.5 compact:text-ui-md compact:leading-5.5 mx-0">
            Sách thuộc phạm vi công cộng, được tóm tắt theo chương và viết lại
            cho cả ba trình độ.
          </p>
        </div>
        <div className="compact:order-2 compact:pt-2 compact:pb-0 compact:[&_a]:w-full compact:[&_a]:justify-center pl-7 compact:px-5">
          <Link to={paths.books} className={homeButtonClasses({})}>
            Xem tất cả sách{' '}
            <PixelArt
              name="arrow"
              width="22"
              height="22"
              className="flex-none"
            />
          </Link>
        </div>
      </div>
      {bookShelf}
    </section>
  );
}
