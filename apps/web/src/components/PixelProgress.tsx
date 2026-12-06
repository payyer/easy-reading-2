export function PixelProgress({
  value,
  max = 100,
  label = 'Tiến độ đọc',
}: {
  value: number;
  max?: number;
  label?: string;
}) {
  const total = Math.max(1, max);
  const current = Math.min(total, Math.max(0, value));
  return (
    <div className="grid min-w-25 gap-3">
      <span className="font-pixel-vi text-ui-sm leading-5">
        {label}: {Math.round(current)}/{total}
      </span>
      <div
        className="pixel-frame pixel-depth-0 pixel-border-2 flex bg-paper-sunk p-0.5 gap-0.5"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuenow={current}
        aria-valuemax={total}
      >
        {Array.from({ length: Math.min(total, 20) }, (_, i) => (
          <i
            key={i}
            className="flex-1 h-3 bg-transparent data-filled:bg-leaf data-filled:shadow-progress"
            data-filled={
              (i + 1) / Math.min(total, 20) <= current / total || undefined
            }
          />
        ))}
      </div>
    </div>
  );
}
