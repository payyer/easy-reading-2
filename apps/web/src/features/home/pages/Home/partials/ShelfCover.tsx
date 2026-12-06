const coverClasses = [
  'relative flex-none h-44 flex items-center justify-center compact:h-32',
  "after:content-[''] after:absolute after:inset-0 after:pointer-events-none after:shadow-section-bottom",
].join(' ');
// Exact shelf icon geometry from Main.dc.html: clock, magnifier, star, diamond, leaf, chest.
const covers = [
  {
    background: 'bg-sky',
    viewBox: '0 0 10 8',
    art: (
      <>
        <rect x="3" y="0" width="4" height="1" fill="var(--ink)" />
        <rect x="2" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="1" width="4" height="1" fill="var(--sun)" />
        <rect x="7" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="2" width="2" height="1" fill="var(--sun)" />
        <rect x="4" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="5" y="2" width="3" height="1" fill="var(--sun)" />
        <rect x="8" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="3" width="2" height="1" fill="var(--sun)" />
        <rect x="4" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="5" y="3" width="3" height="1" fill="var(--sun)" />
        <rect x="8" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="4" width="2" height="1" fill="var(--sun)" />
        <rect x="4" y="4" width="3" height="1" fill="var(--ink)" />
        <rect x="7" y="4" width="1" height="1" fill="var(--sun)" />
        <rect x="8" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="5" width="6" height="1" fill="var(--sun)" />
        <rect x="8" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="6" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="6" width="4" height="1" fill="var(--sun)" />
        <rect x="7" y="6" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="7" width="4" height="1" fill="var(--ink)" />
      </>
    ),
  },
  {
    background: 'bg-sun',
    viewBox: '0 0 10 9',
    art: (
      <>
        <rect x="1" y="0" width="4" height="1" fill="var(--ink)" />
        <rect x="0" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="5" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="2" width="2" height="1" fill="var(--cloud)" />
        <rect x="5" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="3" width="1" height="1" fill="var(--cloud)" />
        <rect x="5" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="5" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="5" width="4" height="1" fill="var(--ink)" />
        <rect x="5" y="6" width="2" height="1" fill="var(--ink)" />
        <rect x="6" y="7" width="2" height="1" fill="var(--ink)" />
        <rect x="7" y="8" width="2" height="1" fill="var(--ink)" />
      </>
    ),
  },
  {
    background: 'bg-leaf',
    viewBox: '0 0 10 8',
    art: (
      <>
        <rect x="4" y="0" width="2" height="1" fill="var(--sun)" />
        <rect x="4" y="1" width="2" height="1" fill="var(--sun)" />
        <rect x="3" y="2" width="4" height="1" fill="var(--sun)" />
        <rect x="0" y="3" width="10" height="1" fill="var(--sun)" />
        <rect x="1" y="4" width="8" height="1" fill="var(--sun)" />
        <rect x="2" y="5" width="6" height="1" fill="var(--sun)" />
        <rect x="2" y="6" width="2" height="1" fill="var(--sun)" />
        <rect x="6" y="6" width="2" height="1" fill="var(--sun)" />
        <rect x="1" y="7" width="2" height="1" fill="var(--sun)" />
        <rect x="7" y="7" width="2" height="1" fill="var(--sun)" />
      </>
    ),
  },
  {
    background: 'bg-berry',
    viewBox: '0 0 10 7',
    art: (
      <>
        <rect x="4" y="0" width="2" height="1" fill="var(--ink)" />
        <rect x="3" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="4" y="1" width="2" height="1" fill="var(--leaf)" />
        <rect x="6" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="2" width="4" height="1" fill="var(--leaf)" />
        <rect x="7" y="2" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="3" width="6" height="1" fill="var(--leaf)" />
        <rect x="8" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="4" width="4" height="1" fill="var(--leaf)" />
        <rect x="7" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="3" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="4" y="5" width="2" height="1" fill="var(--leaf)" />
        <rect x="6" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="4" y="6" width="2" height="1" fill="var(--ink)" />
      </>
    ),
  },
  {
    background: 'bg-spark',
    viewBox: '0 0 10 8',
    art: (
      <>
        <rect x="6" y="0" width="4" height="1" fill="var(--leaf-ink)" />
        <rect x="4" y="1" width="6" height="1" fill="var(--leaf-ink)" />
        <rect x="3" y="2" width="4" height="1" fill="var(--leaf-ink)" />
        <rect x="8" y="2" width="2" height="1" fill="var(--leaf-ink)" />
        <rect x="2" y="3" width="4" height="1" fill="var(--leaf-ink)" />
        <rect x="7" y="3" width="3" height="1" fill="var(--leaf-ink)" />
        <rect x="2" y="4" width="3" height="1" fill="var(--leaf-ink)" />
        <rect x="6" y="4" width="4" height="1" fill="var(--leaf-ink)" />
        <rect x="1" y="5" width="2" height="1" fill="var(--leaf-ink)" />
        <rect x="4" y="5" width="6" height="1" fill="var(--leaf-ink)" />
        <rect x="1" y="6" width="1" height="1" fill="var(--leaf-ink)" />
        <rect x="3" y="6" width="5" height="1" fill="var(--leaf-ink)" />
        <rect x="0" y="7" width="1" height="1" fill="var(--leaf-ink)" />
      </>
    ),
  },
  {
    background: 'bg-sky',
    viewBox: '0 0 10 7',
    art: (
      <>
        <rect x="2" y="0" width="6" height="1" fill="var(--ink)" />
        <rect x="1" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="2" y="1" width="6" height="1" fill="var(--sun)" />
        <rect x="8" y="1" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="2" width="10" height="1" fill="var(--ink)" />
        <rect x="0" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="3" width="3" height="1" fill="var(--sun)" />
        <rect x="4" y="3" width="2" height="1" fill="var(--ink)" />
        <rect x="6" y="3" width="3" height="1" fill="var(--sun)" />
        <rect x="9" y="3" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="4" width="3" height="1" fill="var(--sun)" />
        <rect x="4" y="4" width="2" height="1" fill="var(--ink)" />
        <rect x="6" y="4" width="3" height="1" fill="var(--sun)" />
        <rect x="9" y="4" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="1" y="5" width="8" height="1" fill="var(--sun)" />
        <rect x="9" y="5" width="1" height="1" fill="var(--ink)" />
        <rect x="0" y="6" width="10" height="1" fill="var(--ink)" />
      </>
    ),
  },
] as const;
export function ShelfCover({
  coverUrl,
  index,
}: {
  coverUrl: string | null;
  index: number;
}) {
  const cover = covers[index % covers.length] ?? covers[0];
  return (
    <div className={`${coverClasses} ${cover.background}`} aria-hidden="true">
      {coverUrl ? (
        <img
          className="w-full h-full object-cover render-pixelated"
          src={coverUrl}
          alt=""
        />
      ) : (
        <svg
          className="w-20 h-16 compact:w-15 compact:h-12"
          viewBox={cover.viewBox}
          width="80"
          height="64"
          shapeRendering="crispEdges"
        >
          {cover.art}
        </svg>
      )}
      <i className="absolute left-0 top-0 bottom-0 w-3.5 bg-ink opacity-18 compact:w-2.5" />
    </div>
  );
}
