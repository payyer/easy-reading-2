import { paths } from '@/lib/paths';
import { buttonClasses } from '@/components/button-styles';
import { type Chapter } from '@easyreading/shared';
import { Link } from 'react-router-dom';
export function ChapterNavigation({ chapter }: { chapter: Chapter }) {
  return (
    <nav
      aria-label="Chuyển chương"
      className="flex items-center justify-between flex-wrap mt-10 mb-4 font-pixel-vi font-normal tracking-normal text-ui leading-6 gap-5"
    >
      {chapter.previousChapterId ? (
        <Link
          className={buttonClasses({})}
          to={paths.read(chapter.previousChapterId)}
        >
          ← Đọc chương trước
        </Link>
      ) : (
        <span>Chương đầu tiên</span>
      )}
      {chapter.nextChapterId ? (
        <Link
          className={buttonClasses({ variant: 'primary' })}
          to={paths.read(chapter.nextChapterId)}
        >
          Đọc chương tiếp →
        </Link>
      ) : (
        <Link
          className={buttonClasses({ variant: 'primary' })}
          to={paths.book(chapter.book.slug)}
        >
          Về trang sách →
        </Link>
      )}
    </nav>
  );
}
