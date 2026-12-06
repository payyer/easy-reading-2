export function Skeleton({ page = false }: { page?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Đang tải"
      className={`space-y-5 py-8 ${page ? 'group-data-[layout=reader]/route:max-w-page group-data-[layout=reader]/route:mx-auto group-data-[layout=reader]/route:px-page-gutter min-h-[calc(100svh_-_6.5rem)]' : ''}`}
    >
      <span className="sr-only">Đang mở kệ sách…</span>
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="h-16 bg-paper-sunk motion-reduce:animate-none animate-ease-pixel"
        />
      ))}
    </div>
  );
}
