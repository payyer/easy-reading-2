import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { levelNames } from '@/lib/labels';
import { adminBookOptions, adminSummariesOptions } from '@/features/admin/api';
import { BookForm } from '@/features/admin/components/BookForm';
import { ChapterForm } from '@/features/admin/components/ChapterForm';
import { Delete } from '@/features/admin/components/Delete';
import { Message } from '@/features/admin/components/Message';
import { SummaryForm } from './SummaryForm';
export function BookEditor() {
  const { id = '' } = useParams();
  const book = useQuery(adminBookOptions(id));
  const summaries = useQuery(adminSummariesOptions(id));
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
        <section key={summary.id} className="grid min-w-0 gap-4">
          <h2>{levelNames[summary.level]}</h2>
          <SummaryForm bookId={id} summary={summary} />
          <Delete
            path={'/summaries/' + summary.id}
            label={levelNames[summary.level]}
          />
          <h3>Các chương</h3>
          {summary.chapters.length ? (
            summary.chapters.map((chapter) => (
              <p key={chapter.id}>
                <TextLink to={paths.adminChapter(chapter.id)}>
                  {chapter.order}. {chapter.title}
                </TextLink>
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
