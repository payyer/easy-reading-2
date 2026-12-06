import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';
export function Modal({
  title,
  onClose,
  children,
  closeLabel = 'Đã hiểu',
  className = '',
  header,
  variant = 'default',
}: {
  variant?: 'default' | 'popover';
  header?: (titleId: string) => ReactNode;
  title: string;
  className?: string;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={[
        'bg-paper text-ink max-w-dialog m-auto backdrop:bg-overlay',
        variant === 'popover'
          ? 'pixel-frame open:flex open:max-w-dialog-edge'
          : 'border-2 border-outline p-6',
        className,
      ].join(' ')}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {header ? header(titleId) : <h2 id={titleId}>{title}</h2>}
      {children}
      <Button className="self-start mt-4" autoFocus onClick={onClose}>
        {closeLabel}
      </Button>
    </dialog>
  );
}
