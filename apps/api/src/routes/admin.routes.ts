import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { ApiConfig } from '../config/env';
import { requireAuth, requireRole } from '../middleware/auth';
import type { AuthService } from '../services/auth.service';
import type { AdminService } from '../services/admin.service';
import { adminController } from '../controllers/admin.controller';
export function createAdminRouter(
  auth: AuthService,
  service: AdminService,
  config: ApiConfig,
) {
  const router = Router();
  router.use(requireAuth(auth), requireRole('ADMIN'));
  const c = adminController(service);
  router.get('/books', c.books);
  router.post('/books', c.createBook);
  router.get('/books/:id', c.book);
  router.patch('/books/:id', c.updateBook);
  router.delete('/books/:id', c.deleteBook);
  router.get('/books/:id/summaries', c.summaries);
  router.post('/books/:id/summaries', c.createSummary);
  router.patch('/summaries/:id', c.updateSummary);
  router.delete('/summaries/:id', c.deleteSummary);
  router.post('/summaries/:id/chapters', c.createChapter);
  router.get('/chapters/:id', c.chapter);
  router.patch('/chapters/:id', c.updateChapter);
  router.delete('/chapters/:id', c.deleteChapter);
  router.get('/quality', c.quality);
  router.post(
    '/chapters/:id/regenerate',
    rateLimit({
      windowMs: config.AI_RATE_LIMIT_WINDOW_MS,
      limit: config.AI_RATE_LIMIT_MAX,
      keyGenerator: (_req, res) => res.locals.user.id,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Đã vượt giới hạn tạo lại bằng AI. Vui lòng thử lại sau.',
          },
        });
      },
    }),
    c.regenerate,
  );
  return router;
}
