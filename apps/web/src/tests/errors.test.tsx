import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Message } from '@/features/admin/components/Message';
import { ApiError, errorText } from '@/lib/errors';

const limited = new ApiError(429, 'RATE_LIMITED', 'Too many requests');

describe('errorText', () => {
  it('uses one generic sentence for any rate-limited request', () => {
    expect(errorText(limited)).toBe('Bạn chờ một phút rồi thử lại nhé.');
  });
  it('lets one action word its own rate-limit message', () => {
    expect(errorText(limited, { rateLimited: 'Quá giới hạn AI.' })).toBe(
      'Quá giới hạn AI.',
    );
  });
  it('keeps the server message for other errors and falls back for unknown', () => {
    expect(errorText(new ApiError(500, 'X', 'Hỏng rồi'))).toBe('Hỏng rồi');
    expect(errorText('boom')).toBe('Có lỗi xảy ra.');
  });
});

describe('admin Message', () => {
  it('does not mention AI for a rate limit unless the caller says so', () => {
    const { rerender } = render(<Message error={limited} />);
    expect(screen.getByRole('alert').textContent).not.toContain('AI');
    rerender(<Message error={limited} rateLimited="Vượt giới hạn AI." />);
    expect(screen.getByRole('alert').textContent).toBe('Vượt giới hạn AI.');
  });
  it('renders nothing without an error', () => {
    const { container } = render(<Message error={null} />);
    expect(container.firstChild).toBeNull();
  });
});
