import { type ReactNode } from 'react';
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 [&_span]:font-bold gap-4">
      <span>{label}</span>
      {children}
    </label>
  );
}
