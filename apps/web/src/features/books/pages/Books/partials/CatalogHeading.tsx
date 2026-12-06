import { Mascot } from '@/components/Mascot';
import { SearchField } from './SearchField';
export function CatalogHeading({
  draft,
  onChange,
}: {
  draft: string;
  onChange: (value: string) => void;
}) {
  return (
    <header
      className="flex items-center mb-8 flex-wrap gap-4"
      role="group"
      aria-label="Kệ sách"
    >
      <Mascot className="w-22 h-15 flex-none" />
      <div className="flex-1 [&_p]:mt-2 [&_p]:text-ink-muted [&_h1]:m-0">
        <h1 className="font-pixel-vi font-normal tracking-normal text-title leading-8">
          Chọn sách để đọc
        </h1>
        <p className="font-pixel-vi font-normal tracking-normal text-ui leading-6">
          Chọn một cuốn sách vừa sức bạn hôm nay
        </p>
      </div>
      <SearchField
        frameClassName="w-80 handheld:w-full"
        type="search"
        maxLength={200}
        value={draft}
        onChange={(e) => onChange(e.target.value)}
      />
    </header>
  );
}
