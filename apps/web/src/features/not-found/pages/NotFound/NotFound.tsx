import { paths } from '@/lib/paths';
import { buttonClasses } from '@/components/button-styles';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MascotBubble } from '@/components/MascotBubble';
export default function NotFound() {
  useEffect(() => {
    document.title = 'Không tìm thấy trang | EasyReading';
  }, []);
  return (
    <div className="group/state grid justify-items-center text-center py-12 gap-6">
      <MascotBubble mood="confused">
        Mọt tìm đường về kệ sách cùng bạn nhé.
      </MascotBubble>
      <p className="group/eyebrow text-ui font-normal tracking-normal font-pixel-vi leading-6">
        404 / Lạc một chút thôi
      </p>
      <h1 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
        Trang này đi lạc rồi.
      </h1>
      <p>Còn nhiều câu chuyện đang chờ bạn khám phá.</p>
      <Link className={buttonClasses({ variant: 'primary' })} to={paths.books}>
        Về kệ sách
      </Link>
    </div>
  );
}
