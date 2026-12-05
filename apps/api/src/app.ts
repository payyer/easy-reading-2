import express from 'express';
import { ClaudeProvider, type LLMProvider } from '@easyreading/content-core';
import {
  PrismaAdminRepository,
  type AdminRepository,
} from './repositories/admin.repository';
import { AdminService } from './services/admin.service';
import { createAdminRouter } from './routes/admin.routes';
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
import {
  PrismaUserRepository,
  type UserRepository,
} from './repositories/user.repository';
import { AuthService } from './services/auth.service';
import { MeService } from './services/me.service';
import { createUserRouter } from './routes/user.routes';
import {
  GoogleIdTokenVerifier,
  type GoogleVerifier,
} from './services/google-verifier';

export interface AppDependencies {
  repository?: CatalogRepository;
  adminRepository?: AdminRepository;
  llmProvider?: Pick<LLMProvider, 'generate'>;
  config?: Partial<ApiConfig>;
  userRepository?: UserRepository;
  googleVerifier?: GoogleVerifier;
  now?: () => Date;
}
export function createApp(dependencies: AppDependencies = {}): express.Express {
  const config = { ...env, ...dependencies.config };
  if (config.NODE_ENV === 'production' && !config.GOOGLE_CLIENT_ID)
    throw new Error('GOOGLE_CLIENT_ID is required in production');
  if (
    config.NODE_ENV === 'production' &&
    (!config.JWT_SECRET || config.JWT_SECRET.length < 32)
  )
    throw new Error(
      'JWT_SECRET must contain at least 32 characters in production',
    );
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
  app.use(['/api/auth', '/api/me', '/api/admin'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(
    '/api',
    rateLimit({
      windowMs: config.RATE_LIMIT_WINDOW_MS,
      limit: config.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (req) =>
        (req.method === 'GET' && req.path === '/health') ||
        /^\/admin\/chapters\/[^/]+\/regenerate$/.test(req.path),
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
  app.use('/api/admin', express.json({ limit: '2mb' }));
  app.use(express.json());
  const catalog = dependencies.repository ?? new PrismaCatalogRepository();
  const users = dependencies.userRepository ?? new PrismaUserRepository();
  const auth = new AuthService(
    users,
    config.JWT_SECRET,
    dependencies.googleVerifier ??
      new GoogleIdTokenVerifier(config.GOOGLE_CLIENT_ID),
    dependencies.now,
  );
  const provider =
    dependencies.llmProvider ??
    (config.ANTHROPIC_API_KEY
      ? new ClaudeProvider(config.LLM_MODEL, config.ANTHROPIC_API_KEY)
      : undefined);
  app.use(
    '/api/admin',
    createAdminRouter(
      auth,
      new AdminService(
        dependencies.adminRepository ?? new PrismaAdminRepository(),
        provider,
      ),
      config,
    ),
  );
  app.use(
    '/api',
    createUserRouter(auth, new MeService(users, catalog), config),
  );
  app.use('/api', createHealthRouter());
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use('/api', createCatalogRouter(catalog));
  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'Not found');
  });
  app.use(errorHandler(logger));
  return app;
}
