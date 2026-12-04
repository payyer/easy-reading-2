import type { Request, Response } from 'express';
import type { HealthResponse } from '@easyreading/shared';
import { HealthService } from '../services/health.service';

export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  getHealth = (_request: Request, response: Response<HealthResponse>): void => {
    response.status(200).json(this.healthService.getHealth());
  };
}
