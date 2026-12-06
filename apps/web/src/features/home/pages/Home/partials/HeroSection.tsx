import type { ComponentProps } from 'react';
import { homeButtonClasses } from '@/features/home/components/home-button-styles';
import { PixelArt } from '@/components/pixel-art/PixelArt';

const readyBadgeClasses = [
  'pixel-frame inline-block bg-sun font-art-pixel text-body-sm leading-5 font-bold tracking-pixel compact:text-caption',
  'compact:leading-4.5 px-3 py-1 compact:px-2.5 compact:py-0.75 compact:row-1 compact:mt-11 compact:mb-0 compact:mx-5',
  'compact:justify-self-start',
].join(' ');

const heroHeadingClasses = [
  'mt-6 mb-0 font-art-pixel text-hero leading-19 font-bold text-ink text-shadow-title compact:mt-5 compact:text-hero-sm',
  'compact:leading-12.5 compact:text-shadow-title-sm mx-0 compact:row-2 compact:mx-5',
].join(' ');

const startPromptClasses = [
  'animate-blink col-1 row-3 pb-24 compact:row-7 compact:mt-0 compact:pt-5.5 compact:pb-6 compact:bg-soil compact:text-bg',
  'compact:text-center compact:text-caption compact:leading-4.5 mt-7 mb-0 font-art-pixel text-body-sm leading-5 font-bold',
  'tracking-kicker mx-0 compact:px-5',
].join(' ');

