import { Router } from 'express';
import {
  bookParamsSchema,
  booksQuerySchema,
  chapterParamsSchema,
  emptyQuerySchema,
  summaryParamsSchema,
} from '@easyreading/shared';
import { CatalogController } from '../controllers/catalog.controller';
import { CatalogService } from '../services/catalog.service';
import type { CatalogRepository } from '../repositories/catalog.repository';
import { validate } from '../middleware/http';

export function createCatalogRouter(repository: CatalogRepository): Router {
  const router = Router();
  const controller = new CatalogController(new CatalogService(repository));
  router.get(
    '/books',
    validate(booksQuerySchema, 'query'),
    controller.listBooks,
  );
  router.get(
    '/books/:slug',
    validate(bookParamsSchema, 'params'),
    validate(emptyQuerySchema, 'query'),
    controller.getBook,
  );
  router.get(
    '/books/:slug/summaries/:level',
    validate(summaryParamsSchema, 'params'),
    validate(emptyQuerySchema, 'query'),
    controller.getSummary,
  );
  router.get(
    '/chapters/:id',
    validate(chapterParamsSchema, 'params'),
    validate(emptyQuerySchema, 'query'),
    controller.getChapter,
  );
  router.get(
    '/genres',
    validate(emptyQuerySchema, 'query'),
    controller.listGenres,
  );
  return router;
}
