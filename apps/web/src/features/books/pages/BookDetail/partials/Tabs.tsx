import type { Level } from '@easyreading/shared';
import { levelNames } from '@/lib/labels';

const tabsPixelFrameClasses = [
  'pixel-frame pixel-depth-0 flex-none pt-2 pb-1 font-pixel-vi text-2xl leading-6.5 bg-paper-sunk text-ink-muted',
  'cursor-pointer inline-flex items-center aria-selected:bg-paper aria-selected:text-ink aria-selected:-translate-y-1 px-4',
  'gap-2',
].join(' ');

const levelColors = {
  BEGINNER: 'bg-level-1',
  INTERMEDIATE: 'bg-level-2',
  ADVANCED: 'bg-level-3',
} as const;
export function Tabs({
  levels,
  value,
  onChange,
}: {
  levels: Level[];
  value?: Level;
  onChange: (level: Level) => void;
}) {
  return (
    <div
      className="flex px-1 pt-1 pb-0 gap-4 -mb-pixel-border overflow-x-auto"
      role="tablist"
      aria-label="Chọn trình độ"
    >
      {levels.map((level, index) => (
        <button
          key={level}
          type="button"
          role="tab"
          className={tabsPixelFrameClasses}
          aria-selected={value === level}
          tabIndex={value === level || (!value && index === 0) ? 0 : -1}
          onClick={() => onChange(level)}
          onKeyDown={(event) => {
            const offset =
              event.key === 'ArrowRight'
                ? 1
                : event.key === 'ArrowLeft'
                  ? -1
                  : 0;
            const next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? levels.length - 1
                  : offset
                    ? (index + offset + levels.length) % levels.length
                    : -1;
            if (next < 0) return;
            event.preventDefault();
            onChange(levels[next]!);
            (
              event.currentTarget.parentElement?.children[next] as HTMLElement
            )?.focus();
          }}
        >
          <i className={`w-2 h-2 ${levelColors[level]}`} aria-hidden="true" />
          {levelNames[level]}
        </button>
      ))}
    </div>
  );
}
