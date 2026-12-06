import { SectionKicker, SectionHeading } from '@/components/SectionHeading';
import { PixelArt } from '@/components/pixel-art/PixelArt';

const vocabularySectionAbsoluteClasses = [
  'group-data-[motion=off]/motion:opacity-0 animate-flip2 motion-reduce:opacity-0 absolute top-0 right-0 bottom-0 left-0',
  'flex flex-col items-center justify-center text-center p-6 gap-2.5 compact:p-4 compact:gap-2',
].join(' ');

const bullets = [
  {
    icon: 'plusGreen',
    desktop: 'Lưu từ kèm nghĩa tiếng Việt và đúng câu bạn đã gặp trong sách.',
    mobile: 'Lưu từ kèm nghĩa tiếng Việt và đúng câu bạn đã gặp.',
  },
  {
    icon: 'speakerGreen',
    desktop: 'Nghe phát âm, xem phiên âm, biết từ thuộc trình độ nào.',
    mobile: 'Nghe phát âm, xem phiên âm và trình độ của từ.',
  },
  {
    icon: 'flameGreen',
    desktop:
      'Ôn bằng thẻ lật. Mỗi lần nhớ đúng, thanh “độ thuộc” đầy thêm một ô.',
    mobile: 'Ôn bằng thẻ lật, nhớ đúng thì thanh “độ thuộc” đầy thêm.',
  },
  {
    icon: 'checkGreen',
    desktop: 'Đủ 5 ô là “Đã thuộc”. Mọt sẽ ăn mừng cùng bạn.',
    mobile: 'Đủ 5 ô là “Đã thuộc”. Mọt ăn mừng cùng bạn.',
  },
] as const;
export function VocabularySection() {
  return (
    <section
      id="vocab"
      className="bg-paper shadow-section-top"
      aria-labelledby="landing-title-4"
    >
      <div className="compact:flex compact:flex-col compact:items-stretch compact:pt-14 compact:pb-15 max-w-310 grid grid-cols-2 items-center compact:px-5 compact:gap-0 px-8 py-24 mx-auto my-0 gap-16">
        <div className="compact:contents compact:[&_ul]:order-2">
          <SectionKicker>WORLD 4 · SỔ TỪ VỰNG</SectionKicker>
          <SectionHeading id="landing-title-4">
            Mỗi từ là một vật phẩm bạn nhặt được
          </SectionHeading>
          <ul className="list-none mt-7 mb-0 flex flex-col compact:mt-5 compact:text-ui-md compact:leading-5.5 p-0 mx-0 gap-5 compact:gap-4">
            {bullets.map((bullet) => (
              <li
                key={bullet.icon}
                className="flex items-start gap-3.5 compact:gap-3"
              >
                <PixelArt
                  name={bullet.icon}
                  width="24"
                  height="24"
                  className="flex-none compact:w-5.5 compact:h-5.5"
                />
                <span className="">
                  <span className="compact:hidden">{bullet.desktop}</span>
                  <span className="hidden compact:inline">{bullet.mobile}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div
          aria-hidden="true"
          className="compact:order-1 compact:w-full relative h-95 compact:h-62.5 compact:mt-7"
        >
          <div className="pixel-frame absolute left-17.5 top-11 w-85 h-60 bg-sun -rotate-4 compact:left-8.5 compact:top-7.5 compact:w-65 compact:h-42.5"></div>
          <div className="pixel-frame absolute left-10 top-7 w-85 h-60 bg-sky rotate-3 compact:left-3.5 compact:top-4.5 compact:w-65 compact:h-42.5"></div>
          <div className="pixel-frame animate-turn absolute left-14 top-9 w-85 h-60 bg-read-bg compact:left-6 compact:top-6 compact:w-65 compact:h-42.5">
            <div className="animate-flip absolute top-0 right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-2 compact:gap-1.5">
              <span className="font-art-pixel text-caption font-bold tracking-pixel text-read-muted compact:text-micro">
                ALICE · CH.1
              </span>
              <span className="font-art-reading text-heading leading-12 font-semibold text-read-ink compact:text-title compact:leading-10">
                curious
              </span>
              <span className="font-art-sans text-note text-read-muted compact:text-caption">
                /ˈkjʊəriəs/ · adj.
              </span>
            </div>
            <div className={vocabularySectionAbsoluteClasses}>
              <span className="font-art-sans text-ui leading-7.5 font-semibold text-read-ink compact:text-ui-sm compact:leading-6.5">
                tò mò, muốn biết
              </span>
              <span className="font-art-reading italic text-base leading-6 text-read-muted compact:text-body-sm compact:leading-5.5">
                “Alice was very curious.”
              </span>
              <span className="inline-flex mt-1.5 gap-1 compact:hidden">
                <i className="w-3.5 h-3.5 bg-leaf shadow-pip"></i>
                <i className="w-3.5 h-3.5 bg-leaf shadow-pip"></i>
                <i className="w-3.5 h-3.5 bg-leaf shadow-pip"></i>
                <i className="w-3.5 h-3.5 bg-paper-sunk shadow-pip"></i>
                <i className="w-3.5 h-3.5 bg-paper-sunk shadow-pip"></i>
              </span>
            </div>
          </div>
          <img
            className="animate-bob absolute right-5 bottom-0 render-pixelated compact:right-0 compact:w-23 compact:h-28.5"
            src="/mascot/mot-reading-clear.png"
            alt=""
            width="138"
            height="170"
          />
        </div>
      </div>
    </section>
  );
}
