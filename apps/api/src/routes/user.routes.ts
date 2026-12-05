import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { emptyQuerySchema } from '@easyreading/shared';
import type { ApiConfig } from '../config/env';
import type { AuthService } from '../services/auth.service';
import type { MeService } from '../services/me.service';
import { authController, meController } from '../controllers/user.controller';
import { requireAuth } from '../middleware/auth';
import { ApiError } from '../middleware/http';
export function createUserRouter(
  auth: AuthService,
  me: MeService,
  config: ApiConfig,
) {
  const router = Router();
  router.use(['/auth', '/me'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(['/auth', '/me'], (req, _res, next) => {
    if (
      !(req.baseUrl === '/api/me' && req.path === '/words') ||
      req.method !== 'GET'
    )
      emptyQuerySchema.parse(req.query);
    next();
  });
  router.use('/auth', (req, _res, next) => {
    if (req.headers.origin && !config.CORS_ORIGIN.includes(req.headers.origin))
      throw new ApiError(403, 'FORBIDDEN', 'Origin is not allowed');
    next();
  });
  const limiter = rateLimit({
    windowMs: config.AUTH_RATE_LIMIT_WINDOW_MS,
    limit: config.AUTH_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many sign-in attempts; try again later',
        },
      });
    },
  });
  const a = authController(auth);
  router.post('/auth/google', limiter, a.google);
  router.post('/auth/refresh', a.refresh);
  router.post('/auth/logout', a.logout);
  router.use('/me', requireAuth(auth));
  const m = meController(me);
  router.get('/me/words', m.words);
  router.put('/me/words', m.saveWord);
  router.patch('/me/words/:word', m.masterWord);
  router.delete('/me/words/:word', m.deleteWord);
  router.get('/me', m.profile);
  router.patch('/me', m.update);
  router.get('/me/progress/:chapterId', m.progress);
  router.put('/me/progress/:chapterId', m.progress);
  router.get('/me/continue-reading', m.continueReading);
  router.get('/me/bookmarks', m.bookmarks);
  router.put('/me/bookmarks/:slug', m.bookmark);
  router.delete('/me/bookmarks/:slug', m.bookmark);
  return router;
}
