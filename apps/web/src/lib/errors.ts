export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const isRateLimited = (error: unknown) =>
  error instanceof ApiError && error.status === 429;

export const rateLimitedText = 'Bạn chờ một phút rồi thử lại nhé.';

// Nội dung lỗi dùng chung cho mọi nơi hiển thị lỗi (Failure, Message...).
// `rateLimited` cho phép một thao tác riêng (ví dụ tạo lại bằng AI) nói rõ hơn.
export function errorText(
  error: unknown,
  options: { rateLimited?: string } = {},
) {
  if (isRateLimited(error)) return options.rateLimited ?? rateLimitedText;
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.';
}