const wordClasses = [
  'pixel-frame absolute bg-paper font-art-pixel text-base font-semibold leading-5.5 px-2.5 py-0.5',
  'opacity-0 animate-rise motion-reduce:opacity-100 group-data-[motion=off]/motion:opacity-100',
  'compact:text-note compact:leading-5 compact:px-2',
].join(' ');
const heroWords = [
  {
    word: 'curious',
    className:
      'left-[8%] top-[62%] animate-delay-0 compact:left-0 compact:top-10',
  },
  {
    word: 'wonder',
    className:
      'left-[78%] top-[30%] animate-delay-1.5 compact:left-62.5 compact:top-2.5',
  },
  {
    word: 'rabbit',
    className:
      'left-[2%] top-[30%] animate-delay-3 compact:left-2 compact:top-42.5',
  },
  {
    word: 'journey',
    className: 'left-[70%] top-[70%] animate-delay-4.5 compact:hidden',
  },
  {
    word: 'brave',
    className:
      'left-[40%] top-[8%] animate-delay-2.2 compact:left-65.5 compact:top-37.5 compact:animate-delay-4.5',
  },
] as const;
type Decoration = ComponentProps<typeof PixelArt> & {
  wrapperClassName?: string;
};
function HeroDecoration({ wrapperClassName, ...art }: Decoration) {
  return wrapperClassName ? (
    <div className={wrapperClassName}>
      <PixelArt {...art} />
    </div>
  ) : (
    <PixelArt {...art} />
  );
}
const sceneDecorations: readonly Decoration[] = [
  {
    name: 'cloud',
    width: '128',
    height: '40',
    className: [
      'absolute animate-drift top-10 animate-duration-46 -animate-delay-8',
      'compact:top-6 compact:animate-duration-30 compact:-animate-delay-6 compact:w-20 compact:h-6.25',
    ].join(' '),
  },
  {
    name: 'cloud',
    width: '128',
    height: '40',
    className: [
      'absolute animate-drift top-37.5 animate-duration-62 -animate-delay-30 opacity-90',
      'compact:top-30 compact:animate-duration-42 compact:-animate-delay-24 compact:w-20 compact:h-6.25',
    ].join(' '),
  },
  {
    name: 'cloudWide',
    width: '128',
    height: '40',
    className:
      'absolute animate-drift top-22.5 animate-duration-54 -animate-delay-44 compact:hidden',
  },
  {
    name: 'sun',
    width: '120',
    height: '120',
    className: 'compact:size-15',
    wrapperClassName:
      'animate-tw absolute right-[8%] top-9 compact:left-auto compact:right-4.5 compact:top-5 compact:animate-delay-0.6',
  },
  {
    name: 'star',
    width: '30',
    height: '30',
    className: 'compact:size-5',
    wrapperClassName:
      'animate-tw absolute left-[46%] top-15 animate-delay-0.4 compact:left-[52%] compact:top-13 compact:animate-delay-0.6',
  },
  {
    name: 'star',
    width: '25',
    height: '25',
    wrapperClassName:
      'animate-tw absolute left-[30%] top-50 animate-delay-0.9 compact:hidden',
  },
];
const terrainDecorations: readonly Decoration[] = [
  {
    name: 'tree',
    width: '70',
    height: '80',
    className:
      'absolute left-[4%] bottom-7 compact:left-2.5 compact:w-10.5 compact:h-12',
  },
  {
    name: 'treeWide',
    width: '70',
    height: '80',
    className:
      'compact:hidden absolute left-[12%] bottom-7 scale-70 origin-bottom',
  },
  {
    name: 'bush',
    width: '60',
    height: '30',
    className: 'compact:hidden absolute left-[38%] bottom-7',
  },
  {
    name: 'treeWide',
    width: '70',
    height: '80',
    className: 'compact:hidden absolute right-[6%] bottom-7',
  },
  {
    name: 'flowerBush',
    width: '60',
    height: '30',
    className:
      'absolute right-[16%] bottom-7 compact:right-5 compact:w-9 compact:h-4.5',
  },
];
export function HeroSection() {
  return (
    <section
      className="compact:grid compact:grid-cols-1 relative overflow-hidden bg-sky"
      aria-labelledby="landing-title-0"
    >
      <div aria-hidden="true" className="absolute inset-0">
        {sceneDecorations.map((art, index) => (
          <HeroDecoration key={index} {...art} />
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,_1fr)_460px] gap-x-12 gap-y-0 compact:contents relative z-1 max-w-310 pt-22 pb-0 items-end px-8 mx-auto my-0">
        <div className="col-1 row-1 pb-0 compact:contents flex-[1_1_520px]">
          <span className={readyBadgeClasses}>PLAYER 1 · READY</span>
          <h1 className={heroHeadingClasses} id="landing-title-0">
            Read. Learn.
            <br className="" /> Level up!
          </h1>
          <p className="mt-5 mb-0 max-w-130 text-3xl leading-8 text-ink compact:mt-3.5 compact:text-hero-copy compact:leading-6.5 mx-0 compact:row-3 compact:mx-5">
            Đọc tóm tắt những cuốn sách kinh điển bằng tiếng Anh, đúng trình độ
            của bạn. Chạm vào từ nào, hiểu nghĩa từ đó.
          </p>
        </div>
        <div className="col-2 row-[1/span_3] self-end compact:col-1 compact:row-4 compact:w-[calc(100%_-_40px)] compact:mt-3 compact:mb-0 compact:h-70 relative flex-[0_0_460px] h-130 compact:mx-5">
          {heroWords.map((item) => (
            <span
              key={item.word}
              className={`${wordClasses} ${item.className}`}
            >
              {item.word}
            </span>
          ))}
          <img
            className="animate-bob absolute left-11.5 bottom-0 render-pixelated compact:left-[calc(50%_-_92px)] compact:w-46 compact:h-56.75"
            src="/mascot/mot-reading-clear.png"
            alt="Mọt, chú sâu ham đọc sách"
            width="368"
            height="454"
          />
        </div>
        <div className="col-1 row-2 compact:row-6 compact:pt-5 compact:pb-0 compact:flex-col compact:bg-soil flex flex-wrap mt-9 pl-7 gap-10 compact:px-5 compact:m-0 compact:gap-4.5">
          <a
            href="#demo"
            className={homeButtonClasses({
              variant: 'primary',
              className: 'compact:w-full compact:justify-center',
            })}
          >
            Đọc thử một chương{' '}
            <PixelArt
              name="arrow"
              width="22"
              height="22"
              className="flex-none"
            />
          </a>
          <a
            href="#books"
            className={homeButtonClasses({
              className: 'compact:w-full compact:justify-center',
            })}
          >
            Xem thư viện
          </a>
        </div>
        <p className={startPromptClasses}>▶ PRESS START</p>
      </div>
      <div
        aria-hidden="true"
        className="compact:row-5 relative h-24 compact:h-14"
      >
        {terrainDecorations.map((art, index) => (
          <HeroDecoration key={index} {...art} />
        ))}
        <div className="h-7 bg-grass shadow-grass animate-scroll absolute left-0 right-0 bottom-0"></div>
      </div>
      <div className="compact:hidden h-6 bg-soil"></div>
    </section>
  );
}
