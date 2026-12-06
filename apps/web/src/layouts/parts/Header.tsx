import { paths } from '@/lib/paths';
import { menuButtonClasses } from './header-button-styles';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PixelArt } from '@/components/pixel-art/PixelArt';
import { AccountLinks } from './AccountLinks';
import { MobileMenu } from './MobileMenu';
import { NavigationLinks } from './NavigationLinks';

const headerClasses = [
  'font-pixel-vi text-ui leading-6 [&_a]:text-inherit **:focus-visible:outline-3 **:focus-visible:outline-dashed',
  '**:focus-visible:outline-offset-8 compact:sticky compact:top-0 compact:z-5 relative z-3 bg-bg shadow-header',
].join(' ');

export function Header() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuRef.current?.focus();
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [menuOpen]);
  return (
    <header className={headerClasses}>
      <div className="compact:flex-nowrap max-w-310 flex items-center flex-wrap compact:px-4 compact:py-2 compact:gap-2.5 px-8 py-3 mx-auto my-0 gap-6">
        <Link
          to={paths.home}
          className="compact:min-w-0 flex items-center no-underline text-ink compact:flex-1 compact:gap-2 gap-2.5"
          onClick={(event) => {
            if (
              pathname === paths.home &&
              !event.defaultPrevented &&
              event.button === 0 &&
              !event.metaKey &&
              !event.altKey &&
              !event.ctrlKey &&
              !event.shiftKey
            ) {
              window.scrollTo({ top: 0, behavior: 'instant' });
            }
          }}
        >
          <img
            src="/mascot/mot-reading-clear.png"
            alt=""
            width="46"
            height="57"
            className="render-pixelated compact:w-8 compact:h-10"
          />
          <span className="font-art-pixel text-button leading-7.5 font-bold compact:text-ui-md compact:leading-6.5">
            EasyReading
          </span>
        </Link>
        <nav
          className="compact:hidden flex ml-6 flex-1 gap-7"
          aria-label="Chính"
        >
          <NavigationLinks desktop />
        </nav>
        <div className="flex items-center ml-auto compact:ml-0 gap-7">
          <AccountLinks />
        </div>
        <button
          ref={menuRef}
          className={menuButtonClasses}
          aria-label="Mở menu"
          aria-expanded={menuOpen}
          aria-controls="landing-menu"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <PixelArt name="menu" width="18" height="18" />
        </button>
      </div>
      <MobileMenu open={menuOpen} close={() => setMenuOpen(false)} />
    </header>
  );
}
