import { Children, useRef, useState, type ReactNode } from 'react';
export function ShelfScroll({
  children,
  className = '',
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = Children.count(children);
  return (
    <div className="">
      <div
        ref={ref}
        className={`compact:[&::-webkit-scrollbar]:h-4 ${className}`}
        aria-label={label}
        tabIndex={0}
        onScroll={(event) => {
          const shelf = event.currentTarget;
          const cards = Array.from(shelf.children);
          let closest = 0;
          let distance = Infinity;
          cards.forEach((card, index) => {
            const delta = Math.abs(
              (card as HTMLElement).offsetLeft -
                shelf.offsetLeft -
                shelf.scrollLeft,
            );
            if (delta < distance) {
              distance = delta;
              closest = index;
            }
          });
          setActive(closest);
        }}
      >
        {children}
      </div>
      <div
        className="hidden compact:flex compact:mx-0 compact:my-3"
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, index) => (
          <i key={index} data-active={index === active || undefined} />
        ))}
      </div>
    </div>
  );
}
