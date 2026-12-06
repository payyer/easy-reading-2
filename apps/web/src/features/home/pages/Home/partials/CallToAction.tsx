import { paths } from '@/lib/paths';
import { homeButtonClasses } from '@/features/home/components/home-button-styles';
import { Link } from 'react-router-dom';
import { PixelArt } from '@/components/pixel-art/PixelArt';
import { useSession } from '@/lib/session';

export function CallToAction({
  user,
}: {
  user: ReturnType<typeof useSession.getState>['user'];
}) {
  return (
    <section
      className="relative overflow-hidden bg-leaf shadow-section-top"
      aria-labelledby="landing-title-5"
    >
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 bottom-0 left-0"
      >
        <PixelArt
          name="cloud"
          className="absolute animate-drift top-7.5 animate-duration-50 -animate-delay-20 opacity-85 compact:top-5 compact:animate-duration-34 compact:-animate-delay-12 compact:w-20 compact:h-6.25"
          width="128"
          height="40"
        />
      </div>
      <div className="relative max-w-310 pt-24 pb-20 flex flex-col items-center text-center compact:pt-16 compact:pb-12 px-8 mx-auto my-0 gap-5 compact:px-5 compact:gap-3.5">
        <span className="font-art-pixel text-body-sm font-bold tracking-kicker compact:text-caption">
          NEW GAME
        </span>
        <h2
          className="font-art-pixel text-cta leading-15 font-bold text-shadow-title compact:text-cta-sm compact:leading-10.5 compact:text-shadow-title-sm m-0"
          id="landing-title-5"
        >
          Ready, Player 1?
        </h2>
        <p className="max-w-140 text-ui-lg leading-7.5 compact:text-reader-medium compact:leading-6 m-0">
          Chọn một cuốn sách, chọn trình độ, và bắt đầu chương đầu tiên ngay hôm
          nay.
        </p>
        <div className="flex flex-wrap justify-center mt-4 pl-7 compact:flex-col compact:w-full compact:mt-3 compact:pl-0 gap-10 compact:gap-4.5">
          <Link
            to={user ? paths.library : paths.register}
            className={homeButtonClasses({
              variant: 'secondary',
              className: 'compact:w-full compact:justify-center',
            })}
          >
            {user ? 'Vào tủ sách' : 'Tạo tài khoản'}{' '}
            <PixelArt
              name="arrowWide"
              width="22"
              height="22"
              className="flex-none compact:w-5.5 compact:h-5.5"
            />
          </Link>
          <Link
            to={paths.books}
            className={homeButtonClasses({
              className: 'compact:w-full compact:justify-center',
            })}
          >
            Đọc thử trước
          </Link>
        </div>
      </div>
      <div className="h-7 bg-grass shadow-grass animate-scroll relative"></div>
      <div className="h-4 bg-soil compact:h-3"></div>
    </section>
  );
}
