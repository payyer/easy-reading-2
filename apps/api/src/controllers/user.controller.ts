import type { RequestHandler, CookieOptions } from 'express';
import {
  wordsQuerySchema,
  saveWordSchema,
  wordParamsSchema,
  masteredInputSchema,
  googleSignInSchema,
  profilePatchSchema,
  progressInputSchema,
  chapterParamsSchema,
  bookParamsSchema,
  emptyQuerySchema,
} from '@easyreading/shared';
import type { AuthService } from '../services/auth.service';
import type { MeService } from '../services/me.service';
import { unauthorized } from '../services/auth.service';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api/auth',
};
function cookie(header?: string) {
  return (
    header
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('refresh='))
      ?.slice(8) ?? ''
  );
}
export function authController(service: AuthService) {
  const google: RequestHandler = async (req, res) => {
    const result = await service.google(
      googleSignInSchema.parse(req.body).credential,
    );
    res.cookie('refresh', result.refresh, {
      ...cookieOptions,
      expires: result.expires,
    });
    res.json({ data: result.data });
  };
  const refresh: RequestHandler = async (req, res) => {
    emptyQuerySchema.parse(req.body ?? {});
    try {
      const value = cookie(req.headers.cookie);
      if (!value) throw unauthorized();
      const result = await service.refresh(value);
      res.cookie('refresh', result.refresh, {
        ...cookieOptions,
        expires: result.expires,
      });
      res.json({ data: result.data });
    } catch (error) {
      if (error instanceof Error && 'status' in error && error.status === 401)
        res.clearCookie('refresh', cookieOptions);
      throw error;
    }
  };
  const logout: RequestHandler = async (req, res) => {
    emptyQuerySchema.parse(req.body ?? {});
    await service.logout(cookie(req.headers.cookie));
    res.clearCookie('refresh', cookieOptions);
    res.json({ data: { ok: true } });
  };
  return {
    google,
    refresh,
    logout,
  };
}
export function meController(service: MeService) {
  const profile: RequestHandler = async (_req, res) => {
    res.json({ data: await service.profile(res.locals.user.id) });
  };
  const update: RequestHandler = async (req, res) => {
    res.json({
      data: await service.update(
        res.locals.user.id,
        profilePatchSchema.parse(req.body),
      ),
    });
  };
  const progress: RequestHandler = async (req, res) => {
    const { id } = chapterParamsSchema.parse({ id: req.params.chapterId });
    const percent =
      req.method === 'PUT'
        ? progressInputSchema.parse(req.body).progressPercent
        : undefined;
    res.json({ data: await service.progress(res.locals.user.id, id, percent) });
  };
  const continueReading: RequestHandler = async (_req, res) => {
    res.json({ data: await service.continueReading(res.locals.user.id) });
  };
  const bookmarks: RequestHandler = async (_req, res) => {
    res.json({ data: await service.bookmarks(res.locals.user.id) });
  };
  const bookmark: RequestHandler = async (req, res) => {
    emptyQuerySchema.parse(req.body ?? {});
    res.json({
      data: await service.bookmark(
        res.locals.user.id,
        bookParamsSchema.parse(req.params).slug,
        req.method === 'PUT',
      ),
    });
  };
  const words: RequestHandler = async (req, res) => {
    res.json(
      await service.words(
        res.locals.user.id,
        wordsQuerySchema.parse(req.query).after,
      ),
    );
  };
  const saveWord: RequestHandler = async (req, res) => {
    res.json({
      data: await service.saveWord(
        res.locals.user.id,
        saveWordSchema.parse(req.body),
      ),
    });
  };
  const masterWord: RequestHandler = async (req, res) => {
    res.json({
      data: await service.masterWord(
        res.locals.user.id,
        wordParamsSchema.parse(req.params).word,
        masteredInputSchema.parse(req.body).mastered,
      ),
    });
  };
  const deleteWord: RequestHandler = async (req, res) => {
    emptyQuerySchema.parse(req.body ?? {});
    res.json({
      data: await service.deleteWord(
        res.locals.user.id,
        wordParamsSchema.parse(req.params).word,
      ),
    });
  };
  return {
    words,
    saveWord,
    masterWord,
    deleteWord,
    profile,
    update,
    progress,
    continueReading,
    bookmarks,
    bookmark,
  };
}
