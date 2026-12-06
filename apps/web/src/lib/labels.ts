import type { Level } from '@easyreading/shared';
export const levelNames: Record<Level, string> = {
  BEGINNER: 'Mầm',
  INTERMEDIATE: 'Sâu',
  ADVANCED: 'Bướm',
};

const genres: Record<string, string> = {
  fantasy: 'Kỳ ảo',
  fiction: 'Tiểu thuyết',
  adventure: 'Phiêu lưu',
  romance: 'Tình cảm',
  'science fiction': 'Khoa học viễn tưởng',
  mystery: 'Trinh thám',
  horror: 'Kinh dị',
  classics: 'Kinh điển',
  classic: 'Kinh điển',
  children: 'Thiếu nhi',
  "children's literature": 'Văn học thiếu nhi',
  philosophy: 'Triết học',
  drama: 'Kịch',
  'historical fiction': 'Tiểu thuyết lịch sử',
  novel: 'Tiểu thuyết',
  'short stories': 'Truyện ngắn',
  'non-fiction': 'Phi hư cấu',
  poetry: 'Thơ',
};
export const genreLabel = (genre: string) =>
  genres[genre.toLowerCase()] ?? genre;
