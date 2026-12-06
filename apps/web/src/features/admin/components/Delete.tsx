import { Button } from '@/components/Button';
import { useWrite } from '@/features/admin/hooks/useWrite';
import { Message } from './Message';
export function Delete({
  path,
  label,
  onDeleted,
  disabled = false,
}: {
  path: string;
  label: string;
  onDeleted?: () => void;
  disabled?: boolean;
}) {
  const mutation = useWrite();
  return (
    <>
      <Button
        disabled={mutation.isPending || disabled}
        onClick={() => {
          if (
            window.confirm(
              'Xóa ' + label + '? Nội dung liên quan cũng sẽ bị xóa.',
            )
          )
            mutation.mutate(
              { path, method: 'DELETE' },
              { onSuccess: onDeleted },
            );
        }}
      >
        Xóa {label}
      </Button>
      <Message error={mutation.error} />
    </>
  );
}
