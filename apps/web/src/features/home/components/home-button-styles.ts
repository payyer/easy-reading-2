import { buttonClasses, type ButtonVariant } from '@/components/button-styles';
const layout =
  'inline-flex justify-normal gap-2.5 leading-7 handheld:max-w-full bg-none no-underline group-data-[motion=off]/motion:hover:before:opacity-100';
const geometry = {
  standard: 'min-h-13 px-6.5 py-2 text-ui-lg',
  icon: [
    'min-h-10 px-2.5 py-0 text-ui-lg',
    'compact:min-h-11 compact:w-11 compact:justify-center compact:px-0',
  ].join(' '),
  save: [
    'min-h-11 px-6.5 py-2 text-2xl leading-inherit',
    'compact:mt-3 compact:min-h-12 compact:w-full compact:justify-center',
  ].join(' '),
} as const;
export function homeButtonClasses({
  variant = 'default',
  kind = 'standard',
  className = '',
}: {
  variant?: ButtonVariant;
  kind?: keyof typeof geometry;
  className?: string;
} = {}) {
  return buttonClasses({
    variant,
    size: null,
    className: [layout, geometry[kind], className].filter(Boolean).join(' '),
  });
}
