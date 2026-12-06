import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { Route, Routes } from 'react-router-dom';
import { Card } from '@/components/Card';
import { useSession } from '@/lib/session';
import { BookEditor } from './BookEditor';
import { Books } from './Books';
import { ChapterEditor } from './ChapterEditor';
import { Quality } from './Quality';

const adminPageClasses = [
  '[&_td]:border-2 [&_td]:border-ink',
  'grid [&_h1]:text-title [&_h1]:font-black [&_h2]:text-admin-section [&_h2]:font-extrabold [&_h3]:text-admin-subsection',
  '[&_h3]:font-extrabold [&_table]:w-full [&_table]:border-collapse [&_table]:bg-paper-sunk ',
  '      ',
  '[&_th]:border-2 [&_th]:border-ink [&_th]:text-left [&_th]:align-top     ',
  '   [&_td]:text-left [&_td]:align-top [&_ul]:list-disc [&_ul]:pl-5 gap-6',
  '[&_th]:p-3 [&_td]:p-3',
].join(' ');

export function AdminContent() {
  const user = useSession((state) => state.user);
  if (user?.role !== 'ADMIN')
    return (
      <Card>
        <h1>403 — Bạn chưa có quyền truy cập</h1>
        <p>Bạn không có quyền truy cập trang quản trị.</p>
      </Card>
    );
  return (
    <div className={adminPageClasses}>
      <nav aria-label="Quản trị">
        <TextLink to={paths.admin}>Sách</TextLink> {'·'}{' '}
        <TextLink to={paths.adminQuality}>Chất lượng</TextLink>
      </nav>
      <Routes>
        <Route index element={<Books />} />
        <Route path="books/:id" element={<BookEditor />} />
        <Route path="chapters/:id" element={<ChapterEditor />} />
        <Route path="quality" element={<Quality />} />
        <Route path="*" element={<p>Không tìm thấy trang quản trị.</p>} />
      </Routes>
    </div>
  );
}
