import type { Level } from '@easyreading/shared';
import { levelNames } from '@/lib/labels';
import { levelNumber } from './level-number';
const levelColors = {
  BEGINNER: 'bg-level-1',
  INTERMEDIATE: 'bg-level-2',
  ADVANCED: 'bg-level-3',
} as const;
export function LevelBadge({
  level,
  className = '',
}: {
  level: Level;
  className?: string;
}) {
  return (
    <span
      className={`pixel-depth-0.5 pixel-border-2 inline-flex items-center font-pixel text-caption leading-4.5 font-bold tracking-badge uppercase text-on-color whitespace-nowrap px-2 py-0.5 gap-1.5 ${levelColors[level]} pixel-frame ${className}`}
      data-slot="level-badge"
      lang="en"
      aria-label={`Level ${levelNumber[level]} · ${levelNames[level]}`}
      title={`Level ${levelNumber[level]} · ${levelNames[level]}`}
    >
      <span className="inline-flex gap-0.5" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <i
            key={i}
            className="w-1 h-2 bg-on-color data-empty:bg-transparent data-empty:shadow-empty-pip"
            data-empty={i >= levelNumber[level] || undefined}
          />
        ))}
      </span>
      Level {levelNumber[level]}
    </span>
  );
}
