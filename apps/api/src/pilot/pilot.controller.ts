import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { PilotService, type PilotIncident } from './pilot.service';

class VendorChecklistDto {
  @IsOptional()
  @IsBoolean()
  agreementSigned?: boolean;

  @IsOptional()
  @IsBoolean()
  trainingCompleted?: boolean;

  @IsOptional()
  @IsBoolean()
  qrAndSealsIssued?: boolean;

  @IsOptional()
  @IsBoolean()
  testJobCompleted?: boolean;

  @IsOptional()
  @IsBoolean()
  licenceChecked?: boolean;
}

class StepperChecklistDto {
  @IsOptional()
  @IsBoolean()
  codeOfConductAccepted?: boolean;

  @IsOptional()
  @IsBoolean()
  trainingQuizPassed?: boolean;

  @IsOptional()
  @IsBoolean()
  momoVerified?: boolean;

  @IsOptional()
  @IsBoolean()
  testJobCompleted?: boolean;
}

class CreateIncidentDto {
  @IsIn(['sev1_critical', 'sev2_high', 'sev3_medium', 'sev4_low'])
  severity!: PilotIncident['severity'];

  @IsString()
  @MinLength(2)
  category!: string;

  @IsString()
  @MinLength(5)
  summary!: string;

  @IsString()
  @MinLength(2)
  owner!: string;
}

class UpdateIncidentDto {
  @IsIn(['mitigated', 'closed'])
  status!: 'mitigated' | 'closed';

  @IsString()
  @MinLength(3)
  resolutionNotes!: string;
}

class SubmitFeedbackDto {
  @IsIn(['recipient', 'vendor', 'stepper'])
  role!: 'recipient' | 'vendor' | 'stepper';

  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsString()
  @MinLength(3)
  comment!: string;

  @IsOptional()
  @IsBoolean()
  testimonialConsent?: boolean;
}

@ApiTags('Closed Pilot Operations & Reporting')
@Controller()
export class PilotController {
  constructor(private readonly pilotService: PilotService) {}

  @Get('admin/pilot/config')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'verification_reviewer', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get locked closed-pilot configuration and limits' })
  getConfig() {
    return this.pilotService.getClosedPilotConfig();
  }

  @Get('admin/pilot/checklists/vendor/:vendorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  getVendorChecklist(@Param('vendorId') vendorId: string) {
    return this.pilotService.getVendorChecklist(vendorId);
  }

  @Patch('admin/pilot/checklists/vendor/:vendorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  updateVendorChecklist(
    @Req() req: RequestWithPrincipal,
    @Param('vendorId') vendorId: string,
    @Body() body: VendorChecklistDto,
  ) {
    return this.pilotService.upsertVendorChecklist(
      vendorId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body,
    );
  }

  @Get('admin/pilot/checklists/stepper/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  getStepperChecklist(@Param('userId') userId: string) {
    return this.pilotService.getStepperChecklist(userId);
  }

  @Patch('admin/pilot/checklists/stepper/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  updateStepperChecklist(
    @Req() req: RequestWithPrincipal,
    @Param('userId') userId: string,
    @Body() body: StepperChecklistDto,
  ) {
    return this.pilotService.upsertStepperChecklist(
      userId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body,
    );
  }

  @Post('admin/pilot/incidents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  createIncident(@Req() req: RequestWithPrincipal, @Body() body: CreateIncidentDto) {
    return this.pilotService.createIncident(
      req.principal!.userId,
      req.principal!.roles.join(','),
      body,
    );
  }

  @Get('admin/pilot/incidents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  listIncidents() {
    return this.pilotService.listIncidents();
  }

  @Patch('admin/pilot/incidents/:incidentId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  updateIncident(
    @Req() req: RequestWithPrincipal,
    @Param('incidentId') incidentId: string,
    @Body() body: UpdateIncidentDto,
  ) {
    return this.pilotService.updateIncidentStatus(
      incidentId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body.status,
      body.resolutionNotes,
    );
  }

  @Post('pilot/feedback')
  @ApiOperation({ summary: 'Submit closed-pilot feedback (recipient, vendor, or Stepper)' })
  submitFeedback(@Body() body: SubmitFeedbackDto) {
    return this.pilotService.submitFeedback(body);
  }

  @Get('admin/pilot/feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  listFeedback() {
    return this.pilotService.listFeedback();
  }

  @Get('admin/pilot/reports/daily')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  getDailyReport() {
    return this.pilotService.getDailyReport();
  }

  @Get('admin/pilot/reports/daily.csv')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  getDailyReportCsv() {
    return this.pilotService.getDailyReportCsv();
  }

  @Get('admin/pilot/reports/weekly-review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  getWeeklyReview() {
    return this.pilotService.getWeeklyExpansionReview();
  }
}
