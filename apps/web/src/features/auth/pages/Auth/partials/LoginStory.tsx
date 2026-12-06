import { Badge } from '@/components/Badge';
import { Mascot } from '@/components/Mascot';
import { Spark } from './Spark';

export function LoginStory() {
  return (
    <div className="min-w-0 bg-sun border-b-3 border-b-ink md:border-b-0 md:border-r-3 md:border-r-ink text-on-color p-login-panel handheld:p-5">
      <Badge>Chương tiếp theo của bạn</Badge>
      <h1
        className="font-pixel-vi font-normal tracking-normal text-title leading-8 handheld:mt-3 handheld:mb-4"
        id="login-title"
      >
        Đọc một chút.
        <br />
        <span>Cho riêng bạn.</span>
      </h1>
      <p className="leading-intro max-w-[32ch] handheld:hidden">
        Câu chuyện hay hơn khi bạn có thể đọc tiếp ngay trang đang dở.
      </p>
      <ul className="grid gap-5 mt-8 handheld:grid-cols-2 handheld:gap-3 handheld:mt-5">
        <li className="flex items-start gap-4 handheld:gap-2">
          <span
            className="border-2 border-ink bg-paper p-login-pip handheld:shrink-0 text-ui font-normal tracking-normal font-pixel-vi leading-6"
            aria-hidden="true"
          >
            01
          </span>
          <div>
            <strong className="text-ui-sm font-black">
              Giữ trang đang đọc
            </strong>
            <p className="mt-1 text-base leading-copy handheld:hidden">
              Chương tiếp theo luôn chờ bạn.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-4 handheld:gap-2">
          <span
            className="border-2 border-ink bg-paper p-login-pip handheld:shrink-0 text-ui font-normal tracking-normal font-pixel-vi leading-6"
            aria-hidden="true"
          >
            02
          </span>
          <div>
            <strong className="text-ui-sm font-black">
              Gom sách yêu thích
            </strong>
            <p className="mt-1 text-base leading-copy handheld:hidden">
              Lưu những cuốn bạn muốn đọc lại.
            </p>
          </div>
        </li>
      </ul>
      <div
        className="flex items-center mt-8 handheld:hidden gap-4"
        aria-hidden="true"
      >
        <Spark className="shrink-0 w-6" />
        <Mascot className="w-25 h-auto" />
        <p className="max-w-[10ch] text-ui-sm font-extrabold leading-inherit">
          Mỗi ngày một trang sách.
        </p>
      </div>
    </div>
  );
}
