import { type ReactNode } from 'react';
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="group/badge inline-block border-2 border-ink bg-paper-sunk text-ink text-ui-sm font-extrabold tracking-label px-[0.7rem] py-[0.3rem]">
      {children}
    </span>
  );
}
