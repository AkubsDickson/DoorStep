import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { OpsService } from './ops.service';

class UpdateFlagsDto {
  @IsOptional()
  @IsBoolean()
  paymentsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  rainModeActive?: boolean;

  @IsOptional()
  @IsBoolean()
  pharmacyCategoryEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  sameDirectionBatchingEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  zoneNorthPilotEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  zoneMarketPilotEnabled?: boolean;

  @IsOptional()
  @IsString()
  serviceNoticeBanner?: string | null;

  @IsString()
  @MinLength(3)
  reason!: string;
}

class TriggerDrillDto {
  @IsIn(['payment_outage', 'matching_starvation', 'clear_all'])
  drill!: 'payment_outage' | 'matching_starvation' | 'clear_all';
}

class DeleteAccountDto {
  @IsString()
  @MinLength(3)
  reason!: string;
}

@ApiTags('Operations, Analytics, Alerts & Privacy')
@Controller()
export class OpsController {
  constructor(private readonly opsService: OpsService) {}

  @Get('public/status-banner')
  @ApiOperation({ summary: 'Public service notice banner & operational flags' })
  getPublicStatus() {
    const flags = this.opsService.getFlags();
    return {
      paymentsEnabled: flags.paymentsEnabled,
      rainModeActive: flags.rainModeActive,
      serviceNoticeBanner: flags.serviceNoticeBanner,
    };
  }

  @Get('admin/ops/flags')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Read operational feature flags and kill-switches' })
  getFlags() {
    return this.opsService.getFlags();
  }

  @Patch('admin/ops/flags')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update operational flags/kill-switches with required audit reason' })
  updateFlags(@Req() req: RequestWithPrincipal, @Body() body: UpdateFlagsDto) {
    const { reason, ...patch } = body;
    return this.opsService.updateFlags(
      req.principal!.userId,
      req.principal!.roles.join(','),
      patch,
      reason,
    );
  }

  @Get('admin/ops/alerts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active operational alerts with runbook references' })
  getAlerts() {
    return this.opsService.getActiveAlerts();
  }

  @Post('admin/ops/drills/simulate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Run simulated payment-outage or matching-starvation drill' })
  triggerDrill(@Req() req: RequestWithPrincipal, @Body() body: TriggerDrillDto) {
    return this.opsService.triggerDrill(
      req.principal!.userId,
      req.principal!.roles.join(','),
      body.drill,
    );
  }

  @Get('admin/metrics/pilot')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Aggregate pilot KPIs and unit-economics metrics (zero PII)' })
  getPilotMetrics() {
    return this.opsService.getPilotMetrics();
  }

  @Post('me/delete-request')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request account deletion under Ghana Data Protection Act (Act 843)' })
  requestDeletion(@Req() req: RequestWithPrincipal, @Body() body: DeleteAccountDto) {
    return this.opsService.requestAccountDeletion(req.principal!.userId, body.reason);
  }
}
