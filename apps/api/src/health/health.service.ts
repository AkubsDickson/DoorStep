import { Injectable, Optional } from '@nestjs/common';
import { inspectEnvironment } from '@doorstep/config';
import type { HealthResponseDto, ServiceDependencyStatus } from '@doorstep/api-contracts';
import Redis from 'ioredis';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class HealthService {
  constructor(@Optional() private readonly databaseService?: DatabaseService) {}

  private async checkRedisStatus(): Promise<ServiceDependencyStatus> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) return 'unconfigured';
    const client = new Redis(redisUrl, {
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
      lazyConnect: true,
    });
    try {
      await client.connect();
      const pong = await client.ping();
      return pong === 'PONG' ? 'ok' : 'degraded';
    } catch {
      return 'degraded';
    } finally {
      client.disconnect();
    }
  }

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

  async getLiveHealth(): Promise<HealthResponseDto> {
    const summary = inspectEnvironment(process.env);
    const dbStatus: ServiceDependencyStatus = this.databaseService
      ? await this.databaseService.ping()
      : summary.databaseConfigured
        ? 'configured'
        : 'unconfigured';
    const redisStatus = await this.checkRedisStatus();
    const overallStatus =
      dbStatus === 'degraded' || redisStatus === 'degraded' ? 'degraded' : 'ok';

    return {
      status: overallStatus,
      service: 'doorstep-api',
      version: '0.1.0',
      environment: summary.appEnv,
      timestampUtc: new Date().toISOString(),
      checks: {
        database: dbStatus,
        redis: redisStatus,
        objectStorage: summary.objectStorageConfigured ? 'configured' : 'unconfigured',
        errorTracking: summary.sentryConfigured ? 'configured' : 'unconfigured',
      },
      phase: 'phase-0-foundations',
    };
  }
}
