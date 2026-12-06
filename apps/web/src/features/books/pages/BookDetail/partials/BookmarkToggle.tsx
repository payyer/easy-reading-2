import { paths } from '@/lib/paths';
import { buttonClasses } from '@/components/button-styles';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Failure } from '@/components/Failure';
import { useSession } from '@/lib/session';
import { bookmarksOptions, setBookmark } from '@/features/library/api';

export function BookmarkToggle({ slug }: { slug: string }) {
  const user = useSession((s) => s.user);
  const client = useQueryClient();
  const query = useQuery({
    ...bookmarksOptions(user?.id ?? ''),
    enabled: !!user,
  });
  const mutation = useMutation({
    mutationFn: (bookmarked: boolean) => setBookmark(slug, bookmarked),
    // Trả về promise để nút còn khoá cho tới khi danh sách tải lại xong.
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: bookmarksOptions(user!.id).queryKey,
      }),
    // Mất mạng thì báo lỗi ngay, không xếp hàng chờ.
    networkMode: 'always',
  });
  if (!user)
    return (
      <Link
        className={buttonClasses({ variant: 'primary' })}
        to={paths.login(paths.book(slug))}
      >
        Đăng nhập để lưu sách
      </Link>
    );
  const saved = query.data?.data.some((b) => b.slug === slug) ?? false;
  return (
    <div className="grid min-w-0 max-w-full [&_[role='alert']]:max-w-[45ch] [&_[role='alert']]:leading-copy gap-4">
      {query.isError ? (
        <Failure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <Button
          variant="secondary"
          disabled={mutation.isPending || query.isPending}
          aria-pressed={saved}
          onClick={() => mutation.mutate(!saved)}
        >
          {query.isPending
            ? 'Đang tìm sách đã lưu…'
            : mutation.isPending
              ? 'Đang lưu…'
              : saved
                ? 'Bỏ lưu sách'
                : 'Lưu sách'}
        </Button>
      )}
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </div>
  );
}
