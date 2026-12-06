import { SectionKicker, SectionHeading } from '@/components/SectionHeading';
import { homeButtonClasses } from '@/features/home/components/home-button-styles';
import { useState } from 'react';
import { PixelArt } from '@/components/pixel-art/PixelArt';
import { PixelIcon } from './PixelIcon';
const demoWordClasses = [
  'inline box-content border-none appearance-none text-start touch-auto cursor-pointer',
  'rounded-reading bg-word-mark shadow-word text-read-ink px-1 py-0',
  'aria-pressed:outline-2 aria-pressed:outline-solid aria-pressed:outline-read-ink aria-pressed:outline-offset-1',
  'data-saved:bg-word-saved data-saved:shadow-word-saved',
  'focus-visible:outline-3 focus-visible:outline-dashed focus-visible:outline-ink focus-visible:outline-offset-6',
  'aria-pressed:focus-visible:outline-3 aria-pressed:focus-visible:outline-dashed',
  'aria-pressed:focus-visible:outline-ink aria-pressed:focus-visible:outline-offset-6',
].join(' ');

const words = {
  peeped: {
    w: 'peep',
    ipa: '/piːp/',
    pos: 'verb',
    vi: 'nhìn lén, liếc nhanh',
    short: 'nhìn lén',
    ex: '"Once or twice she peeped into her sister\'s book."',
    cefr: 'C1',
  },
  hurried: {
    w: 'hurry',
    ipa: '/ˈhʌri/',
    pos: 'verb',
    vi: 'đi vội, hối hả',
    short: 'đi vội',
    ex: '"A White Rabbit hurried past her."',
    cefr: 'A2',
  },
  curious: {
    w: 'curious',
    ipa: '/ˈkjʊəriəs/',
    pos: 'adjective',
    vi: 'tò mò, muốn biết',
    short: 'tò mò',
    ex: '"Alice was very curious."',
    cefr: 'B1',
  },
  hole: {
    w: 'rabbit-hole',
    ipa: '/ˈræbɪt həʊl/',
    pos: 'noun',
    vi: 'hang thỏ; (nghĩa bóng) một chuyện càng đi sâu càng cuốn',
    short: 'hang thỏ',
    ex: '"She fell down a deep rabbit-hole."',
    cefr: 'B2',
  },
};
const passage = [
  {
    text: 'Alice was sitting by the river with her sister, and she had nothing to do. Once or twice she',
  },
  {
    text: ' ',
  },
  {
    word: 'peeped',
    label: 'peeped',
  },
  {
    text: ' ',
  },
  {
    text: "into her sister's book, but it had no pictures. Suddenly a White Rabbit",
  },
  {
    text: ' ',
  },
  {
    word: 'hurried',
    label: 'hurried',
  },
  {
    text: ' ',
  },
  {
    text: 'past her, looking at a watch. Alice was very',
  },
  {
    text: ' ',
  },
  {
    word: 'curious',
    label: 'curious',
  },
  {
    text: ', so she ran after it and fell down a deep',
  },
  {
    text: ' ',
  },
  {
    word: 'hole',
    label: 'rabbit-hole',
  },
  {
    text: '.',
  },
] as const;
type WordKey = keyof typeof words;

