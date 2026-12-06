import { paths } from '@/lib/paths';
import { Link } from 'react-router-dom';
import { useSession } from '@/lib/session';
const anchors = [
  ['levels', 'Ba trình độ'],
  ['demo', 'Đọc thử'],
  ['books', 'Thư viện'],
  ['vocab', 'Sổ từ vựng'],
] as const;
export function NavigationLinks({ desktop = false }: { desktop?: boolean }) {
  const user = useSession((s) => s.user);
  return anchors.map(([id, label]) => {
    const target =
      user &&
      (id === 'books' ? paths.books : id === 'vocab' ? paths.vocabulary : null);
    const className = desktop
      ? 'text-2xl no-underline text-ink leading-inherit'
      : undefined;
    return (
      <Link key={id} to={target || paths.homeSection(id)} className={className}>
        {label}
      </Link>
    );
  });
}
