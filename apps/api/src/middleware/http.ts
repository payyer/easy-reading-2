import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z } from 'zod';
import type { ErrorCode } from '@easyreading/shared';
import type { Logger } from 'pino';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
export function validate(
  schema: z.ZodType,
  source: 'params' | 'query',
): RequestHandler {
  return (req, res, next) => {
    res.locals[source] = schema.parse(req[source]);
    next();
  };
}
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request input',
          details: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
      return;
    }
    if (error instanceof ApiError) {
      res
        .status(error.status)
        .json({ error: { code: error.code, message: error.message } });
      return;
    }
    if (typeof error === 'object' && error !== null) {
      const value = error as {
        status?: unknown;
        statusCode?: unknown;
        type?: unknown;
        expose?: unknown;
        message?: unknown;
      };
      const isClientStatus = (s: unknown): s is number =>
        typeof s === 'number' && Number.isInteger(s) && s >= 400 && s <= 499;
      const status = isClientStatus(value.status)
        ? value.status
        : isClientStatus(value.statusCode)
          ? value.statusCode
          : undefined;
      if (status !== undefined) {
        const code =
          value.type === 'entity.parse.failed'
            ? 'INVALID_JSON'
            : status === 413
              ? 'PAYLOAD_TOO_LARGE'
              : 'BAD_REQUEST';
        const message =
          code === 'INVALID_JSON'
            ? 'Invalid JSON'
            : value.expose === true && typeof value.message === 'string'
              ? value.message
              : 'Bad request';
        res.status(status).json({ error: { code, message } });
        return;
      }
    }
    // Never serialize database errors or request payloads into a response.
    // Prisma errors can embed auth write values. Do not serialize them on user routes.
    if (/^\/api\/(auth|me|admin)(\/|$)/.test(req.path))
      logger.error('Unhandled API error');
    else logger.error({ err: error }, 'Unhandled API error');
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
  };
}
