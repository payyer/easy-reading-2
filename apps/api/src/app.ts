import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import type { ApiConfig } from './config/env';
import { createLogger } from './config/logger';
import { ApiError, errorHandler } from './middleware/http';
import { PrismaCatalogRepository } from './repositories/catalog.repository';
import type { CatalogRepository } from './repositories/catalog.repository';
import { createCatalogRouter } from './routes/catalog.routes';
import { createHealthRouter } from './routes/health.routes';
import { openApiDocument } from './openapi';

export interface AppDependencies {
  repository?: CatalogRepository;
  config?: Partial<ApiConfig>;
}
export function createApp(dependencies: AppDependencies = {}): express.Express {
  const config = { ...env, ...dependencies.config };
  const logger = createLogger(config);
  const app = express();
  app.disable('x-powered-by');
  // When enabled, trust only the nearest proxy, never arbitrary forwarded chains.
  app.set('trust proxy', config.TRUST_PROXY ? 1 : false);
  app.use(pinoHttp({ logger }));
  // Swagger uses an inline initializer; relax only its script directive.
  const apiHelmet = helmet();
  const docsHelmet = helmet({
    contentSecurityPolicy: {
      directives: { 'script-src': ["'self'", "'unsafe-inline'"] },
    },
  });
  app.use((req, res, next) =>
    (req.path === '/api/docs' || req.path.startsWith('/api/docs/')
      ? docsHelmet
      : apiHelmet)(req, res, next),
  );
  app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }));
  app.use(
    '/api',
    rateLimit({
      windowMs: config.RATE_LIMIT_WINDOW_MS,
      limit: config.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (req) => req.method === 'GET' && req.path === '/health',
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests; try again later',
          },
        });
      },
    }),
  );
  app.use(express.json());
  app.use('/api', createHealthRouter());
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use(
    '/api',
    createCatalogRouter(
      dependencies.repository ?? new PrismaCatalogRepository(),
    ),
  );
  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'Not found');
  });
  app.use(errorHandler(logger));
  return app;
}
