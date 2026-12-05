import type { ProfilePatch } from '@easyreading/shared';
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
