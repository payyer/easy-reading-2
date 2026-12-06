import { paths } from '@/lib/paths';
import type { Book, Level } from '@easyreading/shared';
import { Link } from 'react-router-dom';
import { genreLabel } from '@/lib/labels';
import { Cover } from './Cover';
import { Icon } from './icons/Icon';
import { PixelProgress } from './PixelProgress';

const bookCardClasses = [
  'pixel-frame motion-reduce:transition-none flex flex-col bg-paper text-ink cursor-pointer text-left transition-transform',
  'duration-step ease-pixel hover:pixel-depth-2 hover:-translate-1 focus-visible:outline-3 focus-visible:outline-dashed',
  'focus-visible:outline-ink focus-visible:outline-offset-10 min-w-0 no-underline motion-reduce:hover:translate-none',
].join(' ');

export function BookCard({
  book,
  level,
  progress,
}: {
  book: Book;
  level?: Level;
  progress?: { value: number; max: number };
}) {
  return (
    <Link to={paths.book(book.slug)} className={bookCardClasses}>
      <Cover book={book} level={level} />
      <div className="flex flex-col pt-3 pb-4 px-4 gap-2">
        <h3
          className="font-pixel text-xl leading-6 font-semibold m-0"
          lang="en"
        >
          {book.title}
        </h3>
        {book.description && (
          <p
            className="font-sans text-body-sm leading-5.5 text-ink-muted line-clamp-2 m-0"
            lang="en"
          >
            {book.description}
          </p>
        )}
        <div className="flex items-center flex-wrap gap-3 font-pixel-vi text-ui-sm leading-5 text-ink-muted">
          {book.author && (
            <span
              className="inline-flex items-center gap-1 font-sans text-body-sm leading-5.5"
              lang="en"
            >
              {book.author}
            </span>
          )}
          {book.genre && (
            <span className="inline-flex items-center gap-1">
              <Icon name="book" size="sm" />
              {genreLabel(book.genre)}
            </span>
          )}
        </div>
        {progress && <PixelProgress {...progress} />}
      </div>
    </Link>
  );
}
