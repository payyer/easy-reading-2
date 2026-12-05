import type { SaveWord, ProfilePatch } from '@easyreading/shared';
import type { CatalogRepository } from '../repositories/catalog.repository';
import type { UserRepository } from '../repositories/user.repository';
import { ApiError } from '../middleware/http';
import { publicUser, unauthorized } from './auth.service';
const missing = () => new ApiError(404, 'NOT_FOUND', 'Not found');
export class MeService {
  constructor(
    private readonly users: UserRepository,
    private readonly catalog: CatalogRepository,
  ) {}
  async words(id: string, after?: string) {
    const rows = await this.users.words(id, after);
    return {
      data: rows.slice(0, 100),
      next: rows.length > 100 ? rows[99]!.word : null,
    };
  }
  async saveWord(id: string, input: SaveWord) {
    if (input.chapterId && !(await this.catalog.findChapter(input.chapterId)))
      throw missing();
    return this.users.saveWord(id, input);
  }
  async masterWord(id: string, word: string, mastered: boolean) {
    const row = await this.users.masterWord(id, word, mastered);
    if (!row) throw missing();
    return row;
  }
  async deleteWord(id: string, word: string) {
    await this.users.deleteWord(id, word);
    return { ok: true as const };
  }
  async profile(id: string) {
    const user = await this.users.getUser(id);
    if (!user) throw unauthorized();
    return publicUser(user);
  }
  async update(id: string, patch: ProfilePatch) {
    await this.profile(id);
    return publicUser(await this.users.updateUser(id, patch));
  }
  async progress(id: string, chapterId: string, percent?: number) {
    if (!(await this.catalog.findChapter(chapterId))) throw missing();
    return percent === undefined
      ? this.users.getProgress(id, chapterId)
      : this.users.putProgress(id, chapterId, percent);
  }
  continueReading(id: string) {
    return this.users.continueReading(id);
  }
  bookmarks(id: string) {
    return this.users.bookmarks(id);
  }
  async bookmark(id: string, slug: string, enabled: boolean) {
    if (!(await this.users.bookmark(id, slug, enabled))) throw missing();
    return { ok: true as const };
  }
}
