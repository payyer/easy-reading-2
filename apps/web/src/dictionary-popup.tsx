import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button, Modal } from './components';
import { lookupWord, type Definition } from './dictionary';
import { saveWord } from './vocabulary-api';
import { pronounceWord } from './speech';
import { useSession } from './session';
export function DictionaryPopup(
  props: Parameters<typeof DictionaryPopupContent>[0],
) {
  return <DictionaryPopupContent key={props.word} {...props} />;
}
function DictionaryPopupContent({
  word,
  context,
  chapterId,
  close,
}: {
  word: string;
  context: string;
  chapterId: string;
  close: () => void;
}) {
  const [result, setResult] = useState<Definition | null>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [audioError, setAudioError] = useState(false);
  const stopPlayback = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopPlayback.current?.(), [word]);
  const user = useSession((s) => s.user);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: saveWord,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ['user', user?.id, 'words'] }),
  });
  useEffect(() => {
    let active = true;
    lookupWord(word)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [word, attempt]);
  return (
    <Modal
      title={word}
      onClose={() => {
        stopPlayback.current?.();
        close();
      }}
      closeLabel="Đóng"
    >
      <Button
        onClick={() => {
          setAudioError(false);
          stopPlayback.current = pronounceWord(word, result?.audio, () =>
            setAudioError(true),
          );
        }}
      >
        Nghe phát âm
      </Button>
      {audioError && (
        <p role="alert">Chưa phát được âm thanh. Vui lòng thử nghe lại.</p>
      )}
      {result === undefined && !error && <p role="status">Đang tra từ…</p>}
      {error && (
        <p role="alert">
          Không thể tra từ.{' '}
          <Button
            onClick={() => {
              setError(false);
              setAttempt((a) => a + 1);
            }}
          >
            Thử lại
          </Button>
        </p>
      )}
      {result === null && <p>Chưa tìm thấy từ này.</p>}
      {result && (
        <div className="space-y-4">
          <p>{result.phonetic ?? 'Chưa có phiên âm.'}</p>
          <p>{result.definition}</p>
          <p>{context}</p>
          {user ? (
            <>
              <Button
                disabled={save.isPending}
                onClick={() =>
                  save.mutate({
                    word,
                    chapterId,
                    contextSentence: context.slice(0, 2000),
                    definition: result.definition.slice(0, 4000),
                  })
                }
              >
                Lưu từ
              </Button>
              {save.isSuccess && <p role="status">Đã lưu từ.</p>}
              {save.isError && (
                <p role="alert">Chưa lưu được. Vui lòng thử lại.</p>
              )}
            </>
          ) : (
            <Link
              className="text-link"
              to={`/login?returnTo=${encodeURIComponent(`/read/${chapterId}`)}`}
            >
              Đăng nhập để lưu từ
            </Link>
          )}
        </div>
      )}
    </Modal>
  );
}
