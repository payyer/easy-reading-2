import { type ButtonHTMLAttributes } from 'react';
const chipClasses = [
  'pixel-frame pixel-depth-0.5 pixel-border-2 inline-flex items-center min-h-8 font-pixel-vi text-xl leading-5 text-ink bg-paper',
  'cursor-pointer transition-transform duration-step ease-pixel hover:-translate-0.5 hover:pixel-depth-1',
  'aria-pressed:bg-ink aria-pressed:text-bg aria-pressed:pixel-depth-0',
  'aria-pressed:translate-0.5 focus-visible:outline-2 focus-visible:outline-dashed focus-visible:outline-ink focus-visible:outline-offset-6',
  'motion-reduce:hover:translate-none motion-reduce:aria-pressed:hover:translate-none px-3 py-0 gap-1.5',
].join(' ');

export function FilterChip({
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`${chipClasses} ${className}`}
      {...props}
    />
  );
}
