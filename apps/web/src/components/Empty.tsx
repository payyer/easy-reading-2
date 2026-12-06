import { type ReactNode } from 'react';
import { MascotBubble } from './MascotBubble';
export function Empty({
  title = 'Sách đang chờ lên kệ.',
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="group-data-[layout=reader]/route:max-w-page group-data-[layout=reader]/route:mx-auto group-data-[layout=reader]/route:px-page-gutter grid justify-items-center text-center py-12 gap-6">
      <MascotBubble mood="confused">
        <h2>{title}</h2>
      </MascotBubble>
      {children}
    </div>
  );
}
