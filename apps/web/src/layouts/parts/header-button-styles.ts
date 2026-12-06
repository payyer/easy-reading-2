import { buttonClasses } from '@/components/button-styles';
export const accountButtonClasses = buttonClasses({
  variant: 'primary',
  size: null,
  className: [
    'inline-flex justify-center gap-2 min-h-11 px-4.5 py-1.5 text-2xl leading-7',
    'bg-none no-underline handheld:max-w-full compact:text-ui compact:px-3.5 compact:py-1',
  ].join(' '),
});
export const menuButtonClasses = buttonClasses({
  size: null,
  className: [
    'hidden justify-center gap-2 min-h-12 px-6 py-2 text-button leading-7 handheld:max-w-full',
    'compact:flex compact:min-h-11 compact:w-11 compact:flex-none compact:p-0',
  ].join(' '),
});