export function DemoSection() {
  const [word, setWord] = useState<WordKey>('curious');
  const [saved, setSaved] = useState<WordKey[]>([]);
  const cur = words[word];
  const isSaved = saved.includes(word);
  const save = () =>
    setSaved((previous) =>
      previous.includes(word) ? previous : [...previous, word],
    );
  const speak = () => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(cur.w);
      utterance.lang = 'en-GB';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };
  return (
    <section
      id="demo"
      className="bg-paper-sunk shadow-section"
      aria-labelledby="landing-title-2"
    >
      <div className="compact:pt-14 compact:pb-15 max-w-310 compact:px-5 px-8 py-24 mx-auto my-0">
        <SectionKicker>WORLD 2 · THỬ NGAY</SectionKicker>
        <SectionHeading id="landing-title-2">
          Chạm vào từ, hiểu ngay nghĩa
        </SectionHeading>
        <p className="mt-3 mb-0 max-w-160 text-ink-muted compact:mt-2.5 compact:text-ui-md compact:leading-5.5 mx-0">
          <span className="compact:hidden">
            Bấm vào từ được tô vàng. Thích từ nào, thêm vào Sổ từ vựng để ôn lại
            sau.
          </span>
          <span className="hidden compact:inline">
            Chạm vào từ tô vàng. Thích từ nào, thêm vào Sổ từ vựng.
          </span>
        </p>
        <div className="compact:flex compact:flex-col compact:mt-0 compact:[&_>_div:first-child]:mt-7 compact:[&_>_div:first-child]:w-full grid grid-cols-2 mt-10 items-start compact:gap-0 gap-10">
          <div className="pixel-frame bg-read-bg pt-9 pb-10 compact:mt-7 compact:pt-5.5 compact:pb-6 px-10 compact:px-5">
            <span className="font-art-pixel text-caption font-bold tracking-pixel text-read-muted compact:text-micro">
              CHAPTER 1 · LEVEL 2
            </span>
            <h3 className="mt-2 mb-5 font-art-reading text-3xl leading-9.5 font-semibold text-read-ink compact:mt-1.5 compact:mb-3.5 compact:text-2xl compact:leading-7.5 mx-0">
              Down the Rabbit-Hole
            </h3>
            <p className="font-art-reading text-ui-sm leading-8.5 text-read-ink compact:text-lg compact:leading-8 m-0">
              {passage.map((part, index) =>
                'text' in part ? (
                  part.text
                ) : (
                  <button
                    key={index}
                    className={demoWordClasses}
                    data-saved={saved.includes(part.word) || undefined}
                    aria-pressed={word === part.word}
                    onClick={() => setWord(part.word)}
                    aria-label={`Xem nghĩa: ${part.label}`}
                  >
                    {part.label}
                  </button>
                ),
              )}
            </p>
          </div>
          <div className="compact:w-full flex flex-col compact:gap-0 gap-8">
            <div
              className="pixel-frame bg-paper flex flex-col compact:mt-7 compact:pt-4.5 compact:pb-5 px-7 py-6 gap-2 compact:px-4.5 compact:gap-1.5"
              aria-live="polite"
            >
              <div className="flex items-center gap-3 compact:gap-2.5">
                <span className="font-art-reading text-ui-lg leading-8.5 font-semibold compact:text-2xl compact:leading-7.5">
                  {cur.w}
                </span>
                <button
                  className={homeButtonClasses({ kind: 'icon' })}
                  aria-label="Nghe phát âm"
                  onClick={speak}
                >
                  <PixelIcon name="speaker" />
                </button>
                <span
                  className="pixel-frame ml-auto font-art-pixel text-note leading-5.5 font-bold compact:text-caption compact:leading-5 px-2.5 py-0 compact:px-2"
                  data-cefr={cur.cefr}
                >
                  {cur.cefr}
                </span>
              </div>
              <span className="font-art-sans text-note leading-5 text-ink-muted compact:text-caption compact:leading-4.5">
                {cur.ipa} · {cur.pos}
              </span>
              <p className="mt-1 mb-0 font-art-sans text-reading-copy leading-6.5 compact:mt-0.5 compact:text-base compact:leading-6 mx-0">
                <b className="font-semibold">{cur.vi}</b>
              </p>
              <p className="font-art-reading italic text-body-sm leading-6 text-ink-muted compact:leading-5.5 m-0">
                {cur.ex}
              </p>
              <div className="compact:mt-0 compact:pl-0 mt-3.5 pl-7">
                <button
                  className={homeButtonClasses({
                    variant: 'secondary',
                    kind: 'save',
                  })}
                  onClick={save}
                  disabled={isSaved}
                >
                  <PixelArt
                    name="plus"
                    width="18"
                    height="18"
                    className="flex-none compact:w-4.5 compact:h-4.5"
                  />{' '}
                  {isSaved ? 'Đã có trong sổ' : 'Thêm vào sổ'}
                </button>
              </div>
            </div>
            <div className="pixel-frame bg-paper flex flex-col compact:mt-7 px-6 py-5 gap-3 compact:px-4.5 compact:py-4">
              <div className="flex items-center gap-2.5">
                <PixelArt
                  name="book"
                  width="24"
                  height="24"
                  className="flex-none compact:w-5.5 compact:h-5.5"
                />
                <span className="text-button compact:text-2xl compact:leading-inherit">
                  <span className="compact:hidden">Sổ từ vựng của bạn</span>
                  <span className="hidden compact:inline">Sổ từ vựng</span>
                </span>
                <span className="pixel-frame ml-auto bg-leaf font-pixel-vi text-ui-sm font-bold leading-6 compact:leading-5.5 px-2.5 py-0 compact:px-2">
                  {saved.length + ' từ'}
                </span>
              </div>
              {saved.length > 0 && (
                <>
                  <div
                    className="flex flex-wrap gap-3"
                    role="list"
                    aria-label="Từ đã lưu"
                  >
                    {saved.map((key) => {
                      const s = words[key];
                      return (
                        <span key={key} role="listitem">
                          <span className="pixel-frame bg-word-saved font-art-reading text-base leading-6.5 compact:text-body-sm compact:leading-6 px-2.5 py-0.5 compact:px-2">
                            {s.w}{' '}
                            <span className="font-art-sans text-caption text-leaf-ink">
                              · {s.short}
                            </span>
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </>
              )}
              {saved.length === 0 && (
                <>
                  <div className="flex items-center gap-3.5 compact:gap-3">
                    <img
                      src="/mascot/mot-reading-clear.png"
                      alt=""
                      width="46"
                      height="57"
                      className="render-pixelated compact:flex-none compact:w-10 compact:h-12.25"
                    />
                    <span className="text-ink-muted compact:text-xl compact:leading-5">
                      Sổ còn trống. Chọn một từ rồi bấm “Thêm vào sổ” nhé!
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
