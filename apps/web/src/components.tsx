import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import type { Book, Level } from '@easyreading/shared';
import { ApiError } from './api';

export function Button({
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`button ${className}`} {...props} />;
}
export function Card({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...props} />;
}
export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}
export function LevelTag({ level }: { level: Level }) {
  const trees = level === 'ADVANCED' ? [3, 12, 21] : [12];
  return (
    <span className="inline-flex items-center gap-2 font-bold">
      <svg
        aria-hidden="true"
        width="32"
        height="32"
        viewBox="0 0 36 32"
        shapeRendering="crispEdges"
      >
        {level === 'BEGINNER' ? (
          <>
            <path fill="var(--color-wood)" d="M16 14h4v16h-4z" />
            <path
              fill="var(--color-grass)"
              d="M4 6h8v4h8v8h-8v-4H4zm16 4h4V6h8v8h-8v4h-4z"
            />
          </>
        ) : (
          trees.map((x) => (
            <g key={x}>
              <path fill="var(--color-wood)" d={`M${x + 3} 19h4v11h-4z`} />
              <path
                fill="var(--color-grass)"
                d={`M${x + 3} 2h4v4h4v5h3v10H${x - 3}V11h3V6h3z`}
              />
            </g>
          ))
        )}
      </svg>
      {level[0] + level.slice(1).toLowerCase()}
    </span>
  );
}
export function Mascot({
  mood = 'happy',
}: {
  mood?: 'happy' | 'confused' | 'surprised';
}) {
  return (
    <svg
      className="mascot"
      role="img"
      aria-label={`Pip the bookworm, ${mood}`}
      width="144"
      height="120"
      viewBox="0 0 48 40"
      shapeRendering="crispEdges"
    >
      <path
        fill="var(--color-ink)"
        d="M16 2h16v3h5v5h3v14h-3v6h-5v4H12v-4H7v-6H4V14h4v8h5V10h3z"
      />
      <path
        fill="var(--color-grass-light)"
        d="M19 5h10v3h5v5h3v10h-3v5h-5v3H14v-4h-4v-5h6V11h3z"
      />
      <path fill="var(--color-cream)" d="M19 11h6v7h-6zm10 0h6v7h-6z" />
      <path
        fill="var(--color-ink)"
        d={
          mood === 'confused'
            ? 'M22 11h3v3h-3zm7 4h3v3h-3zM23 23h9v2h-9z'
            : 'M22 14h3v4h-3zm7 0h3v4h-3z'
        }
      />
      <path
        fill="var(--color-wood-dark)"
        d={
          mood === 'surprised'
            ? 'M25 21h5v6h-5z'
            : mood === 'happy'
              ? 'M23 21h3v3h4v-3h3v6H23z'
              : 'M24 22h7v3h-7z'
        }
      />
      <path fill="var(--color-ink)" d="M3 29h17l4 3 4-3h17v9H28l-4 2-4-2H3z" />
      <path
        fill="var(--color-sun)"
        d="M6 32h13l3 2v3l-3-2H6zm22 0h14v3H29l-3 2v-3z"
      />
    </svg>
  );
}
export function Spark() {
  return (
    <svg
      aria-hidden="true"
      width="36"
      height="36"
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
    >
      <path
        fill="var(--color-orange)"
        d="M5 0h2v4h1v1h4v2H8v1H7v4H5V8H4V7H0V5h4V4h1z"
      />
    </svg>
  );
}
export function Modal({
  title,
  onClose,
  children,
  closeLabel = 'Got it',
}: {
  title: string;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal card"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <div className="my-5">{children}</div>
      <Button autoFocus onClick={onClose}>
        {closeLabel}
      </Button>
    </dialog>
  );
}
export function Skeleton({ page = false }: { page?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`space-y-5 py-8 ${page ? 'route-skeleton' : ''}`}
    >
      <span className="sr-only">Loading the library…</span>
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="h-16 animate-pulse bg-cream-dark motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}
export function Empty({
  title = 'No stories here yet.',
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="state">
      <Mascot mood="confused" />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Failure({
  error,
  retry,
}: {
  error: Error;
  retry?: () => void;
}) {
  const status = error instanceof ApiError ? error.status : 0;
  return (
    <div className="state" role="alert">
      <Mascot mood="surprised" />
      <h2>
        {status === 404
          ? 'That story could not be found.'
          : status === 429
            ? 'A little reading break.'
            : 'The library hit a snag.'}
      </h2>
      <p>
        {status === 429
          ? 'Too many requests. Please wait a minute before trying again.'
          : error.message}
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        {retry && <Button onClick={retry}>Try again</Button>}
        <Link className="text-link" to="/books">
          Browse books
        </Link>
      </div>
    </div>
  );
}
export function Cover({ book }: { book: Book }) {
  // A keyed image remounts when its source changes; failure never loops.
  return (
    <div className="cover">
      <div className="cover-fallback" aria-hidden="true">
        <span className="text-4xl">ER /</span>
        <strong>{book.title}</strong>
        <span>{book.author}</span>
      </div>
      {book.coverUrl && (
        <img
          key={book.coverUrl}
          src={book.coverUrl}
          alt={`Cover of ${book.title}`}
          width="240"
          height="320"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </div>
  );
}
export function BookCard({ book }: { book: Book }) {
  return (
    <Card className="flex flex-col gap-4">
      <Link to={`/books/${book.slug}`} className="block">
        <Cover book={book} />
        <h3 className="mt-5 text-xl font-extrabold">{book.title}</h3>
      </Link>
      <p>{book.author}</p>
      <div>
        <Badge>{book.genre}</Badge>
      </div>
      <Link className="text-link mt-auto" to={`/books/${book.slug}`}>
        Choose your level →
      </Link>
    </Card>
  );
}
