import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';
import { HealthService } from '../services/health.service';

export function createHealthRouter(): Router {
  const router = Router();
  const controller = new HealthController(new HealthService());
  router.get('/health', controller.getHealth);
  return router;
}
