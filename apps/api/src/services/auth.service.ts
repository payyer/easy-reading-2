import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { User } from '@easyreading/shared';
import type {
  StoredUser,
  UserRepository,
} from '../repositories/user.repository';
import { ApiError } from '../middleware/http';
import type { GoogleVerifier } from './google-verifier';

export function publicUser(user: StoredUser): User {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    preferredLevel: user.preferredLevel,
    role: user.role,
  };
}
export const unauthorized = () =>
  new ApiError(401, 'UNAUTHORIZED', 'Please log in to continue');
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export class AuthService {
  private readonly secret: string;
  constructor(
    private readonly repository: UserRepository,
    secret?: string,
    private readonly googleVerifier?: GoogleVerifier,
    private readonly now = () => new Date(),
  ) {
    this.secret = secret ?? randomBytes(48).toString('hex');
  }
  private token() {
    const value = randomBytes(48).toString('base64url');
    return {
      value,
      record: {
        tokenHash: digest(value),
        userId: '',
        familyId: randomUUID(),
        expiresAt: new Date(this.now().getTime() + 30 * 86400000),
        usedAt: null,
        revokedAt: null,
      },
    };
  }
  private session(user: StoredUser) {
    return {
      user: publicUser(user),
      accessToken: jwt.sign({ role: user.role }, this.secret, {
        algorithm: 'HS256',
        subject: user.id,
        expiresIn: '15m',
        issuer: 'easyreading',
        audience: 'easyreading-web',
      }),
    };
  }
  verify(token: string): { id: string; role: User['role'] } {
    try {
      const payload = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        issuer: 'easyreading',
        audience: 'easyreading-web',
      });
      if (
        typeof payload === 'string' ||
        typeof payload.sub !== 'string' ||
        !['USER', 'ADMIN'].includes(payload.role)
      )
        throw unauthorized();
      return { id: payload.sub, role: payload.role as User['role'] };
    } catch {
      throw unauthorized();
    }
  }
  private async start(user: StoredUser) {
    const token = this.token();
    await this.repository.addRefresh({ ...token.record, userId: user.id });
    return {
      data: this.session(user),
      refresh: token.value,
      expires: token.record.expiresAt,
    };
  }
  async google(credential: string) {
    if (!this.googleVerifier)
      throw new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Google sign-in is not configured',
      );
    const identity = await this.googleVerifier.verify(credential);
    let user = await this.repository.findGoogleUser(identity.sub);
    const uniqueConflict = (error: unknown) =>
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002';
    if (!user) {
      const displayName = (
        identity.name?.trim() ||
        identity.email.split('@')[0] ||
        'Reader'
      ).slice(0, 80);
      try {
        user = await this.repository.createUser({
          googleSub: identity.sub,
          email: identity.email,
          displayName,
        });
      } catch (error) {
        if (!uniqueConflict(error)) throw error;
        // A competing first login can win either unique index. Re-read only by
        // Google's immutable subject, never link accounts using an email match.
        user = await this.repository.findGoogleUser(identity.sub);
        if (!user)
          throw new ApiError(
            409,
            'CONFLICT',
            'This email belongs to another account',
          );
      }
    }
    if (user.email !== identity.email) {
      try {
        user = await this.repository.updateEmail(user.id, identity.email);
      } catch (error) {
        if (!uniqueConflict(error))
          throw error; /* Keep the existing email on a collision; identity remains the same subject. */
      }
    }
    return this.start(user);
  }
  async refresh(value: string) {
    const token = this.token();
    const result = await this.repository.rotate(
      digest(value),
      token.record,
      this.now(),
    );
    if (result.status === 'conflict')
      throw new ApiError(
        409,
        'REFRESH_CONFLICT',
        'Session is being refreshed; retry shortly',
      );
    if (result.status !== 'ok') throw unauthorized();
    const user = await this.repository.getUser(result.userId);
    if (!user) throw unauthorized();
    return {
      data: this.session(user),
      refresh: token.value,
      expires: token.record.expiresAt,
    };
  }
  async logout(value: string) {
    await this.repository.revoke(digest(value), this.now());
  }
}
