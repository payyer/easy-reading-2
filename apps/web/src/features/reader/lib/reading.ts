import { type Summary } from '@easyreading/shared';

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
