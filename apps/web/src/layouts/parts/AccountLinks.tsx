import { paths } from '@/lib/paths';
import { textLinkClasses } from '@/components/TextLink';
import { accountButtonClasses } from './header-button-styles';
import { Link } from 'react-router-dom';
import { refreshSession, useSession } from '@/lib/session';
export function AccountLinks({ mobile = false }: { mobile?: boolean }) {
  const { user, status } = useSession();
  if (user)
    return (
      <>
        <Link
          className={
            mobile
              ? undefined
              : 'text-2xl underline compact:hidden leading-inherit'
          }
          to={paths.library}
        >
          Tủ sách
        </Link>
        <Link
          className={mobile ? undefined : accountButtonClasses}
          to={paths.profile}
        >
          Hồ sơ
        </Link>
        {user.role === 'ADMIN' && (
          <Link
            className={
              mobile
                ? undefined
                : 'text-2xl underline compact:hidden leading-inherit'
            }
            to={paths.admin}
          >
            Quản trị
          </Link>
        )}
      </>
    );
  if (status === 'loading')
    return <span role="status">Đang mở lại phiên…</span>;
  if (status === 'unavailable')
    return (
      <button
        className={textLinkClasses}
        onClick={() => void refreshSession().catch(() => undefined)}
      >
        Thử kết nối lại
      </button>
    );
  return (
    <Link
      className={mobile ? undefined : accountButtonClasses}
      to={paths.login()}
    >
      Đăng nhập
    </Link>
  );
}
