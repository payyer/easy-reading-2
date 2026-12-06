export function speechChunks(text: string) {
  return (
    text
      .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
      ?.flatMap(
        (sentence) =>
          sentence.match(/[\s\S]{1,180}(?:\s|$)|[\s\S]{1,180}/g) ?? [],
      )
      .map((s) => s.trim())
      .filter(Boolean) ?? []
  );
}

// Interrupt the previous owner before canceling shared synthesis.
let interrupt: (() => void) | undefined;
export function claimPlayback(stop: () => void) {
  interrupt?.();
  const release = () => {
    if (interrupt !== release) return;
    interrupt = undefined;
    stop();
  };
  interrupt = release;
  return release;
}
let remoteAudioFailed = false;
export function pronounceWord(
  word: string,
  url: string | undefined,
  fail: () => void,
) {
  let active = true;
  let audio: HTMLAudioElement | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let fallingBack = false;
  const stopAudio = () => {
    clearTimeout(timer);
    if (audio) {
      audio.onplaying = null;
      audio.onerror = null;
      audio.onended = null;
      audio.pause();
      audio.removeAttribute('src');
    }
  };
  const stop = claimPlayback(() => {
    active = false;
    stopAudio();
    if (utterance) window.speechSynthesis.cancel();
  });
  const reportFailure = () => {
    if (!active) return;
    stop();
    fail();
  };
  const fallback = () => {
    if (!active || fallingBack) return;
    fallingBack = true;
    stopAudio();
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance)
        throw new Error('unsupported');
      utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      utterance.onend = stop;
      utterance.onerror = reportFailure;
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
    } catch {
      reportFailure();
    }
  };
  const remoteFailure = () => {
    if (!active || fallingBack) return;
    remoteAudioFailed = true;
    fallback();
  };
  if (url && !remoteAudioFailed) {
    try {
      audio = new Audio(url);
      audio.onplaying = () => {
        if (active && !fallingBack) clearTimeout(timer);
      };
      audio.onerror = remoteFailure;
      audio.onended = stop;
      timer = setTimeout(remoteFailure, 1200);
      void audio.play().catch(remoteFailure);
    } catch {
      remoteFailure();
    }
  } else fallback();
  return stop;
}
