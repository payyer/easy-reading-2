/** Pixel chrome is shared by native buttons, router links and anchors. */
const chrome = [
  'game-cursor pixel-frame pixel-bevel items-center bg-(--er-fill)',
  'font-pixel-vi cursor-pointer select-none transition-transform duration-step ease-pixel',
  'actionable:hover:pixel-depth-2 actionable:hover:-translate-1',
  'actionable:hover:before:animate-er-blink actionable:hover:after:animate-er-twinkle',
  'actionable:active:pixel-depth-0 actionable:active:translate-1 actionable:active:bg-size-[100%_0]',
  'focus-visible:outline-3 focus-visible:outline-dashed focus-visible:outline-ink focus-visible:outline-offset-10',
  'disabled:[--er-fill:var(--paper-sunk)] disabled:[--er-bevel:var(--paper-sunk)]',
  'disabled:pixel-depth-0 disabled:text-ink-muted disabled:cursor-not-allowed',
  'motion-reduce:transition-none motion-reduce:hover:before:animate-none',
  'motion-reduce:hover:before:opacity-100 motion-reduce:hover:after:animate-none',
  'motion-reduce:hover:after:opacity-100 motion-reduce:hover:translate-none motion-reduce:active:translate-none',
].join(' ');
const paperTone = '[--er-fill:var(--paper)] [--er-bevel:var(--paper-sunk)]';
const variants = {
  default: paperTone + 'text-ink',
  danger: paperTone + 'text-danger',
  primary:
    '[--er-fill:var(--leaf)] [--er-bevel:var(--leaf-shade)] text-on-color',
  secondary: '[--er-fill:var(--sun)] [--er-bevel:var(--spark)] text-on-color',
} as const;
const layout = 'inline-flex justify-center gap-2 handheld:max-w-full';
const sizes = {
  md: 'min-h-12 px-6 py-2 text-button leading-7',
  sm: 'min-h-9 px-4 py-1 text-ui leading-6',
  icon: 'min-h-9 w-9 p-0 text-ui leading-6',
} as const;
export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;
export function buttonClasses({
  variant = 'default',
  size = 'md',
  className = '',
}: {
  variant?: ButtonVariant;
  /** null lets a feature supply geometry while retaining shared chrome. */
  size?: ButtonSize | null;
  className?: string;
} = {}) {
  return [
    chrome,
    variants[variant],
    size && layout,
    size && sizes[size],
    className,
  ]
    .filter(Boolean)
    .join(' ');
}
