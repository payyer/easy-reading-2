import { Select } from '@/components/Input';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { claimPlayback, speechChunks } from '@/lib/speech';
export function ReadAloud({ text }: { text: string }) {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;
  const [state, setState] = useState<'stopped' | 'playing' | 'paused'>(
    'stopped',
  );
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const current = useRef(0);
  const playbackRate = useRef(1);
  const chunks = speechChunks(text);
  const release = useRef<(() => void) | undefined>(undefined);
  const stop = () => release.current?.();
  useEffect(
    () => () => {
      generation.current++;
      release.current?.();
    },
    [text, supported],
  );
  function speak(index: number, rate = speed) {
    playbackRate.current = rate;
    release.current = claimPlayback(() => {
      generation.current++;
      window.speechSynthesis.cancel();
      setState('stopped');
      setError('');
    });
    const epoch = ++generation.current;
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    setError('');
    setState('playing');
    function next(i: number) {
      if (epoch !== generation.current) return;
      if (i >= chunks.length) {
        setState('stopped');
        return;
      }
      current.current = i;
      const utterance = new SpeechSynthesisUtterance(chunks[i]);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      utterance.onend = () => {
        if (epoch === generation.current) next(i + 1);
      };
      utterance.onerror = () => {
        if (epoch === generation.current) {
          setState('stopped');
          setError('Không thể đọc. Vui lòng thử lại.');
        }
      };
      window.speechSynthesis.speak(utterance);
    }
    next(index);
  }
  if (!supported) return <p>Trình duyệt này chưa hỗ trợ đọc to.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3" aria-label="Đọc to">
      <Button
        variant="secondary"
        disabled={!chunks.length}
        onClick={() => {
          if (state !== 'paused') speak(0);
          else if (speed !== playbackRate.current) speak(current.current);
          else {
            window.speechSynthesis.resume();
            setState('playing');
          }
        }}
      >
        <Icon name="speaker" />
        {state === 'paused' ? 'Tiếp tục' : 'Đọc to'}
      </Button>
      <Button
        disabled={state !== 'playing'}
        onClick={() => {
          window.speechSynthesis.pause();
          setState('paused');
        }}
      >
        Tạm dừng
      </Button>
      <Button disabled={state === 'stopped'} onClick={stop}>
        Dừng
      </Button>
      <label className="font-pixel-vi font-normal tracking-normal text-ui leading-6">
        Tốc độ{' '}
        <Select
          value={speed}
          onChange={(e) => {
            const rate = Number(e.target.value);
            setSpeed(rate);
            if (state === 'playing') speak(current.current, rate);
          }}
        >
          {[0.75, 1, 1.25, 1.5].map((rate) => (
            <option key={rate} value={rate}>
              {rate}×
            </option>
          ))}
        </Select>
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
