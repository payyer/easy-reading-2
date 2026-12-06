import type { ComponentProps } from 'react';
const base =
  'block min-h-11 w-full min-w-0 border-2 border-ink bg-paper text-ink p-[0.6rem]';
export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input className={`${base} ${className}`} {...props} />;
}
export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select className={`${base} ${className}`} {...props} />;
}
export function Textarea({
  className = '',
  ...props
}: ComponentProps<'textarea'>) {
  return <textarea className={`${base} ${className}`} {...props} />;
}
