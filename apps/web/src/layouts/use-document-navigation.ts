import { isBookPath, isReadPath, paths } from '@/lib/paths';
import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
export function useDocumentNavigation() {
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  useLayoutEffect(() => {
    const title =
      location.pathname === paths.home
        ? 'Chuyện hay, từng bước nhỏ.'
        : location.pathname === paths.books
          ? 'Kệ sách'
          : location.pathname === paths.about
            ? 'Giới thiệu và nguồn sách'
            : isReadPath(location.pathname)
              ? 'Đọc sách'
              : isBookPath(location.pathname)
                ? 'Về cuốn sách'
                : ({
                    [paths.admin]: 'Quản trị',
                    [paths.login()]: 'Đăng nhập',
                    [paths.register]: 'Đăng ký',
                    [paths.profile]: 'Hồ sơ của bạn',
                    [paths.library]: 'Tủ sách của bạn',
                    [paths.vocabulary]: 'Từ vựng của tôi',
                  }[location.pathname] ?? 'Không tìm thấy trang');
    document.title = `${title} | EasyReading`;
    // Comparing paths also skips StrictMode's repeated mount effect.
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);

  useLayoutEffect(() => {
    if (!location.hash) return;
    let id: string;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    const scroll = () => {
      const element = document.getElementById(id);
      if (!element) return false;
      element.scrollIntoView({ block: 'start' });
      return true;
    };
    if (scroll()) return;
    const observer = new MutationObserver(() => {
      if (scroll()) observer.disconnect();
    });
    observer.observe(document.getElementById('main-content') ?? document.body, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [location.pathname, location.hash, location.key]);
  return location;
}
