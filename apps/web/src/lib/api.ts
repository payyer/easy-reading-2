import { errorResponseSchema } from '@easyreading/shared';
import type { z } from 'zod';
import { ApiError } from './errors';
import { refreshSession, sessionGeneration, useSession } from './session';
export { ApiError } from './errors';

function isAbortError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'AbortError'
  );
}
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  init: RequestInit = {},
): Promise<T> {
  const epoch = sessionGeneration();
  const privateRequest = path.startsWith('/me') || path.startsWith('/admin');
  const send = () => {
    const token = useSession.getState().accessToken;
    return fetch(`/api${path}`, {
      ...init,
      signal,
      ...(privateRequest || token ? { credentials: 'include' as const } : {}),
      ...(privateRequest || token || init.body
        ? {
            headers: {
              'Content-Type': 'application/json',
              ...init.headers,
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          }
        : {}),
    });
  };
  let response: Response;
  const originalToken = useSession.getState().accessToken;
  try {
    response = await send();
    if (response.status === 401 && privateRequest) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (
        (originalToken !== useSession.getState().accessToken &&
          !!useSession.getState().accessToken) ||
        (await refreshSession())
      ) {
        if (epoch !== sessionGeneration())
          throw new DOMException('Session changed', 'AbortError');
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        response = await send();
      } else
        throw new ApiError(
          401,
          'UNAUTHORIZED',
          'Bạn đăng nhập để tiếp tục nhé',
        );
    }
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Chưa kết nối được kệ sách. Bạn kiểm tra mạng rồi thử lại nhé.',
    );
  }
  if (privateRequest && epoch !== sessionGeneration())
    throw new DOMException('Session changed', 'AbortError');
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Chưa đọc được dữ liệu. Bạn thử lại nhé.',
    );
  }
  if (!response.ok) {
    const parsed = errorResponseSchema.safeParse(body);
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.error.code : 'INVALID_RESPONSE',
      parsed.success
        ? parsed.data.error.message
        : 'Kệ sách gặp lỗi. Bạn thử lại nhé.',
    );
  }
  const parsed = schema.safeParse(body);
  if (privateRequest && epoch !== sessionGeneration())
    throw new DOMException('Session changed', 'AbortError');
  if (!parsed.success)
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Dữ liệu chưa đầy đủ. Bạn thử lại nhé.',
    );
  return parsed.data;
}
