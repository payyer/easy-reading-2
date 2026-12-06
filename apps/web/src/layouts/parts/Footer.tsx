import { paths } from '@/lib/paths';
import { Link } from 'react-router-dom';

const footerLayoutClasses = [
  'compact:items-stretch compact:[&_>_span:nth-child(2)]:flex-auto max-w-310 flex flex-wrap gap-y-4 gap-x-8 items-center',
  'compact:bg-ink compact:text-bg compact:pt-6 compact:pb-7 compact:flex-col compact:px-5 compact:gap-3.5 p-8 mx-auto my-0',
].join(' ');

const motionButtonClasses = [
  'flex items-center border-t-0 border-t-current border-r-0',
  'border-r-current border-b-0 border-b-current border-l-0',
  'border-l-current text-bg cursor-pointer text-xl leading-inherit font-normal not-italic',
  '[&_span]:grid [&_span]:place-items-center [&_span]:w-4.5 [&_span]:h-4.5 [&_span]:bg-leaf [&_span]:text-on-color',
  '[&_span]:font-sans [&_span]:text-note compact:min-h-11 compact:text-left compact:[&_span]:w-5 compact:[&_span]:h-5 gap-2 compact:gap-2.5',
].join(' ');

export function Footer({
  motion,
  setMotion,
}: {
  motion: boolean;
  setMotion: (value: boolean) => void;
}) {
  const motionButton = (
    <button
      type="button"
      className={motionButtonClasses}
      aria-pressed={motion}
      onClick={() => setMotion(!motion)}
    >
      <span aria-hidden="true">{motion ? '✓' : ''}</span>Hiệu ứng chuyển động
    </button>
  );

  return (
    <footer className="font-pixel-vi text-ui leading-6 [&_a]:text-inherit **:focus-visible:outline-3 **:focus-visible:outline-dashed **:focus-visible:outline-offset-8 bg-ink text-bg">
      <div className={footerLayoutClasses}>
        <span className="font-art-pixel text-xl font-bold leading-inherit">
          EasyReading
        </span>
        <span className="flex-[1_1_360px] font-art-sans text-caption leading-5 text-footer-muted">
          Sách gốc thuộc phạm vi công cộng, lấy từ Project Gutenberg. Bản tóm
          tắt và bản viết lại theo trình độ do EasyReading biên soạn.
        </span>
        <Link to={paths.about}>Nguồn sách và lưu ý</Link>
        {motionButton}
      </div>
    </footer>
  );
}
