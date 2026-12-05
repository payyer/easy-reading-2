import type {
  SaveWord,
  SavedWord,
  Book,
  Chapter,
  ContinueReadingItem,
  ProfilePatch,
  Progress,
} from '@easyreading/shared';
import type {
  RefreshRecord,
  Rotation,
  StoredUser,
  UserRepository,
} from '../repositories/user.repository';
/** Test adapter; production always uses PrismaUserRepository. */
export class MemoryUserRepository implements UserRepository {
  vocabulary = new Map<string, SavedWord>();
  async words(userId: string, after?: string) {
    return [...this.vocabulary.entries()]
      .filter(
        ([key, row]) =>
          key.startsWith(userId + ':') && (!after || row.word > after),
      )
      .map(([, row]) => row)
      .sort((a, b) => (a.word < b.word ? -1 : 1))
      .slice(0, 101);
  }
  async saveWord(userId: string, input: SaveWord) {
    const key = userId + ':' + input.word;
    const row = {
      ...input,
      mastered: this.vocabulary.get(key)?.mastered ?? false,
    };
    this.vocabulary.set(key, row);
    return row;
  }
  async masterWord(userId: string, word: string, mastered: boolean) {
    const row = this.vocabulary.get(userId + ':' + word);
    if (!row) return null;
    row.mastered = mastered;
    return row;
  }
  async deleteWord(userId: string, word: string) {
    this.vocabulary.delete(userId + ':' + word);
  }
  users = new Map<string, StoredUser>();
  tokens = new Map<string, RefreshRecord>();
  progress = new Map<string, Progress>();
  saved = new Map<string, Set<string>>();
  constructor(
    private readonly books: Book[] = [],
    private readonly chapters: Chapter[] = [],
  ) {}
  async findGoogleUser(googleSub: string) {
    return (
      [...this.users.values()].find((u) => u.googleSub === googleSub) ?? null
    );
  }
  async getUser(id: string) {
    return this.users.get(id) ?? null;
  }
  async createUser(
    input: Pick<StoredUser, 'email' | 'googleSub' | 'displayName'>,
  ) {
    if (
      [...this.users.values()].some(
        (u) => u.email === input.email || u.googleSub === input.googleSub,
      )
    )
      throw Object.assign(new Error('Duplicate'), { code: 'P2002' });
    const user: StoredUser = {
      ...input,
      id: String(this.users.size + 1),
      role: 'USER',
      preferredLevel: 'BEGINNER',
    };
    this.users.set(user.id, user);
    return user;
  }
  async updateEmail(id: string, email: string) {
    if ([...this.users.values()].some((u) => u.id !== id && u.email === email))
      throw Object.assign(new Error('Duplicate'), { code: 'P2002' });
    const user = { ...this.users.get(id)!, email };
    this.users.set(id, user);
    return user;
  }
  async updateUser(id: string, patch: ProfilePatch) {
    const user = { ...this.users.get(id)!, ...patch };
    this.users.set(id, user);
    return user;
  }
  async addRefresh(record: RefreshRecord) {
    this.tokens.set(record.tokenHash, record);
  }
  async rotate(
    hash: string,
    replacement: RefreshRecord,
    now: Date,
  ): Promise<Rotation> {
    const token = this.tokens.get(hash);
    if (!token || token.revokedAt) return { status: 'invalid' };
    if (token.usedAt) {
      if (now.getTime() - token.usedAt.getTime() <= 10000)
        return { status: 'conflict' };
      this.revokeFamily(token.familyId, now);
      return { status: 'reuse' };
    }
    if (token.expiresAt <= now) return { status: 'invalid' };
    token.usedAt = now;
    this.tokens.set(replacement.tokenHash, {
      ...replacement,
      userId: token.userId,
      familyId: token.familyId,
    });
    return { status: 'ok', userId: token.userId };
  }
  private revokeFamily(familyId: string, now: Date) {
    for (const token of this.tokens.values())
      if (token.familyId === familyId) token.revokedAt = now;
  }
  async revoke(hash: string, now: Date) {
    const token = this.tokens.get(hash);
    if (token) this.revokeFamily(token.familyId, now);
  }
  async getProgress(userId: string, chapterId: string) {
    return this.progress.get(`${userId}:${chapterId}`) ?? null;
  }
  async putProgress(
    userId: string,
    chapterId: string,
    progressPercent: number,
  ) {
    const row = {
      chapterId,
      progressPercent,
      updatedAt: new Date().toISOString(),
    };
    this.progress.set(`${userId}:${chapterId}`, row);
    return row;
  }
  async listProgress(userId: string) {
    return [...this.progress.entries()]
      .filter(([key]) => key.startsWith(`${userId}:`))
      .map(([, value]) => value)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async continueReading(userId: string): Promise<ContinueReadingItem[]> {
    const seen = new Set<string>();
    const result: ContinueReadingItem[] = [];
    for (const row of await this.listProgress(userId)) {
      let chapter = this.chapters.find((c) => c.id === row.chapterId);
      if (!chapter || seen.has(chapter.book.slug)) continue;
      seen.add(chapter.book.slug);
      if (row.progressPercent >= 98)
        chapter = this.chapters.find((c) => c.id === chapter!.nextChapterId);
      if (!chapter) continue;
      result.push({
        chapterId: chapter.id,
        title: chapter.title,
        book: chapter.book,
        level: chapter.level,
        progressPercent: row.progressPercent >= 98 ? 0 : row.progressPercent,
      });
      if (result.length === 12) break;
    }
    return result;
  }
  async bookmarks(userId: string) {
    return this.books.filter((b) => this.saved.get(userId)?.has(b.slug));
  }
  async bookmark(userId: string, slug: string, enabled: boolean) {
    if (!this.books.some((b) => b.slug === slug)) return false;
    const saved = this.saved.get(userId) ?? new Set<string>();
    if (enabled) saved.add(slug);
    else saved.delete(slug);
    this.saved.set(userId, saved);
    return true;
  }
}
