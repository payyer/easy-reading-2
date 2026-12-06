import { paths } from '@/lib/paths';
import { TextLink } from '@/components/TextLink';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { adminBooksOptions } from '@/features/admin/api';
import { BookForm } from '@/features/admin/components/BookForm';
import { Delete } from '@/features/admin/components/Delete';
import { Message } from '@/features/admin/components/Message';
import { Pager } from '@/features/admin/components/Pager';
export function Books() {
  const [page, setPage] = useState(1);
  const query = useQuery(adminBooksOptions(page));
  return (
    <>
      <h1>Quản trị sách</h1>
      <TextLink to={paths.adminQuality}>Báo cáo chất lượng</TextLink>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <>
          <Message error={query.error} />
          <Button onClick={() => void query.refetch()}>Thử lại</Button>
        </>
      ) : (
        <>
          <div className="grid min-w-0 gap-4">
            {query.data.data.length ? (
              query.data.data.map((book) => (
                <Card key={book.id}>
                  <h2>
                    <TextLink to={paths.adminBook(book.id)}>
                      {book.title}
                    </TextLink>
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
