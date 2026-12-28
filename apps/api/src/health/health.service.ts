import { Injectable } from '@nestjs/common';
import { inspectEnvironment } from '@doorstep/config';
import type { HealthResponseDto } from '@doorstep/api-contracts';

@Injectable()
export class HealthService {
  getHealth(): HealthResponseDto {
    const summary = inspectEnvironment(process.env);

    return {
      status: 'ok',
      service: 'doorstep-api',
      version: '0.1.0',
      environment: summary.appEnv,
      timestampUtc: new Date().toISOString(),
      checks: {
        database: summary.databaseConfigured ? 'configured' : 'unconfigured',
        redis: summary.redisConfigured ? 'configured' : 'unconfigured',
        objectStorage: summary.objectStorageConfigured ? 'configured' : 'unconfigured',
        errorTracking: summary.sentryConfigured ? 'configured' : 'unconfigured',
      },
      phase: 'phase-0-foundations',
    };
  }
}
