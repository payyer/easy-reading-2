import { AdminForm, AdminFieldset } from './AdminForm';
import { Textarea } from '@/components/Input';
import { type AdminBook } from '@easyreading/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useWrite } from '@/features/admin/hooks/useWrite';
import { Field } from './Field';
import { Input } from './Input';
import { Message } from './Message';

export function BookForm({ book }: { book?: AdminBook }) {
  const mutation = useWrite();
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const f = new FormData(event.currentTarget);
    mutation.mutate(
      {
        path: book ? '/books/' + book.id : '/books',
        method: book ? 'PATCH' : 'POST',
        body: {
          slug: f.get('slug'),
          title: f.get('title'),
          author: f.get('author'),
          genre: f.get('genre'),
          description: f.get('description'),
          gutenbergId: Number(f.get('gutenbergId')),
          publishedYear: f.get('publishedYear')
            ? Number(f.get('publishedYear'))
            : null,
          coverUrl: f.get('coverUrl') || null,
        },
      },
      { onSuccess: () => setSaved(true) },
    );
  }
  return (
    <Card>
      <h2>{book ? 'Sửa sách' : 'Tạo sách'}</h2>
      <AdminForm onSubmit={submit}>
        <AdminFieldset disabled={mutation.isPending}>
          {(
            [
              'title',
              'slug',
              'author',
              'genre',
              'gutenbergId',
              'publishedYear',
              'coverUrl',
            ] as const
          ).map((name) => (
            <Field key={name} label={name}>
              <Input
                name={name}
                defaultValue={book?.[name] ?? ''}
                required={!['publishedYear', 'coverUrl'].includes(name)}
                type={
                  ['gutenbergId', 'publishedYear'].includes(name)
                    ? 'number'
                    : name === 'coverUrl'
                      ? 'url'
                      : 'text'
                }
              />
            </Field>
          ))}
          <Field label="description">
            <Textarea
              className="min-h-24 resize-y"
              name="description"
              required
              defaultValue={book?.description ?? ''}
            />
          </Field>
          <Button type="submit">
            {mutation.isPending ? 'Đang lưu…' : 'Lưu sách'}
          </Button>
        </AdminFieldset>
        <Message error={mutation.error} />
        {saved && <p role="status">Đã lưu sách.</p>}
      </AdminForm>
    </Card>
  );
}
