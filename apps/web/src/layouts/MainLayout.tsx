import { isReadPath, paths } from '@/lib/paths';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Skeleton } from '@/components/Skeleton';
import { Footer } from './parts/Footer';
import { Header } from './parts/Header';
import { useDocumentNavigation } from './use-document-navigation';
export function MainLayout({ children }: { children: ReactNode }) {
  const location = useDocumentNavigation();
  const [motion, setMotion] = useState(() => {
    try {
      return localStorage.getItem('er-motion') !== 'off';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('er-motion', motion ? 'on' : 'off');
    } catch {
      /* Storage may be unavailable. */
    }
  }, [motion]);
  return (
    <div className="group/motion" data-motion={motion ? 'on' : 'off'}>
      <a
        className="fixed top-4 left-4 z-10 bg-sun text-on-color -translate-y-[200%] focus:translate-none p-4"
        href="#main-content"
      >
        Đến nội dung chính
      </a>
      <Header />
      <main
        id="main-content"
        data-layout={isReadPath(location.pathname) ? 'reader' : 'page'}
        tabIndex={-1}
        className={
          location.pathname === paths.home
            ? 'w-full p-0 m-0'
            : isReadPath(location.pathname)
              ? 'group/route min-h-svh w-full max-w-none p-0 focus:outline-none'
              : 'group/route min-h-svh w-full max-w-page mx-auto px-page-gutter pt-10 pb-16 handheld:pt-8 handheld:pb-12 focus:outline-none'
        }
      >
        <Suspense fallback={<Skeleton page />}>{children}</Suspense>
      </main>
      <Footer motion={motion} setMotion={setMotion} />
    </div>
  );
}
