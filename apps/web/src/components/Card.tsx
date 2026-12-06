import type { HTMLAttributes } from 'react';
const tones = {
  paper: 'bg-paper',
  sunk: 'bg-paper-sunk',
  sun: 'bg-sun',
} as const;
export function Card({
  className = '',
  pixel = false,
  padding = 'default',
  tone = 'paper',
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  pixel?: boolean;
  padding?: 'default' | 'none';
  tone?: keyof typeof tones;
}) {
  return (
    <div
      className={[
        'text-ink',
        tones[tone],
        padding === 'none' ? 'p-0' : 'p-6',
        pixel ? 'pixel-frame' : 'border-2 border-outline',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
