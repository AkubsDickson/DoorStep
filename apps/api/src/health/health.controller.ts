import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthResponseDto } from '@doorstep/api-contracts';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Phase 0 service and dependency readiness check' })
  @ApiOkResponse({ description: 'Returns API environment and backing-service configuration status' })
  check(): HealthResponseDto {
    return this.healthService.getHealth();
  }
}
