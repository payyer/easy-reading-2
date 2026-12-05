import { booksQuerySchema, type Summary } from '@easyreading/shared';
export function parseBookSearch(params: URLSearchParams) {
  const single = (key: string) =>
    params.getAll(key).length === 1 ? params.get(key)?.trim() : undefined;
  const text = (key: string, max: number) => {
    const value = single(key);
    return value && value.length <= max && !value.includes('\0')
      ? value
      : undefined;
  };
  const page = single('page');
  return booksQuerySchema.parse({
    page:
      page && /^[1-9]\d*$/.test(page) && Number(page) <= 100000 ? page : '1',
    q: text('q', 200),
    genre: text('genre', 100),
  });
}
export function bookSearch(query: ReturnType<typeof parseBookSearch>) {
  const params = new URLSearchParams();
  if (query.page > 1) params.set('page', String(query.page));
  if (query.q) params.set('q', query.q);
  if (query.genre) params.set('genre', query.genre);
  return params;
}
export function mapChapter(chapters: Summary['chapters'], order: number) {
  return (
    chapters.find((chapter) => chapter.order === order) ??
    [...chapters].sort(
      (a, b) =>
        Math.abs(a.order - order) - Math.abs(b.order - order) ||
        a.order - b.order,
    )[0]
  );
}
