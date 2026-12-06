import { errorText } from '@/lib/errors';
export function Message({
  error,
  rateLimited,
}: {
  error: unknown;
  rateLimited?: string;
}) {
  return error ? (
    <p role="alert" className="text-danger">
      {errorText(error, { rateLimited })}
    </p>
  ) : null;
}
