import { SectionKicker, SectionHeading } from '@/components/SectionHeading';
import { ShelfScroll } from '@/features/home/components/ShelfScroll';

const levelsClasses = [
  'overflow-visible compact:mt-0 compact:flex compact:pt-3 compact:pb-5 compact:overflow-x-auto grid grid-cols-3 mt-3',
  'compact:snap-x compact:snap-mandatory compact:scroll-px-6 compact:scroll-py-0 p-0 gap-8 compact:px-6 compact:gap-5',
].join(' ');

const levelsSectionBgReadBgClasses = [
  'mt-1.5 mb-0 bg-read-bg shadow-excerpt font-art-reading text-reading-copy leading-7 text-read-ink compact:mt-1',
  'compact:text-base compact:leading-6.5 px-4.5 py-4 mx-0 compact:px-3.5 compact:py-3',
].join(' ');

const levels = [
  {
    level: 1,
    range: 'A1 – A2',
    title: 'Mầm',
    description: 'Câu ngắn, từ thông dụng. Dành cho người mới bắt đầu.',
    excerpt:
      "Alice sits by the river. She is bored. She looks at her sister's book. It has no pictures!",
    tone: 'bg-sky',
  },
  {
    level: 2,
    range: 'B1 – B2',
    title: 'Sâu',
    description: 'Bản tóm tắt chuẩn, giữ trọn câu chuyện.',
    excerpt:
      "Alice was sitting by the river with her sister and had nothing to do. She looked at her sister's book, but it had no pictures in it.",
    tone: 'bg-leaf',
  },
  {
    level: 3,
    range: 'C1+',
    title: 'Bướm',
    description: 'Gần với văn gốc, giàu từ vựng và cấu trúc.',
    excerpt:
      'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading.',
    tone: 'bg-berry',
  },
] as const;
export function LevelsSection() {
  return (
    <section
      id="levels"
      className="max-w-310 pt-26 pb-24 compact:pt-16 compact:pb-14 compact:[&_>_:is(p,_h2,_div[aria-hidden])]:mx-5 px-8 mx-auto my-0 compact:px-0"
      aria-labelledby="landing-title-1"
    >
      <SectionKicker>WORLD 1 · CHỌN MÀN CHƠI</SectionKicker>
      <SectionHeading id="landing-title-1">
        Một cuốn sách, ba trình độ
      </SectionHeading>
      <p className="mt-3 mb-0 max-w-160 text-ink-muted compact:mt-2.5 compact:text-ui-md compact:leading-5.5 mx-0">
        Cùng một đoạn Alice ở xứ sở thần tiên, viết lại cho từng cấp.{' '}
        <span className="compact:hidden">
          Bắt đầu ở màn vừa sức, lên cấp khi bạn sẵn sàng.
        </span>
        <span className="hidden compact:inline">Vuốt ngang để xem.</span>
      </p>
      <div
        aria-hidden="true"
        className="relative h-30 mt-10 compact:h-21 compact:mt-5"
      >
        <div className="absolute left-11.5 right-11.5 bottom-4.5 h-2 bg-walkway compact:left-8 compact:right-8 compact:bottom-3 compact:h-1.5 compact:bg-walkway-sm"></div>
        <div className="absolute bottom-0 animate-walk [&_img]:animate-bob-quick">
          <img
            src="/mascot/mot-reading-clear.png"
            alt=""
            width="92"
            height="114"
            className="render-pixelated block compact:w-16 compact:h-19.75"
          />
        </div>
      </div>
      <ShelfScroll label="Ba trình độ" className={levelsClasses}>
        {levels.map((card) => (
          <article
            key={card.level}
            className="pixel-frame hover:pixel-depth-2 hover:-translate-1 transition-transform duration-step ease-pixel flex flex-col bg-paper compact:flex-[0_0_290px] compact:snap-center"
          >
            <div
              className={`flex items-center justify-between ${card.tone}  shadow-section-bottom px-5 py-3.5 compact:px-4 compact:py-3`}
            >
              <span className="inline-flex items-center font-art-pixel text-base font-bold tracking-pixel compact:text-body-sm gap-2 leading-inherit">
                <span className="inline-flex gap-0.75">
                  {[1, 2, 3].map((pip) => (
                    <i
                      key={pip}
                      className={`w-1.5 h-3 shadow-pip ${pip <= card.level ? 'bg-ink' : 'bg-transparent'}`}
                    />
                  ))}
                </span>
                {`LEVEL ${card.level}`}
              </span>
              <span className="font-art-pixel text-body-sm font-semibold compact:text-note">
                {card.range}
              </span>
            </div>
            <div className="flex flex-col pt-5 pb-6.5 flex-1 compact:pt-4 compact:pb-5 px-6 gap-3 compact:px-4.5 compact:gap-2.5">
              <h3 className="text-4xl leading-9 font-normal compact:text-title compact:leading-8 m-0">
                {card.title}
              </h3>
              <p className="text-ink-muted compact:text-xl compact:leading-5 m-0">
                {card.description}
              </p>
              <p className={levelsSectionBgReadBgClasses}>{card.excerpt}</p>
            </div>
          </article>
        ))}
      </ShelfScroll>
      <p className="mt-5 mb-0 font-art-sans text-caption leading-4.5 text-ink-muted compact:mt-1 mx-0 compact:mx-5">
        Level 3 trích từ Alice's Adventures in Wonderland (Lewis Carroll, 1865).
      </p>
    </section>
  );
}
