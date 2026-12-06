import {
  errorResponseSchema,
  sessionResponseSchema,
} from '@easyreading/shared';
import { ApiError } from '@/lib/errors';

async function exchange(path: string, body?: unknown) {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Chưa kết nối được kệ sách. Bạn thử lại nhé.',
    );
  }
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'Chưa đọc được dữ liệu. Bạn thử lại nhé.',
    );
  }
  if (!response.ok) {
    const parsed = errorResponseSchema.safeParse(value);
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.error.code : 'INVALID_RESPONSE',
      parsed.success
        ? parsed.data.error.message
        : 'Chưa cập nhật được phiên của bạn',
    );
  }
  return value;
}
export const postRefresh = async () =>
  sessionResponseSchema.parse(await exchange('refresh'));
export const postGoogleLogin = async (credential: string) =>
  sessionResponseSchema.parse(await exchange('google', { credential }));
export const postLogout = async () => {
  await exchange('logout');
};
