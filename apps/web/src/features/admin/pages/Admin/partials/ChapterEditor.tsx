import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Skeleton } from '@/components/Skeleton';
import { adminChapterOptions } from '@/features/admin/api';
import { ChapterForm } from '@/features/admin/components/ChapterForm';
import { Message } from '@/features/admin/components/Message';
export function ChapterEditor() {
  const { id = '' } = useParams();
  const query = useQuery(adminChapterOptions(id));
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
