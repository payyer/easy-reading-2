import { chapterParamsSchema } from '@easyreading/shared';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Failure } from '@/components/Failure';
import { Skeleton } from '@/components/Skeleton';
import NotFound from '@/features/not-found/pages/NotFound/NotFound';
import { chapterOptions } from '@/features/reader/api';
import { ReaderContent } from './partials/ReaderContent';

export default function Reader() {
  const { id = '' } = useParams();
  const valid = chapterParamsSchema.safeParse({ id }).success;
  const chapter = useQuery({ ...chapterOptions(id), enabled: valid });
  if (!valid) return <NotFound />;
  if (chapter.isPending) return <Skeleton page />;
  if (chapter.isError)
    return (
      <Failure error={chapter.error} retry={() => void chapter.refetch()} />
    );
  return <ReaderContent key={id} chapter={chapter.data.data} />;
}
