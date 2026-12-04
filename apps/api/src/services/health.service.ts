import type { HealthResponse } from '@easyreading/shared';

export class HealthService {
  getHealth(): HealthResponse {
    return { status: 'ok' };
  }
}
