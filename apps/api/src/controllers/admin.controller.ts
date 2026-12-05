import { z } from 'zod';
import type { RequestHandler } from 'express';
import {
  adminBookInputSchema,
  adminBookPatchSchema,
  adminSummaryInputSchema,
  adminSummaryPatchSchema,
  adminChapterInputSchema,
  adminChapterPatchSchema,
  adminIdParamsSchema,
  adminPageSchema,
  adminQualityQuerySchema,
} from '@easyreading/shared';
import type { AdminService } from '../services/admin.service';
export function adminController(service: AdminService) {
  const id = (params: unknown) => adminIdParamsSchema.parse(params).id;
  const endpoint = (handler: RequestHandler) => handler;
  return {
    books: endpoint(async (req, res) => {
      const { page, limit } = adminPageSchema.parse(req.query);
      const result = await service.repository.listBooks(page, limit);
      res.json({
        data: result.data,
        meta: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    }),
    book: endpoint(async (req, res) => {
      res.json({ data: await service.book(id(req.params)) });
    }),
    createBook: endpoint(async (req, res) => {
      res.status(201).json({
        data: await service.createBook(adminBookInputSchema.parse(req.body)),
      });
    }),
    updateBook: endpoint(async (req, res) => {
      res.json({
        data: await service.updateBook(
          id(req.params),
          adminBookPatchSchema.parse(req.body),
        ),
      });
    }),
    deleteBook: endpoint(async (req, res) => {
      await service.deleteBook(id(req.params));
      res.json({ data: { ok: true } });
    }),
    summaries: endpoint(async (req, res) => {
      res.json({ data: await service.summaries(id(req.params)) });
    }),
    createSummary: endpoint(async (req, res) => {
      res.status(201).json({
        data: await service.createSummary(
          id(req.params),
          adminSummaryInputSchema.parse(req.body),
        ),
      });
    }),
    updateSummary: endpoint(async (req, res) => {
      res.json({
        data: await service.updateSummary(
          id(req.params),
          adminSummaryPatchSchema.parse(req.body).overview,
        ),
      });
    }),
    deleteSummary: endpoint(async (req, res) => {
      await service.deleteSummary(id(req.params));
      res.json({ data: { ok: true } });
    }),
    chapter: endpoint(async (req, res) => {
      res.json({ data: await service.chapter(id(req.params)) });
    }),
    createChapter: endpoint(async (req, res) => {
      res.status(201).json({
        data: await service.createChapter(
          id(req.params),
          adminChapterInputSchema.parse(req.body),
        ),
      });
    }),
    updateChapter: endpoint(async (req, res) => {
      res.json({
        data: await service.updateChapter(
          id(req.params),
          adminChapterPatchSchema.parse(req.body),
        ),
      });
    }),
    deleteChapter: endpoint(async (req, res) => {
      await service.deleteChapter(id(req.params));
      res.json({ data: { ok: true } });
    }),
    quality: endpoint(async (req, res) => {
      const q = adminQualityQuerySchema.parse(req.query);
      res.json(await service.quality(q.page, q.limit, q.failingOnly));
    }),
    regenerate: endpoint(async (req, res) => {
      const chapterId = id(req.params);
      if (req.body !== undefined) {
        z.object({}).strict().parse(req.body);
      }
      res.json({ data: await service.regenerate(chapterId) });
    }),
  };
}
