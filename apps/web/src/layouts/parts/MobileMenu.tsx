import { AccountLinks } from './AccountLinks';
import { NavigationLinks } from './NavigationLinks';

const menuClasses = [
  'hidden compact:[&:not([hidden])]:flex compact:[&:not([hidden])]:absolute compact:[&:not([hidden])]:top-full compact:[&:not([hidden])]:left-0',
  'compact:[&:not([hidden])]:right-0 compact:[&:not([hidden])]:flex-col compact:[&:not([hidden])]:bg-bg',
  'compact:[&:not([hidden])]:shadow-header compact:[&_a]:min-h-11 compact:[&_a]:flex compact:[&_a]:items-center compact:[&:not([hidden])]:px-6',
  'compact:[&:not([hidden])]:py-4 compact:[&:not([hidden])]:gap-2',
].join(' ');

export function MobileMenu({
  open,
  close,
}: {
  open: boolean;
  close: () => void;
}) {
  return (
    <nav
      id="landing-menu"
      className={menuClasses}
      aria-label="Menu di động"
      hidden={!open}
      onClick={close}
    >
      <NavigationLinks />
      <AccountLinks mobile />
    </nav>
  );
}
