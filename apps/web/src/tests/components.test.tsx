import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BookCard } from '@/components/BookCard';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Cover } from '@/components/Cover';
import { Failure } from '@/components/Failure';
import { LevelBadge } from '@/components/LevelBadge';
import { Mascot } from '@/components/Mascot';
import { Modal } from '@/components/Modal';
import { PixelProgress } from '@/components/PixelProgress';
import NotFound from '@/features/not-found/pages/NotFound/NotFound';
import { ApiError } from '@/lib/api';
import { usePreferences } from '@/lib/preferences';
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
    const { container } = render(<Cover book={book} />);
    const img = screen.getByRole('img');
    fireEvent.error(img);
    expect(img.hasAttribute('hidden')).toBe(true);
    expect(container.querySelector('svg[viewBox="0 0 6 6"] rect')).toBeTruthy();
    expect(container.querySelector('[data-slot="cover-spine"]')).toBeTruthy();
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
    expect(screen.getByText(/chờ một phút/).textContent).toContain(
      'chờ một phút',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(retry).toHaveBeenCalledOnce();
  });
  it('renders a useful 404', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'đi lạc',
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
      <Modal title="Gợi ý đọc" onClose={close}>
        <p>Choose your size.</p>
      </Modal>,
    );
    expect(
      screen.getByRole('dialog', { name: 'Gợi ý đọc' }).hasAttribute('open'),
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

it.each([
  ['BEGINNER', 'Mầm', 1],
  ['INTERMEDIATE', 'Sâu', 2],
  ['ADVANCED', 'Bướm', 3],
] as const)('labels %s and always displays its pips', (level, name, pips) => {
  const { container } = render(<LevelBadge level={level} />);
  expect(screen.getByLabelText(`Level ${pips} · ${name}`).textContent).toBe(
    `Level ${pips}`,
  );
  expect(container.querySelectorAll('span[aria-hidden] > i')).toHaveLength(3);
  expect(container.querySelectorAll('i[data-empty]')).toHaveLength(3 - pips);
});
it('gives Mọt a Vietnamese accessible name for each mood', () => {
  const { rerender } = render(<Mascot />);
  expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Mọt');
  for (const mood of ['confused', 'surprised'] as const) {
    rerender(<Mascot mood={mood} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'Mọt, chú sâu mọt sách',
    );
  }
});
it('ignores obsolete theme data while restoring the font size', async () => {
  localStorage.setItem(
    'easyreading-reader',
    JSON.stringify({ state: { theme: 'dark', fontSize: 22 }, version: 0 }),
  );
  await usePreferences.persist.rehydrate();
  expect(usePreferences.getState().fontSize).toBe(22);
  expect(usePreferences.getState()).not.toHaveProperty('theme');
  expect(usePreferences.getState()).not.toHaveProperty('setTheme');
  usePreferences.getState().setFontSize(20);
  expect(JSON.parse(localStorage.getItem('easyreading-reader')!).state).toEqual(
    { fontSize: 20 },
  );
});
it('exposes bounded progress and a visible count', () => {
  render(<PixelProgress value={3} max={8} label="Chương" />);
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '3',
  );
  expect(screen.getByRole('progressbar').getAttribute('aria-valuemax')).toBe(
    '8',
  );
  expect(screen.getByText('Chương: 3/8')).toBeTruthy();
});

it('renders a book card as one link with only real metadata and no invented level or progress', () => {
  const { container, rerender } = render(
    <MemoryRouter>
      <BookCard book={{ ...book, description: 'An English adventure.' }} />
    </MemoryRouter>,
  );
  const link = screen.getByRole('link');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(link.getAttribute('href')).toBe('/books/alice');
  expect(link.classList.contains('pixel-frame')).toBe(true);
  expect(container.querySelector('h3')?.textContent).toBe('Alice');
  expect(container.querySelector('p[lang=en]')?.getAttribute('lang')).toBe(
    'en',
  );
  const meta = container.querySelector('[class~="text-ink-muted"]:last-child')!;
  expect(meta.textContent).toContain('Lewis Carroll');
  expect(meta.textContent).not.toMatch(/phút|từ mới|words|min/);
  expect(
    container.querySelector('[data-slot="level-badge"], button'),
  ).toBeNull();
  expect(screen.queryByRole('progressbar')).toBeNull();
  rerender(
    <MemoryRouter>
      <BookCard
        book={book}
        level="INTERMEDIATE"
        progress={{ value: 2, max: 6 }}
      />
    </MemoryRouter>,
  );
  expect(
    container.querySelector(
      '[data-slot="book-cover"] > [data-slot="level-badge"]',
    )?.textContent,
  ).toBe('Level 2');
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '2',
  );
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
it('uses plain panels by default and opts into the pixel frame explicitly', () => {
  const { container, rerender } = render(<Card>Panel</Card>);
  expect(container.firstElementChild?.classList.contains('pixel-frame')).toBe(
    false,
  );
  rerender(<Card pixel>Panel</Card>);
  expect(container.firstElementChild?.classList.contains('pixel-frame')).toBe(
    true,
  );
});
