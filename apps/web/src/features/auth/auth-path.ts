import { paths } from '@/lib/paths';
export function internalReturnPath(value: string | null) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    [...value].some((char) => char.charCodeAt(0) < 32)
  )
    return paths.home;
  const url = new URL(value, window.location.origin);
  return url.origin === window.location.origin && !url.pathname.startsWith('//')
    ? url.pathname + url.search + url.hash
    : paths.home;
}
