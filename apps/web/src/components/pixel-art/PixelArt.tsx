import type { SVGProps } from 'react';
// Original pixel geometry from Main.dc.html, shared across the landing scenery.
const artwork = {
  menu: {
    viewBox: '0 0 10 10',
    shape: (
      <>
        <path fill="currentColor" d="M0 0h10v2H0zm0 4h10v2H0zm0 4h10v2H0z" />
      </>
    ),
  },
  cloud: {
    viewBox: '0 0 16 5',
    shape: (
      <>
        <rect x="4" y="0" width="4" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="2" y="1" width="8" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="12" y="1" width="2" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="1" y="2" width="14" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="0" y="3" width="16" height="1" fill="var(--cloud)"></rect>{' '}
        <rect
          x="1"
          y="4"
          width="14"
          height="1"
          fill="var(--cloud-shade)"
        ></rect>
      </>
    ),
  },
  cloudWide: {
    viewBox: '0 0 16 5',
    shape: (
      <>
        <rect x="4" y="0" width="4" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="2" y="1" width="8" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="12" y="1" width="2" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="1" y="2" width="14" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="0" y="3" width="16" height="1" fill="var(--cloud)"></rect>{' '}
        <rect
          x="1"
          y="4"
          width="14"
          height="1"
          fill="var(--cloud-shade)"
        ></rect>
      </>
    ),
  },
  sun: {
    viewBox: '0 0 12 12',
    shape: (
      <>
        <rect x="3" y="0" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="8" y="0" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="4" y="1" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="7" y="1" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="0" y="2" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="3" y="2" width="6" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="11" y="2" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="2" y="3" width="8" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="1" y="4" width="10" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="1" y="5" width="10" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="1" y="6" width="10" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="1" y="7" width="10" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="2" y="8" width="8" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="0" y="9" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="3" y="9" width="6" height="1" fill="var(--sun)"></rect>{' '}
        <rect x="11" y="9" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="4" y="10" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="7" y="10" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="3" y="11" width="1" height="1" fill="var(--spark)"></rect>{' '}
        <rect x="8" y="11" width="1" height="1" fill="var(--spark)"></rect>
      </>
    ),
  },
  star: {
    viewBox: '0 0 5 5',
    shape: (
      <>
        <rect x="2" y="0" width="1" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="1" y="1" width="3" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="0" y="2" width="5" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="1" y="3" width="3" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="2" y="4" width="1" height="1" fill="var(--cloud)"></rect>
      </>
    ),
  },
  arrow: {
    viewBox: '0 0 10 7',
    shape: (
      <>
        <rect x="5" y="0" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="1" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="2" width="9" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="3" width="10" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="4" width="9" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="5" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="6" width="1" height="1" fill="var(--ink)"></rect>
      </>
    ),
  },
  tree: {
    viewBox: '0 0 7 8',
    shape: (
      <>
        <rect x="3" y="0" width="1" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="2" y="1" width="3" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="1" y="2" width="5" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="2" y="3" width="3" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="1" y="4" width="5" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="0" y="5" width="7" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="3" y="6" width="1" height="1" fill="var(--soil)"></rect>{' '}
        <rect x="3" y="7" width="1" height="1" fill="var(--soil)"></rect>
      </>
    ),
  },
  treeWide: {
    viewBox: '0 0 7 8',
    shape: (
      <>
        <rect x="3" y="0" width="1" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="2" y="1" width="3" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="1" y="2" width="5" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="2" y="3" width="3" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="1" y="4" width="5" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="0" y="5" width="7" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="3" y="6" width="1" height="1" fill="var(--soil)"></rect>{' '}
        <rect x="3" y="7" width="1" height="1" fill="var(--soil)"></rect>
      </>
    ),
  },
  bush: {
    viewBox: '0 0 6 3',
    shape: (
      <>
        <rect x="1" y="0" width="4" height="1" fill="var(--leaf)"></rect>{' '}
        <rect x="0" y="1" width="6" height="1" fill="var(--leaf)"></rect>{' '}
        <rect x="0" y="2" width="2" height="1" fill="var(--leaf)"></rect>{' '}
        <rect x="2" y="2" width="1" height="1" fill="var(--cloud)"></rect>{' '}
        <rect x="3" y="2" width="3" height="1" fill="var(--leaf)"></rect>
      </>
    ),
  },
  flowerBush: {
    viewBox: '0 0 6 3',
    shape: (
      <>
        <rect x="1" y="0" width="4" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="0" y="1" width="6" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="0" y="2" width="2" height="1" fill="var(--leaf-shade)"></rect>{' '}
        <rect x="2" y="2" width="1" height="1" fill="var(--berry)"></rect>{' '}
        <rect x="3" y="2" width="3" height="1" fill="var(--leaf-shade)"></rect>
      </>
    ),
  },
  plus: {
    viewBox: '0 0 10 8',
    shape: (
      <>
        <rect x="4" y="0" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="4" y="1" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="4" y="2" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="3" width="10" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="4" width="10" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="4" y="5" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="4" y="6" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="4" y="7" width="2" height="1" fill="var(--ink)"></rect>
      </>
    ),
  },
  book: {
    viewBox: '0 0 12 8',
    shape: (
      <>
        <rect x="1" y="0" width="4" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="7" y="0" width="4" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="1" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="1" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="10" y="1" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="2" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="3" y="2" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="2" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="8" y="2" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="10" y="2" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="3" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="3" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="10" y="3" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="4" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="3" y="4" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="4" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="8" y="4" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="10" y="4" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="5" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="5" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="10" y="5" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="1" y="6" width="4" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="7" y="6" width="4" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="7" width="2" height="1" fill="var(--ink)"></rect>
      </>
    ),
  },
  plusGreen: {
    viewBox: '0 0 10 8',
    shape: (
      <>
        <rect x="4" y="0" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="1" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="2" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="3" width="10" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="4" width="10" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="5" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="6" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="7" width="2" height="1" fill="var(--leaf-ink)"></rect>
      </>
    ),
  },
  speakerGreen: {
    viewBox: '0 0 10 8',
    shape: (
      <>
        <rect x="4" y="0" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="3" y="1" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="8" y="1" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="2" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="6" y="2" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="9" y="2" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="3" width="5" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="7" y="3" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="9" y="3" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="4" width="5" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="7" y="4" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="9" y="4" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="5" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="6" y="5" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="9" y="5" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="3" y="6" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="8" y="6" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="7" width="1" height="1" fill="var(--leaf-ink)"></rect>
      </>
    ),
  },
  flameGreen: {
    viewBox: '0 0 10 10',
    shape: (
      <>
        <rect x="4" y="0" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="3" y="1" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="3" y="2" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="2" y="3" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="7" y="3" width="1" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="4" width="7" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="5" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="5" y="5" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="6" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="6" y="6" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="7" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="7" y="7" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="0" y="8" width="4" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="6" y="8" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="9" width="7" height="1" fill="var(--leaf-ink)"></rect>
      </>
    ),
  },
  checkGreen: {
    viewBox: '0 0 10 6',
    shape: (
      <>
        <rect x="8" y="0" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="7" y="1" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="1" y="2" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="6" y="2" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="2" y="3" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="5" y="3" width="2" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="3" y="4" width="3" height="1" fill="var(--leaf-ink)"></rect>{' '}
        <rect x="4" y="5" width="1" height="1" fill="var(--leaf-ink)"></rect>
      </>
    ),
  },
  arrowWide: {
    viewBox: '0 0 10 7',
    shape: (
      <>
        <rect x="5" y="0" width="1" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="1" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="2" width="9" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="3" width="10" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="0" y="4" width="9" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="5" width="2" height="1" fill="var(--ink)"></rect>{' '}
        <rect x="5" y="6" width="1" height="1" fill="var(--ink)"></rect>
      </>
    ),
  },
} as const;
export function PixelArt({
  name,
  ...props
}: SVGProps<SVGSVGElement> & { name: keyof typeof artwork }) {
  const art = artwork[name];
  return (
    <svg
      viewBox={art.viewBox}
      shapeRendering="crispEdges"
      aria-hidden="true"
      {...props}
    >
      {art.shape}
    </svg>
  );
}
