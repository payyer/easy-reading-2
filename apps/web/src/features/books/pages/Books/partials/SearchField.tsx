import { type InputHTMLAttributes } from 'react';
import { Icon } from '@/components/icons/Icon';
export function SearchField({
  frameClassName = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { frameClassName?: string }) {
  return (
    <label
      className={`pixel-frame flex items-center min-h-12 bg-paper text-ink-muted pixel-depth-0 focus-within:pixel-depth-1 focus-within:text-ink px-3 py-0 gap-2 ${frameClassName}`}
    >
      <Icon name="search" />
      <input
        className="min-w-0 flex-1 border-0 bg-transparent p-0 outline-none font-pixel-vi text-ui leading-6 text-ink placeholder:text-ink-muted"
        type="search"
        aria-label="Tìm sách, tác giả"
        placeholder="Tìm sách, tác giả…"
        {...props}
      />
    </label>
  );
}
