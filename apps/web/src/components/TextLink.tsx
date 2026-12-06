import type { ComponentProps } from 'react';
import { Link } from 'react-router-dom';
export const textLinkClasses =
  'group/text-link underline underline-offset-4 font-bold text-leaf-ink';
export function TextLink({
  className = '',
  ...props
}: ComponentProps<typeof Link>) {
  return <Link className={`${textLinkClasses} ${className}`} {...props} />;
}
export function ExternalTextLink({
  className = '',
  ...props
}: ComponentProps<'a'>) {
  return <a className={`${textLinkClasses} ${className}`} {...props} />;
}
