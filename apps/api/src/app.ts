import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { createHealthRouter } from './routes/health.routes';

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use('/api', createHealthRouter());

  app.use((_request, response) => {
    response.status(404).json({ error: 'Not found' });
  });

  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    _request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    const isClientStatus = (status: unknown): status is number =>
      typeof status === 'number' &&
      Number.isInteger(status) &&
      status >= 400 &&
      status <= 499;

    if (typeof error === 'object' && error !== null) {
      const status =
        'status' in error && isClientStatus(error.status)
          ? error.status
          : 'statusCode' in error && isClientStatus(error.statusCode)
            ? error.statusCode
            : undefined;

      if (status !== undefined) {
        const isInvalidJson =
          status === 400 &&
          error instanceof SyntaxError &&
          'type' in error &&
          error.type === 'entity.parse.failed';
        const message = isInvalidJson
          ? 'Invalid JSON'
          : 'expose' in error &&
              error.expose === true &&
              'message' in error &&
              typeof error.message === 'string'
            ? error.message
            : 'Bad request';

        response.status(status).json({ error: message });
        return;
      }
    }

    console.error(error);
    response.status(500).json({ error: 'Internal server error' });
  };

  app.use(errorHandler);
  return app;
}
