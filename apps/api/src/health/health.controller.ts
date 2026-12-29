import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthResponseDto } from '@doorstep/api-contracts';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Live service and backing-dependency readiness check (Postgres, Redis, R2/S3)' })
  @ApiOkResponse({ description: 'Returns API environment and backing-service health status' })
  check(): Promise<HealthResponseDto> {
    return this.healthService.getLiveHealth();
  }
}
