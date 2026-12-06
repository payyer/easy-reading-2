import { afterEach, beforeEach, expect, it, vi } from 'vitest';

class Utterance {
  lang = '';
  onerror?: () => void;
  onend?: () => void;
  constructor(public text: string) {}
}
class AudioMock {
  static instances: AudioMock[] = [];
  static reject = false;
  onplaying: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(() =>
    AudioMock.reject ? Promise.reject(new Error('blocked')) : Promise.resolve(),
  );
  pause = vi.fn();
  removeAttribute = vi.fn();
  constructor(public src: string) {
    AudioMock.instances.push(this);
  }
}
const synth = { cancel: vi.fn(), resume: vi.fn(), speak: vi.fn() };
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  AudioMock.instances = [];
  AudioMock.reject = false;
  vi.stubGlobal('Audio', AudioMock);
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  vi.stubGlobal('speechSynthesis', synth);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it.each(['error', 'reject', 'timeout'])(
  'falls back on remote %s, stops audio first, remembers failure and ignores late events',
  async (failure) => {
    const { pronounceWord } = await import('@/lib/speech');
    AudioMock.reject = failure === 'reject';
    const fail = vi.fn();
    const stop = pronounceWord('hello', 'https://audio.test/one', fail);
    const audio = AudioMock.instances[0]!;
    const lateError = audio.onerror!;
    if (failure === 'error') audio.onerror!();
    else if (failure === 'reject') {
      await Promise.resolve();
    } else await vi.advanceTimersByTimeAsync(1200);
    expect(audio.pause).toHaveBeenCalled();
    expect(audio.removeAttribute).toHaveBeenCalledWith('src');
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(audio.pause.mock.invocationCallOrder[0]).toBeLessThan(
      synth.speak.mock.invocationCallOrder[0]!,
    );
    expect(synth.speak.mock.calls[0]![0]).toMatchObject({
      text: 'hello',
      lang: 'en-US',
    });
    expect(synth.resume).toHaveBeenCalled();
    lateError();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    stop();
    const next = pronounceWord('next', 'https://audio.test/two', fail);
    expect(AudioMock.instances).toHaveLength(1);
    expect(synth.speak).toHaveBeenCalledTimes(2);
    expect(fail).not.toHaveBeenCalled();
    next();
  },
);
it('keeps working remote playback and cancels its timeout after playing', async () => {
  const { pronounceWord } = await import('@/lib/speech');
  const stop = pronounceWord('hello', 'https://audio.test/one', vi.fn());
  AudioMock.instances[0]!.onplaying!();
  await vi.advanceTimersByTimeAsync(5000);
  expect(synth.speak).not.toHaveBeenCalled();
  stop();
});
it('cleans up pending media and ignores stale errors and timers', async () => {
  const { pronounceWord } = await import('@/lib/speech');
  const fail = vi.fn();
  const stop = pronounceWord('hello', 'https://audio.test/one', fail);
  const stale = AudioMock.instances[0]!.onerror!;
  stop();
  stale();
  await vi.advanceTimersByTimeAsync(5000);
  expect(synth.speak).not.toHaveBeenCalled();
  expect(fail).not.toHaveBeenCalled();
});
it('speaks without audio, reports synthesis failure, and ignores errors after cleanup', async () => {
  const { pronounceWord } = await import('@/lib/speech');
  const fail = vi.fn();
  const stop = pronounceWord('hello', undefined, fail);
  const spoken = synth.speak.mock.calls[0]![0] as Utterance;
  spoken.onerror!();
  expect(fail).toHaveBeenCalledTimes(1);
  stop();
  spoken.onerror!();
  expect(fail).toHaveBeenCalledTimes(1);
  expect(synth.cancel).toHaveBeenCalled();
});
it('reports unavailable synthesis only when remote playback also fails', async () => {
  const { pronounceWord } = await import('@/lib/speech');
  vi.stubGlobal('speechSynthesis', undefined);
  const fail = vi.fn();
  const stop = pronounceWord('hello', 'https://audio.test/one', fail);
  expect(fail).not.toHaveBeenCalled();
  AudioMock.instances[0]!.onerror!();
  expect(fail).toHaveBeenCalledTimes(1);
  stop();
});
it('ignores synthesis errors delivered after the word has finished', async () => {
  const { pronounceWord } = await import('@/lib/speech');
  const fail = vi.fn();
  const stop = pronounceWord('hello', undefined, fail);
  const spoken = synth.speak.mock.calls[0]![0] as Utterance;
  spoken.onend!();
  spoken.onerror!();
  expect(fail).not.toHaveBeenCalled();
  stop();
});
