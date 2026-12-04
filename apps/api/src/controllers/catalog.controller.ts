import type { Request, Response } from 'express';
import type {
  BookParams,
  BooksQuery,
  ChapterParams,
  SummaryParams,
} from '@easyreading/shared';
import type { CatalogService } from '../services/catalog.service';

export class CatalogController {
  constructor(private readonly service: CatalogService) {}
  listBooks = async (_req: Request, res: Response) => {
    res.json(await this.service.listBooks(res.locals.query as BooksQuery));
  };
  getBook = async (_req: Request, res: Response) => {
    res.json(
      await this.service.getBook((res.locals.params as BookParams).slug),
    );
  };
  getSummary = async (_req: Request, res: Response) => {
    const { slug, level } = res.locals.params as SummaryParams;
    res.json(await this.service.getSummary(slug, level));
  };
  getChapter = async (_req: Request, res: Response) => {
    res.json(
      await this.service.getChapter((res.locals.params as ChapterParams).id),
    );
  };
  listGenres = async (_req: Request, res: Response) => {
    res.json(await this.service.listGenres());
  };
}
