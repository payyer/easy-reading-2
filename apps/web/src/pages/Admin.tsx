import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import {
  type AdminBook,
  type AdminChapter,
  type AdminSummary,
  type Regeneration,
  levelSchema,
} from '@easyreading/shared';
import { useSession } from '../session';
import { RequireSession } from '../auth-ui';
import { Button, Card, Input, Skeleton } from '../components';
import { ApiError, request } from '../api';
import {
  adminBooksResponse,
  adminBookResponse,
  adminSummariesResponse,
  adminChapterResponse,
  adminPreviewResponse,
  adminQualityResponse,
  adminMutation,
} from '../admin-api';
function Message({ error }: { error: unknown }) {
  return error ? (
    <p role="alert" className="text-danger">
      {error instanceof ApiError && error.status === 429
        ? 'Đã vượt giới hạn tạo lại bằng AI. Vui lòng thử lại sau.'
        : error instanceof Error
          ? error.message
          : 'Có lỗi xảy ra.'}
    </p>
  ) : null;
}
function useWrite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: string;
      body?: unknown;
    }) => adminMutation(path, method, body),
    onSuccess: async () => {
      await client.invalidateQueries();
    },
  });
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function BookForm({ book }: { book?: AdminBook }) {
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
      <form className="admin-form" onSubmit={submit}>
        <fieldset disabled={mutation.isPending}>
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
            <textarea
              className="input"
              name="description"
              required
              defaultValue={book?.description ?? ''}
            />
          </Field>
          <Button type="submit">
            {mutation.isPending ? 'Đang lưu…' : 'Lưu sách'}
          </Button>
        </fieldset>
        <Message error={mutation.error} />
        {saved && <p role="status">Đã lưu sách.</p>}
      </form>
    </Card>
  );
}
function Delete({
  path,
  label,
  onDeleted,
  disabled = false,
}: {
  path: string;
  label: string;
  onDeleted?: () => void;
  disabled?: boolean;
}) {
  const mutation = useWrite();
  return (
    <>
      <Button
        disabled={mutation.isPending || disabled}
        onClick={() => {
          if (
            window.confirm(
              'Xóa ' + label + '? Nội dung liên quan cũng sẽ bị xóa.',
            )
          )
            mutation.mutate(
              { path, method: 'DELETE' },
              { onSuccess: onDeleted },
            );
        }}
      >
        Xóa {label}
      </Button>
      <Message error={mutation.error} />
    </>
  );
}
function Books() {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['admin', 'books', page],
    queryFn: ({ signal }) =>
      request(
        '/admin/books?page=' + page + '&limit=12',
        adminBooksResponse,
        signal,
      ),
  });
  return (
    <>
      <h1>Quản trị sách</h1>
      <Link className="text-link" to="/admin/quality">
        Báo cáo chất lượng
      </Link>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <>
          <Message error={query.error} />
          <Button onClick={() => void query.refetch()}>Thử lại</Button>
        </>
      ) : (
        <>
          <div className="admin-list">
            {query.data.data.length ? (
              query.data.data.map((book) => (
                <Card key={book.id}>
                  <h2>
                    <Link className="text-link" to={'/admin/books/' + book.id}>
                      {book.title}
                    </Link>
                  </h2>
                  <p>
                    {book.author} · {book.genre} · Gutenberg {book.gutenbergId}
                  </p>
                  <Delete path={'/books/' + book.id} label={book.title} />
                </Card>
              ))
            ) : (
              <p>Chưa có sách.</p>
            )}
          </div>
          <Pager
            page={page}
            pages={query.data.meta.totalPages}
            setPage={setPage}
          />
        </>
      )}
      <BookForm />
    </>
  );
}
function Pager({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (page: number) => void;
}) {
  return (
    <div className="admin-actions">
      <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>
        Trước
      </Button>
      <span>
        Trang {page} / {Math.max(1, pages)}
      </span>
      <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>
        Sau
      </Button>
    </div>
  );
}
function SummaryForm({
  bookId,
  summary,
}: {
  bookId: string;
  summary?: AdminSummary;
}) {
  const mutation = useWrite();
  return (
    <form
      className="admin-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        mutation.mutate({
          path: summary
            ? '/summaries/' + summary.id
            : '/books/' + bookId + '/summaries',
          method: summary ? 'PATCH' : 'POST',
          body: summary
            ? { overview: data.get('overview') }
            : { level: data.get('level'), overview: data.get('overview') },
        });
      }}
    >
      <fieldset disabled={mutation.isPending}>
        {!summary && (
          <Field label="Cấp độ">
            <select name="level" className="input">
              {levelSchema.options.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Overview">
          <textarea
            name="overview"
            required
            className="input"
            defaultValue={summary?.overview ?? ''}
          />
        </Field>
        <Button type="submit">
          {summary ? 'Lưu overview' : 'Tạo summary'}
        </Button>
      </fieldset>
      <Message error={mutation.error} />
      {mutation.isSuccess && <p role="status">Đã lưu summary.</p>}
    </form>
  );
}
function ChapterForm({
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
    mutationFn: () =>
      request(
        '/admin/chapters/' + chapter!.id + '/regenerate',
        adminPreviewResponse,
        undefined,
        { method: 'POST', body: '{}' },
      ),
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
      setJsonError('Quiz JSON không hợp lệ.');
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
      <form className="admin-form" onSubmit={submit}>
        <fieldset disabled={busy}>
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
            <textarea
              className="input admin-content"
              name="content"
              defaultValue={chapter?.content ?? ''}
              required
            />
          </Field>
          <Field label="Quiz JSON">
            <textarea
              className="input admin-content"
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
        </fieldset>
      </form>
      <Message error={mutation.error} />
      {jsonError && <p role="alert">{jsonError}</p>}
      {saved && <p role="status">Đã lưu chương.</p>}
      {chapter && (
        <>
          <div className="admin-actions">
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
          <Message error={regenerate.error} />
          {regenerate.isPending && <p role="status">Đang tạo bản xem trước…</p>}
        </>
      )}
      {preview && (
        <section aria-label="Bản xem trước AI" className="admin-preview">
          <h3>Bản xem trước AI</h3>
          <p className="whitespace-pre-wrap">{preview.content}</p>
          <p>
            {preview.validation.pass ? 'Đạt' : 'Chưa đạt'} · Flesch:{' '}
            {preview.validation.flesch.toFixed(2)} · Mean sentence length:{' '}
            {preview.validation.meanSentenceLength.toFixed(2)} · Off-list ratio:{' '}
            {(preview.validation.offListRatio * 100).toFixed(2)}% · Cost:{' '}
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
          <div className="admin-actions">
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
function BookEditor() {
  const { id = '' } = useParams();
  const book = useQuery({
    queryKey: ['admin', 'book', id],
    queryFn: ({ signal }) =>
      request('/admin/books/' + id, adminBookResponse, signal),
  });
  const summaries = useQuery({
    queryKey: ['admin', 'summaries', id],
    queryFn: ({ signal }) =>
      request(
        '/admin/books/' + id + '/summaries',
        adminSummariesResponse,
        signal,
      ),
  });
  if (book.isPending || summaries.isPending) return <Skeleton />;
  if (book.isError || summaries.isError)
    return <Message error={book.error ?? summaries.error} />;
  return (
    <>
      <h1>{book.data.data.title}</h1>
      <BookForm book={book.data.data} />
      <h2>Các cấp độ</h2>
      {!summaries.data.data.length && <p>Chưa có summary.</p>}
      {summaries.data.data.map((summary) => (
        <section key={summary.id} className="admin-section">
          <h2>{summary.level}</h2>
          <SummaryForm bookId={id} summary={summary} />
          <Delete path={'/summaries/' + summary.id} label={summary.level} />
          <h3>Các chương</h3>
          {summary.chapters.length ? (
            summary.chapters.map((chapter) => (
              <p key={chapter.id}>
                <Link
                  className="text-link"
                  to={'/admin/chapters/' + chapter.id}
                >
                  {chapter.order}. {chapter.title}
                </Link>
              </p>
            ))
          ) : (
            <p>Chưa có chương.</p>
          )}
          <ChapterForm summaryId={summary.id} />
        </section>
      ))}
      <Card>
        <h2>Thêm cấp độ</h2>
        <SummaryForm bookId={id} />
      </Card>
    </>
  );
}
function ChapterEditor() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['admin', 'chapter', id],
    queryFn: ({ signal }) =>
      request('/admin/chapters/' + id, adminChapterResponse, signal),
  });
  if (query.isPending) return <Skeleton />;
  if (query.isError) return <Message error={query.error} />;
  return (
    <>
      <h1>Biên tập chương</h1>
      <ChapterForm
        key={query.data.data.id + String(query.data.data.updatedAt)}
        chapter={query.data.data}
        summaryId={query.data.data.summaryId}
      />
    </>
  );
}
function Quality() {
  const [failing, setFailing] = useState(false);
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['admin', 'quality', page, failing],
    queryFn: ({ signal }) =>
      request(
        '/admin/quality?page=' + page + '&limit=12&failingOnly=' + failing,
        adminQualityResponse,
        signal,
      ),
  });
  return (
    <>
      <h1>Báo cáo chất lượng</h1>
      <label>
        <input
          type="checkbox"
          checked={failing}
          onChange={(event) => {
            setFailing(event.target.checked);
            setPage(1);
          }}
        />{' '}
        Chỉ nội dung chưa đạt
      </label>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <Message error={query.error} />
      ) : (
        <>
          {!query.data.data.length ? (
            <p>Không có chương phù hợp.</p>
          ) : (
            <div className="admin-table">
              <table>
                <thead>
                  <tr>
                    <th>Sách / chương</th>
                    <th>Cấp độ</th>
                    <th>Readability score</th>
                    <th>Kiểm định</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.data.map((row) => (
                    <tr key={row.id}>
                      <td>
                        {row.bookTitle}
                        <br />
                        <Link
                          className="text-link"
                          to={'/admin/chapters/' + row.id}
                        >
                          {row.title}
                        </Link>
                      </td>
                      <td>{row.level}</td>
                      <td>{row.readabilityScore.toFixed(2)}</td>
                      <td>
                        {row.validation.pass ? 'Đạt' : 'Chưa đạt'}
                        <ul>
                          {row.validation.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager
            page={page}
            pages={query.data.meta.totalPages}
            setPage={setPage}
          />
        </>
      )}
    </>
  );
}
function AdminContent() {
  const user = useSession((state) => state.user);
  if (user?.role !== 'ADMIN')
    return (
      <Card>
        <h1>403 — Forbidden</h1>
        <p>Bạn không có quyền truy cập trang quản trị.</p>
      </Card>
    );
  return (
    <div className="admin">
      <nav aria-label="Quản trị">
        <Link className="text-link" to="/admin">
          Sách
        </Link>{' '}
        ·{' '}
        <Link className="text-link" to="/admin/quality">
          Chất lượng
        </Link>
      </nav>
      <Routes>
        <Route index element={<Books />} />
        <Route path="books/:id" element={<BookEditor />} />
        <Route path="chapters/:id" element={<ChapterEditor />} />
        <Route path="quality" element={<Quality />} />
        <Route path="*" element={<p>Không tìm thấy trang quản trị.</p>} />
      </Routes>
    </div>
  );
}
export default function Admin() {
  return (
    <RequireSession>
      <AdminContent />
    </RequireSession>
  );
}
