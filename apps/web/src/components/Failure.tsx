import { paths } from '@/lib/paths';
import { TextLink } from './TextLink';
import { ApiError } from '@/lib/api';
import { errorText, isRateLimited } from '@/lib/errors';
import { Button } from './Button';
import { MascotBubble } from './MascotBubble';
export function Failure({
  error,
  retry,
}: {
  error: Error;
  retry?: () => void;
}) {
  const status = error instanceof ApiError ? error.status : 0;
  return (
    <div
      className="group-data-[layout=reader]/route:max-w-page group-data-[layout=reader]/route:mx-auto group-data-[layout=reader]/route:px-page-gutter grid justify-items-center text-center py-12 gap-6"
      role="alert"
    >
      <MascotBubble mood="surprised">
        <h2>
          {status === 404
            ? 'Chưa tìm thấy cuốn sách này.'
            : isRateLimited(error)
              ? 'Nghỉ một chút nhé.'
              : 'Kệ sách gặp trục trặc.'}
        </h2>
      </MascotBubble>
      <p>{errorText(error)}</p>
      <div className="flex flex-wrap justify-center gap-4">
        {retry && <Button onClick={retry}>Thử lại</Button>}
        <TextLink to={paths.books}>Chọn sách</TextLink>
      </div>
    </div>
  );
}
