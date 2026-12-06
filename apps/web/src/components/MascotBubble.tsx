import { type ReactNode } from 'react';
import { Mascot } from './Mascot';

const bubbleGroupClasses = [
  "max-w-85 pixel-frame pixel-depth-0 relative bg-paper text-ink font-pixel-vi text-ui leading-6 after:content-[''] after:absolute",
  'after:-left-3.75 after:bottom-3 after:w-3 after:h-3 after:bg-outline',
  'after:[clip-path:polygon(_100%_0,_100%_100%,_0_100%,_0_66%,_33%_66%,_33%_33%,_66%_33%,_66%_0_)] in-[[role=alert]]:not-italic',
  'in-[[role=alert]]:font-normal in-[[role=alert]]:text-base in-[[role=alert]]:leading-body in-[[role=alert]]:font-sans px-4 py-3',
].join(' ');

export function MascotBubble({
  children,
  mood = 'happy',
}: {
  children: ReactNode;
  mood?: 'happy' | 'confused' | 'surprised';
}) {
  return (
    <div className="flex items-end max-w-140 [&_h2]:text-[length:inherit] [&_h2]:leading-inherit [&_h2]:font-normal [&_h2]:not-italic handheld:flex-col handheld:items-center gap-6">
      <Mascot mood={mood} className="flex-none" />
      <div className={bubbleGroupClasses}>{children}</div>
    </div>
  );
}
