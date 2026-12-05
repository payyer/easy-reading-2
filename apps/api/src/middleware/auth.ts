import type { RequestHandler } from 'express';
import type { User } from '@easyreading/shared';
import { AuthService, unauthorized } from '../services/auth.service';
import { ApiError } from './http';
export const requireAuth =
  (auth: AuthService): RequestHandler =>
  (req, res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '');
    if (!match) throw unauthorized();
    res.locals.user = auth.verify(match[1]!);
    next();
  };
export const requireRole =
  (role: User['role']): RequestHandler =>
  (_req, res, next) => {
    if (!res.locals.user) throw unauthorized();
    if (res.locals.user.role !== role)
      throw new ApiError(403, 'FORBIDDEN', 'This action is not allowed');
    next();
  };
