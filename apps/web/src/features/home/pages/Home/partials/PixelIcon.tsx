import { pixelIcons } from '@/components/icons/pixel-icon-data';
export function PixelIcon({ name }: { name: keyof typeof pixelIcons }) {
  return (
    <svg
      className="size-6 flex-none fill-current"
      viewBox="0 0 12 12"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: pixelIcons[name] }}
    />
  );
}
