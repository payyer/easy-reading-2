import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';
export const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        count < 1 && error instanceof ApiError && error.status >= 500,
    },
  },
});
