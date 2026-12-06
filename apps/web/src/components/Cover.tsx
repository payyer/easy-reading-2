import type { Book, Level } from '@easyreading/shared';
import { LevelBadge } from './LevelBadge';
const spineColors = {
  BEGINNER: 'bg-level-1',
  INTERMEDIATE: 'bg-level-2',
  ADVANCED: 'bg-level-3',
} as const;
export function Cover({
  book,
  level,
  className = '',
}: {
  book: Book;
  level?: Level;
  className?: string;
}) {
  const motif =
    [...book.slug].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 0) %
    3;
  return (
    <div
      className={`relative h-33 overflow-hidden bg-paper-sunk flex items-end shadow-cover-edge p-3 ${className}`}
      data-slot="book-cover"
    >
      <span
        className={`absolute inset-y-0 left-0 w-4 shadow-spine ${level ? spineColors[level] : ''}`}
        data-slot="cover-spine"
        aria-hidden="true"
      />
      <svg
        className="absolute right-3 top-3 w-16 h-16"
        viewBox="0 0 6 6"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {motif === 0 ? (
          <>
            <rect x="2" y="1" width="2" height="2" fill="var(--berry)" />
            <rect x="1" y="2" width="4" height="1" fill="var(--berry)" />
            <rect x="3" y="3" width="1" height="3" fill="var(--leaf)" />
            <rect x="2" y="4" width="1" height="1" fill="var(--leaf)" />
          </>
        ) : motif === 1 ? (
          <>
            <rect x="1" y="1" width="4" height="4" fill="var(--leaf)" />
            <rect x="2" y="2" width="1" height="3" fill="var(--leaf-shade)" />
            <rect x="0" y="2" width="1" height="2" fill="var(--leaf)" />
          </>
        ) : (
          <>
            <rect x="2" y="0" width="2" height="6" fill="var(--sun)" />
            <rect x="0" y="2" width="6" height="2" fill="var(--sun)" />
            <rect x="1" y="1" width="4" height="4" fill="var(--sun)" />
          </>
        )}
      </svg>
      {book.coverUrl && (
        <img
          className="absolute top-0 right-0 bottom-0.75 left-4 w-[calc(100%_-_16px)] h-[calc(100%_-_3px)] object-contain bg-paper-sunk"
          key={book.coverUrl}
          src={book.coverUrl}
          alt={`Bìa sách ${book.title}`}
          width="240"
          height="320"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      {level && <LevelBadge level={level} className="z-1" />}
    </div>
  );
}
