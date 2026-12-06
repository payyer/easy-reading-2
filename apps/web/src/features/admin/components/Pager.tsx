import { Button } from '@/components/Button';
export function Pager({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (page: number) => void;
}) {
  return (
    <div className="flex items-center flex-wrap my-4 gap-4">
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
