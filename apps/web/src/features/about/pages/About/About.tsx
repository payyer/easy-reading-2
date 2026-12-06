import { MascotBubble } from '@/components/MascotBubble';
export default function About() {
  return (
    <article className="max-w-[65ch] leading-intro [&_h2]:mt-8 [&_h2]:mb-4 [&_a]:underline [&_a]:underline-offset-3 m-0">
      <p className="group/eyebrow text-ui font-normal tracking-normal font-pixel-vi leading-6">
        Đôi lời từ kệ sách
      </p>
      <h1 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Chuyện hay dành cho mọi người.
      </h1>
      <p>
        EasyReading giúp bạn khám phá sách kinh điển qua bản tóm tắt tiếng Anh ở
        ba trình độ: Mầm, Sâu và Bướm. Chọn bước đi vừa sức hôm nay nhé.
      </p>
      <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Nguồn sách
      </h2>
      <p>
        Bản gốc đến từ{' '}
        <a href="https://www.gutenberg.org/">Project Gutenberg</a> và thuộc phạm
        vi công cộng tại Hoa Kỳ. Thời hạn bản quyền khác nhau giữa các nước; bạn
        hãy xem nguồn và quy định nơi mình sống trước khi sử dụng lại.
      </p>
      <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Đọc cùng AI
      </h2>
      <p>
        Bản tóm tắt do AI tạo có thể sai, thiếu chi tiết hoặc đơn giản hóa ý tác
        giả. Đây là tài liệu hỗ trợ học; bạn hãy đọc bản gốc để hiểu đầy đủ câu
        chuyện. Trình độ chỉ mang tính tham khảo, không thay thế đánh giá CEFR
        chính thức.
      </p>
      <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Bìa sách
      </h2>
      <p>
        Bìa được cung cấp bởi{' '}
        <a href="https://openlibrary.org/dev/docs/api/covers">
          API bìa sách Open Library
        </a>
        . Độ chính xác và khả năng cung cấp có thể thay đổi. Khi thiếu bìa, bạn
        vẫn đọc được sách.
      </p>
      <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Nguồn từ vựng
      </h2>
      <p>
        Hướng dẫn từ vựng dùng{' '}
        <a href="https://www.newgeneralservicelist.com/">
          Danh sách từ thông dụng mới (NGSL)
        </a>{' '}
        của Charles Browne, Brent Culligan và Joseph Phillips, theo giấy phép{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        . Mầm hướng tới 1.000 từ đầu tiên; Sâu dùng danh sách rộng hơn. Chi tiết
        phiên bản và nguồn nằm trong ghi nhận danh sách từ của kho mã.
      </p>
      <h2 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Làm quen với Mọt
      </h2>
      <MascotBubble>
        Mọt, chú sâu mọt sách, cùng bạn lớn lên qua từng trang.
      </MascotBubble>
      <p>
        Mọt và những tia sáng là hình SVG pixel được vẽ riêng cho EasyReading.
      </p>
    </article>
  );
}
