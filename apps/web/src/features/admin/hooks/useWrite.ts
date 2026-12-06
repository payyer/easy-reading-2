import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminMutation } from '@/features/admin/api';
export function useWrite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: string;
      body?: unknown;
    }) => adminMutation(path, method, body),
    onSuccess: async () => {
      await client.invalidateQueries();
    },
  });
}
