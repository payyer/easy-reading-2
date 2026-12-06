import type { ButtonHTMLAttributes } from 'react';
import {
  buttonClasses,
  type ButtonVariant,
  type ButtonSize,
} from './button-styles';
export function Button({
  className = '',
  variant = 'default',
  size = 'md',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize | null;
}) {
  return (
    <button
      type="button"
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}
