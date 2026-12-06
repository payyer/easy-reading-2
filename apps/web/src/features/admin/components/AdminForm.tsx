import type { ComponentProps } from 'react';
export function AdminForm({
  className = '',
  ...props
}: ComponentProps<'form'>) {
  return (
    <form className={['grid min-w-0 gap-4', className].join(' ')} {...props} />
  );
}
export function AdminFieldset({
  className = '',
  ...props
}: ComponentProps<'fieldset'>) {
  return (
    <fieldset
      className={['grid min-w-0 gap-4 border-0 p-0 m-0', className].join(' ')}
      {...props}
    />
  );
}
