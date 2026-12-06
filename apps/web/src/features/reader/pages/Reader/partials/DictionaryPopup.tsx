import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { Modal } from '@/components/Modal';
import { useSession } from '@/lib/session';
import { saveWord } from '@/features/vocabulary/api';
import { lookupWord, type Definition } from '@/features/reader/lib/dictionary';
import { pronounceWord } from '@/lib/speech';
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
      client.invalidateQueries({ queryKey: queryKeys.user.words(user?.id) }),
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
      variant="popover"
      title={word}
      className="flex flex-col w-75 bg-paper text-ink p-4 gap-2"
      header={(titleId) => (
        <div className="flex items-center gap-2">
          <span
            id={titleId}
            className="font-reading text-ui leading-7 font-semibold"
            lang="en"
          >
            {word}
          </span>{' '}
          <Button
            variant="default"
            size="icon"
            aria-label="Nghe phát âm"
            onClick={() => {
              setAudioError(false);
              stopPlayback.current = pronounceWord(word, result?.audio, () =>
                setAudioError(true),
              );
            }}
          >
            <Icon name="speaker" />
          </Button>
        </div>
      )}
      onClose={() => {
        stopPlayback.current?.();
        close();
      }}
      closeLabel="Đóng"
    >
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
        <>
          <span className="font-sans text-caption leading-4.5 text-ink-muted">
            {result.phonetic ?? 'Chưa có phiên âm.'}
          </span>
          <p className="font-sans text-body-sm leading-5.5 [&_b]:font-semibold m-0">
            {result.definition}
          </p>
          <p
            className="font-reading italic text-body-sm leading-5.5 text-ink-muted m-0"
            lang="en"
          >
            {context}
          </p>
          <div className="flex mt-2 gap-3">
            {user ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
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
                  <Icon name="plus" /> Thêm vào sổ
                </Button>
                {save.isSuccess && <p role="status">Đã lưu từ.</p>}
                {save.isError && (
                  <p role="alert">Chưa lưu được. Vui lòng thử lại.</p>
                )}
              </>
            ) : (
              <TextLink to={paths.login(paths.read(chapterId))}>
                Đăng nhập để lưu từ
              </TextLink>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
