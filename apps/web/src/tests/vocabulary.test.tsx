import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { DictionaryPopup } from '@/features/reader/pages/Reader/partials/DictionaryPopup';
import Vocabulary from '@/features/vocabulary/pages/Vocabulary/Vocabulary';
import { useSession } from '@/lib/session';
const user = {
  id: 'one',
  email: 'one@example.com',
  displayName: 'One',
  role: 'USER' as const,
  preferredLevel: 'BEGINNER' as const,
};
const chapterId = 'c' + 'a'.repeat(24);
function setup(node: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSession.setState({ user: null, accessToken: null, status: 'ready' });
});
it('shows lookup immediately, saves context through the session helper and prompts guests', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: vi.fn(),
  });
  useSession.setState({ user, accessToken: 'token', status: 'ready' });
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('https:'))
      return Response.json([
        { meanings: [{ definitions: [{ definition: 'a small animal' }] }] },
      ]);
    return Response.json({
      data: { ...JSON.parse(String(init?.body)), mastered: false },
    });
  });
  vi.stubGlobal('fetch', fetcher);
  const view = setup(
    <DictionaryPopup
      word="kitten"
      context="The kitten sleeps."
      chapterId={chapterId}
      close={() => {}}
    />,
  );
  expect(screen.getByRole('status').textContent).toContain('Đang tra từ');
  await screen.findByText('a small animal');
  expect(screen.getByText('Chưa có phiên âm.')).not.toBeNull();
  fireEvent.click(screen.getByText('Thêm vào sổ'));
  await waitFor(() =>
    expect(view.client.getMutationCache().getAll()[0]?.state.status).not.toBe(
      'pending',
    ),
  );
  expect(view.client.getMutationCache().getAll()[0]?.state.error).toBeNull();
  await screen.findByText('Đã lưu từ.');
  const call = fetcher.mock.calls.find((c) => c[0] === '/api/me/words')!;
  expect(call[1]?.headers).toMatchObject({ Authorization: 'Bearer token' });
  expect(JSON.parse(String(call[1]?.body))).toMatchObject({
    word: 'kitten',
    contextSentence: 'The kitten sleeps.',
    chapterId,
  });
  act(() => useSession.setState({ user: null, accessToken: null }));
  expect(
    screen.getByText('Đăng nhập để lưu từ').getAttribute('href'),
  ).toContain('/login?returnTo=');
  view.unmount();
  vi.restoreAllMocks();
});
it.each(['missing', 'error', 'success'])(
  'pronounces while loading and after lookup %s, stopping on word change and close',
  async (outcome) => {
    class Utterance {
      lang = '';
      onerror?: () => void;
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    const speech = { speak: vi.fn(), resume: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal('speechSynthesis', speech);
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        () =>
          new Promise<Response>((done) => {
            resolve = done;
          }),
      ),
    );
    const close = vi.fn();
    const popup = (word: string) => (
      <DictionaryPopup
        word={word}
        context="Example."
        chapterId={chapterId}
        close={close}
      />
    );
    const client = new QueryClient();
    const node = (word: string) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{popup(word)}</MemoryRouter>
      </QueryClientProvider>
    );
    const view = render(node(`loading-${outcome}`));
    fireEvent.click(screen.getByRole('button', { name: 'Nghe phát âm' }));
    expect(speech.speak.mock.calls[0]![0]).toMatchObject({
      text: `loading-${outcome}`,
      lang: 'en-US',
    });
    expect(screen.getByText('Đang tra từ…')).not.toBeNull();
    await act(async () =>
      resolve(
        outcome === 'success'
          ? Response.json([
              {
                meanings: [
                  { definitions: [{ definition: 'no audio definition' }] },
                ],
              },
            ])
          : new Response('{}', { status: outcome === 'missing' ? 404 : 503 }),
      ),
    );
    if (outcome === 'missing')
      expect(screen.getByText('Chưa tìm thấy từ này.')).not.toBeNull();
    if (outcome === 'error')
      expect(screen.getByText(/Không thể tra từ/)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nghe phát âm' }));
    expect(speech.speak).toHaveBeenCalledTimes(2);
    const stale = speech.speak.mock.calls[1]![0] as Utterance;
    const before = speech.cancel.mock.calls.length;
    view.rerender(node(`changed-${outcome}`));
    expect(speech.cancel.mock.calls.length).toBeGreaterThan(before);
    act(() => stale.onerror?.());
    expect(screen.queryByText(/Chưa phát được âm thanh/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nghe phát âm' }));
    const cancellations = speech.cancel.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(close).toHaveBeenCalledOnce();
    expect(speech.cancel.mock.calls.length).toBeGreaterThan(cancellations);
    view.unmount();
  },
);
it('snapshots all pages for review so mastery refetch cannot skip cards; persists false and deletes', async () => {
  useSession.setState({ user, accessToken: 'token', status: 'ready' });
  let rows = [
    {
      word: 'apple',
      definition: 'fruit',
      contextSentence: 'An apple.',
      chapterId: null,
      mastered: false,
    },
    {
      word: 'book',
      definition: 'reading',
      contextSentence: 'A book.',
      chapterId,
      mastered: false,
    },
  ];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      const word = url.split('/').at(-1)!;
      rows = rows.map((r) =>
        r.word === word ? { ...r, ...JSON.parse(String(init.body)) } : r,
      );
      return Response.json({ data: rows.find((r) => r.word === word) });
    }
    if (init?.method === 'DELETE') {
      rows = rows.filter((r) => r.word !== url.split('/').at(-1));
      return Response.json({ data: { ok: true } });
    }
    return Response.json({
      data: url.includes('?after=') ? [rows[1]] : [rows[0]],
      next: url.includes('?after=') ? null : 'apple',
    });
  });
  vi.stubGlobal('fetch', fetcher);
  setup(<Vocabulary />);
  await screen.findByRole('heading', { name: 'apple' });
  fireEvent.click(screen.getByText('Bắt đầu ôn tập'));
  const review = await screen.findByRole('region', { name: 'Ôn tập' });
  expect(within(review).getByText('apple')).not.toBeNull();
  fireEvent.click(within(review).getByText('Lật thẻ'));
  fireEvent.click(within(review).getByText('Đã nhớ'));
  await waitFor(() => expect(within(review).getByText('book')).not.toBeNull());
  expect(within(review).getByText('Tiến độ ôn tập: 1/2')).not.toBeNull();
  fireEvent.click(within(review).getByText('Lật thẻ'));
  fireEvent.click(within(review).getByText('Chưa nhớ'));
  await within(review).findByText('Đã hoàn thành lượt ôn tập!');
  expect(rows.map((r) => r.mastered)).toEqual([true, false]);
  fireEvent.click(screen.getByText('Kết thúc'));
  fireEvent.click(screen.getByLabelText('Chỉ từ chưa thuộc'));
  await screen.findByText('Xóa apple');
  fireEvent.click(screen.getByText('Xóa apple'));
  await waitFor(() => expect(rows.some((r) => r.word === 'apple')).toBe(false));
});
it('shows vocabulary loading, retryable error and empty state', async () => {
  useSession.setState({ user, accessToken: 'token', status: 'ready' });
  let resolve!: (response: Response) => void;
  const fetcher = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValueOnce(Response.json({ data: [], next: null }));
  vi.stubGlobal('fetch', fetcher);
  const view = setup(<Vocabulary />);
  expect(screen.getByRole('status')).not.toBeNull();
  await act(async () =>
    resolve(
      Response.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Chưa sẵn sàng' } },
        { status: 500 },
      ),
    ),
  );
  await screen.findByText('Chưa tải được từ vựng. Vui lòng thử lại.');
  fireEvent.click(screen.getByText('Thử lại'));
  await screen.findByText('Chưa có từ vựng.');
  view.unmount();
});
