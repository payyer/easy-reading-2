import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ChapterQuiz } from '@/features/reader/pages/Reader/partials/ChapterQuiz';
import { ReadAloud } from '@/features/reader/pages/Reader/partials/ReadAloud';
import { pronounceWord, speechChunks } from '@/lib/speech';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each([false, true])(
  'word pronunciation stops chapter speech (paused: %s) without false errors',
  (paused) => {
    class Utterance {
      lang = '';
      onend?: () => void;
      onerror?: () => void;
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    const speech = {
      speak: vi.fn(),
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
    };
    vi.stubGlobal('speechSynthesis', speech);
    render(<ReadAloud text="Chapter sentence. Next sentence." />);
    fireEvent.click(screen.getByText('Đọc to'));
    const chapter = speech.speak.mock.calls[0]![0] as Utterance;
    if (paused) fireEvent.click(screen.getByText('Tạm dừng'));
    // Browsers may deliver canceled synchronously from cancel().
    speech.cancel.mockImplementation(() => chapter.onerror?.());
    let stop!: () => void;
    act(() => {
      stop = pronounceWord('hello', undefined, vi.fn());
    });
    expect(screen.queryByText('Tiếp tục')).toBeNull();
    expect((screen.getByText('Tạm dừng') as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByText('Dừng') as HTMLButtonElement).disabled).toBe(true);
    expect(speech.resume).toHaveBeenCalled();
    expect(speech.speak.mock.calls.at(-1)![0]).toMatchObject({
      text: 'hello',
      lang: 'en-US',
    });
    act(() => {
      chapter.onend?.();
      chapter.onerror?.();
    });
    expect(speech.speak).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByText('Đọc to'));
    expect(speech.speak.mock.calls.at(-1)![0].text).toBe('Chapter sentence.');
    act(() => stop());
    expect((screen.getByText('Tạm dừng') as HTMLButtonElement).disabled).toBe(
      false,
    );
  },
);
it('splits long speech, pauses, resumes, restarts at new speed and ignores stale callbacks on cancel', () => {
  class Utterance {
    text: string;
    lang = '';
    rate = 1;
    onend?: () => void;
    onerror?: () => void;
    constructor(text: string) {
      this.text = text;
    }
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  const speech = {
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  vi.stubGlobal('speechSynthesis', speech);
  const text = 'Hello world. '.repeat(80);
  expect(speechChunks(text).every((s) => s.length <= 180)).toBe(true);
  const view = render(<ReadAloud text={text} />);
  fireEvent.click(screen.getByText('Đọc to'));
  const old = speech.speak.mock.calls[0]![0] as Utterance;
  fireEvent.click(screen.getByText('Tạm dừng'));
  expect(speech.pause).toHaveBeenCalled();
  fireEvent.click(screen.getByText('Tiếp tục'));
  expect(speech.resume).toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Tốc độ'), {
    target: { value: '1.5' },
  });
  expect(speech.speak.mock.calls.at(-1)![0].rate).toBe(1.5);
  const count = speech.speak.mock.calls.length;
  act(() => old.onend?.());
  expect(speech.speak).toHaveBeenCalledTimes(count);
  const latest = speech.speak.mock.calls.at(-1)![0] as Utterance;
  fireEvent.click(screen.getByText('Dừng'));
  act(() => latest.onend?.());
  expect(speech.speak).toHaveBeenCalledTimes(count);
  view.unmount();
  expect(speech.cancel).toHaveBeenCalled();
});
it('grades quiz, shows correct answers and resets on chapter key change', () => {
  const quiz = Array.from({ length: 3 }, (_, i) => ({
    question: `Question ${i}`,
    options: [`Yes ${i}`, `No ${i}`, 'Maybe', 'Other'],
    answer: 0,
  }));
  const view = render(<ChapterQuiz key="one" quiz={quiz} />);
  expect((screen.getByText('Chấm điểm') as HTMLButtonElement).disabled).toBe(
    true,
  );
  quiz.forEach((_, i) => fireEvent.click(screen.getByLabelText(`Yes ${i}`)));
  fireEvent.click(screen.getByText('Chấm điểm'));
  expect(screen.getByText('Kết quả: 3/3')).not.toBeNull();
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
    'Mọt, chú sâu mọt sách, đang vui',
  );
  expect(screen.getAllByText(/Đáp án đúng/)).toHaveLength(3);
  view.rerender(<ChapterQuiz key="two" quiz={quiz} />);
  expect(screen.queryByText(/Kết quả/)).toBeNull();
  expect((screen.getByText('Chấm điểm') as HTMLButtonElement).disabled).toBe(
    true,
  );
});
it('advances speech chunks and cancels on text change/unmount, suppressing late errors', () => {
  class Utterance {
    text: string;
    lang = '';
    rate = 1;
    onend?: () => void;
    onerror?: () => void;
    constructor(text: string) {
      this.text = text;
    }
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  const speech = {
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  vi.stubGlobal('speechSynthesis', speech);
  const view = render(<ReadAloud text="One sentence. Another sentence." />);
  fireEvent.click(screen.getByText('Đọc to'));
  act(() => (speech.speak.mock.calls[0]![0] as Utterance).onend?.());
  expect(speech.speak).toHaveBeenCalledTimes(2);
  const last = speech.speak.mock.calls[1]![0] as Utterance;
  view.rerender(<ReadAloud key="next" text="New chapter." />);
  act(() => {
    last.onend?.();
    last.onerror?.();
  });
  expect(speech.speak).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByText('Đọc to'));
  const current = speech.speak.mock.calls[2]![0] as Utterance;
  view.unmount();
  act(() => current.onend?.());
  expect(speech.speak).toHaveBeenCalledTimes(3);
});
it('shows a quiet unsupported speech state and renders nothing for empty quiz', () => {
  const speechDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'speechSynthesis',
  );
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
  const view = render(
    <>
      <ReadAloud text="Hello" />
      <ChapterQuiz quiz={[]} />
    </>,
  );
  expect(
    screen.getByText('Trình duyệt này chưa hỗ trợ đọc to.'),
  ).not.toBeNull();
  expect(
    screen.queryByRole('region', { name: 'Kiểm tra đọc hiểu' }),
  ).toBeNull();
  view.unmount();
  if (speechDescriptor)
    Object.defineProperty(window, 'speechSynthesis', speechDescriptor);
});
it('defers paused speed changes until resume and restarts only the current chunk at the latest rate', () => {
  class Utterance {
    lang = '';
    rate = 1;
    onend?: () => void;
    onerror?: () => void;
    constructor(public text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  const speech = {
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  vi.stubGlobal('speechSynthesis', speech);
  render(<ReadAloud text="First sentence. Second sentence. Third sentence." />);
  fireEvent.click(screen.getByText('Đọc to'));
  act(() => (speech.speak.mock.calls[0]![0] as Utterance).onend?.());
  const paused = speech.speak.mock.calls[1]![0] as Utterance;
  fireEvent.click(screen.getByText('Tạm dừng'));
  const resumes = speech.resume.mock.calls.length;
  const cancellations = speech.cancel.mock.calls.length;
  for (const value of ['1.25', '1.5']) {
    fireEvent.change(screen.getByLabelText('Tốc độ'), { target: { value } });
    expect(screen.getByText('Tiếp tục')).not.toBeNull();
    expect((screen.getByText('Tạm dừng') as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(speech.speak).toHaveBeenCalledTimes(2);
    expect(speech.resume).toHaveBeenCalledTimes(resumes);
    expect(speech.cancel).toHaveBeenCalledTimes(cancellations);
  }
  fireEvent.click(screen.getByText('Tiếp tục'));
  expect(speech.speak).toHaveBeenCalledTimes(3);
  const restarted = speech.speak.mock.calls[2]![0] as Utterance;
  expect(restarted.text).toBe(paused.text);
  expect(restarted.rate).toBe(1.5);
  act(() => {
    paused.onend?.();
    paused.onerror?.();
  });
  expect(speech.speak).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => restarted.onend?.());
  expect(speech.speak.mock.calls[3]![0].rate).toBe(1.5);
});
it.each(['reader'])(
  'labels each quiz result visibly and inherits readable theme text in %s',
  (theme) => {
    const quiz = [0, 1, 2].map((i) => ({
      question: `Q${i}`,
      options: [`Right ${i}`, `Wrong ${i}`, 'Other', 'None'],
      answer: 0,
    }));
    render(
      <div className={theme}>
        <ChapterQuiz quiz={quiz} />
      </div>,
    );
    fireEvent.click(screen.getByLabelText('Right 0'));
    fireEvent.click(screen.getByLabelText('Wrong 1'));
    fireEvent.click(screen.getByLabelText('Right 2'));
    fireEvent.click(screen.getByText('Chấm điểm'));
    expect(screen.getAllByText('Đúng.')).toHaveLength(2);
    expect(screen.getAllByText('Chưa đúng.')).toHaveLength(1);
    for (const feedback of screen.getAllByText(/Đáp án đúng:/)) {
      expect(feedback.className).toBe('font-semibold');
      expect(feedback.textContent).toContain('Đáp án đúng: Right');
    }
  },
);
