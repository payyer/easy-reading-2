import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Button, Cover, Failure, Modal } from './components';
import { ApiError } from './api';
import NotFound from './pages/NotFound';
const book = {
  slug: 'alice',
  title: 'Alice',
  author: 'Lewis Carroll',
  genre: 'Fantasy',
  description: '',
  publishedYear: 1865,
  coverUrl: 'https://example.test/broken.jpg',
  gutenbergId: 11,
};
describe('shared UI', () => {
  it('disables a button', () => {
    const click = vi.fn();
    render(
      <Button disabled onClick={click}>
        Next
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(click).not.toHaveBeenCalled();
  });
  it('keeps a cover fallback after image failure', () => {
    render(<Cover book={book} />);
    const img = screen.getByRole('img');
    fireEvent.error(img);
    expect(img.hasAttribute('hidden')).toBe(true);
    expect(screen.getByText('Alice').textContent).toBe('Alice');
  });
  it('distinguishes rate limits and retries', () => {
    const retry = vi.fn();
    render(
      <MemoryRouter>
        <Failure
          error={new ApiError(429, 'RATE_LIMITED', 'Rate limited')}
          retry={retry}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/wait a minute/).textContent).toContain(
      'wait a minute',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });
  it('renders a useful 404', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'wandered off',
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe('/books');
  });
  it('labels the modal and restores focus', async () => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.removeAttribute('open');
      },
    });
    const close = vi.fn();
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const { unmount } = render(
      <Modal title="Reading help" onClose={close}>
        <p>Choose your size.</p>
      </Modal>,
    );
    expect(
      screen.getByRole('dialog', { name: 'Reading help' }).hasAttribute('open'),
    ).toBe(true);
    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { bubbles: true, cancelable: true }),
    );
    expect(close).toHaveBeenCalledOnce();
    unmount();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    trigger.remove();
  });
});
