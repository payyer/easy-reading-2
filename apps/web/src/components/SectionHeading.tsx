import type { HTMLAttributes } from 'react';
const sizes = {
  landing:
    'mt-2 mb-0 text-section leading-11 font-normal compact:text-heading-sm compact:leading-8.5 mx-0',
  ui: 'font-pixel-vi font-normal tracking-normal text-title leading-8',
} as const;
export function SectionHeading({
  size = 'landing',
  className = '',
  ...props
}: HTMLAttributes<HTMLHeadingElement> & { size?: keyof typeof sizes }) {
  return <h2 className={`${sizes[size]} ${className}`} {...props} />;
}
export function SectionKicker({
  className = '',
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={`font-art-vi text-ui-sm font-bold tracking-kicker text-ink-muted m-0 ${className}`}
      {...props}
    />
  );
}
