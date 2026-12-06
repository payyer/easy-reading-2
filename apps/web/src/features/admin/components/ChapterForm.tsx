import { AdminForm, AdminFieldset } from './AdminForm';
import { Textarea } from '@/components/Input';
import { type AdminChapter, type Regeneration } from '@easyreading/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { regenerateChapter } from '@/features/admin/api';
import { useWrite } from '@/features/admin/hooks/useWrite';
import { Delete } from './Delete';
import { Field } from './Field';
import { Input } from './Input';
import { Message } from './Message';

export function ChapterForm({
  summaryId,
  chapter,
}: {
  summaryId: string;
  chapter?: AdminChapter;
}) {
  const mutation = useWrite();
  const [preview, setPreview] = useState<Regeneration | null>(null);
  const [saved, setSaved] = useState(false);
  const regenerate = useMutation({
    mutationFn: () => regenerateChapter(chapter!.id),
    onSuccess: (result) => {
      setPreview(result.data);
      setSaved(false);
    },
  });
  const busy = mutation.isPending || regenerate.isPending;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const f = new FormData(event.currentTarget);
    let quiz: unknown;
    try {
      quiz = JSON.parse(String(f.get('quiz')));
    } catch {
      setJsonError('Câu hỏi (JSON) không hợp lệ.');
      return;
    }
    setJsonError('');
    mutation.mutate(
      {
        path: chapter
          ? '/chapters/' + chapter.id
          : '/summaries/' + summaryId + '/chapters',
        method: chapter ? 'PATCH' : 'POST',
        body: {
          title: f.get('title'),
          order: Number(f.get('order')),
          content: f.get('content'),
          quiz,
        },
      },
      {
        onSuccess: () => {
          setSaved(true);
          setPreview(null);
        },
      },
    );
  }
  const [jsonError, setJsonError] = useState('');
  return (
    <Card>
      <h3>{chapter ? 'Sửa chương: ' + chapter.title : 'Tạo chương'}</h3>
      <AdminForm onSubmit={submit}>
        <AdminFieldset disabled={busy}>
          <Field label="Tiêu đề chương">
            <Input name="title" defaultValue={chapter?.title ?? ''} required />
          </Field>
          <Field label="Thứ tự">
            <Input
              name="order"
              type="number"
              min={1}
              defaultValue={chapter?.order ?? 1}
              required
            />
          </Field>
          <Field label="Nội dung">
            <Textarea
              className="min-h-24 resize-y"
              name="content"
              defaultValue={chapter?.content ?? ''}
              required
            />
          </Field>
          <Field label="Câu hỏi (JSON)">
            <Textarea
              className="min-h-24 resize-y"
              name="quiz"
              defaultValue={JSON.stringify(chapter?.quiz ?? [], null, 2)}
              required
            />
          </Field>
          <p>
            Quiz gồm 3–5 câu; mỗi câu có question, options (4 lựa chọn), answer
            (0–3).
          </p>
          <Button type="submit">Lưu chương</Button>
        </AdminFieldset>
      </AdminForm>
      <Message error={mutation.error} />
      {jsonError && <p role="alert">{jsonError}</p>}
      {saved && <p role="status">Đã lưu chương.</p>}
      {chapter && (
        <>
          <div className="flex items-center flex-wrap my-4 gap-4">
            <Button
              disabled={busy || !!preview}
              onClick={() => regenerate.mutate()}
            >
              Tạo lại bằng AI
            </Button>
            <Delete
              path={'/chapters/' + chapter.id}
              label="chương"
              disabled={busy}
            />
          </div>
          <Message
            error={regenerate.error}
            rateLimited="Đã vượt giới hạn tạo lại bằng AI. Vui lòng thử lại sau."
          />
          {regenerate.isPending && <p role="status">Đang tạo bản xem trước…</p>}
        </>
      )}
      {preview && (
        <section
          aria-label="Bản xem trước AI"
          className="border-3 border-ink bg-paper-sunk p-4 my-4"
        >
          <h3>Bản xem trước AI</h3>
          <p className="whitespace-pre-wrap">{preview.content}</p>
          <p>
            {preview.validation.pass ? 'Đạt' : 'Chưa đạt'} · Flesch:{' '}
            {preview.validation.flesch.toFixed(2)}· Độ dài câu trung bình:{' '}
            {preview.validation.meanSentenceLength.toFixed(2)}· Tỷ lệ từ ngoài
            danh sách: {(preview.validation.offListRatio * 100).toFixed(2)}% ·
            Chi phí:{' '}
            {preview.usage
              ? '$' + preview.usage.cost.toFixed(6)
              : 'Không có thông tin'}
          </p>
          <ul>
            {preview.validation.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <p>Đọc lại nội dung và đối chiếu quiz trước khi lưu.</p>
          <div className="flex items-center flex-wrap my-4 gap-4">
            <Button
              disabled={busy}
              onClick={() =>
                mutation.mutate(
                  {
                    path: '/chapters/' + chapter!.id,
                    method: 'PATCH',
                    body: { content: preview.content },
                  },
                  {
                    onSuccess: () => {
                      setPreview(null);
                      setSaved(true);
                    },
                  },
                )
              }
            >
              Lưu
            </Button>
            <Button disabled={busy} onClick={() => setPreview(null)}>
              Bỏ bản xem trước
            </Button>
          </div>
        </section>
      )}
    </Card>
  );
}
