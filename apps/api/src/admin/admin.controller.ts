import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
import { AuditLogService } from '../audit/audit-log.service';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { VendorService, type VendorStatus } from '../vendors/vendor.service';
import { VerificationService, type VerificationStatus } from '../verification/verification.service';

class DecisionReasonDto {
  @IsString()
  @MinLength(3)
  reason!: string;
}

@ApiTags('Admin Verification & Audit')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AdminController {
  constructor(
    private readonly verificationService: VerificationService,
    private readonly vendorService: VendorService,
    private readonly auditLogService: AuditLogService,
  ) {}

  @Get('verification/queue')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'List Stepper verification queue' })
  @ApiQuery({ name: 'status', required: false })
  listStepperQueue(@Query('status') status?: VerificationStatus) {
    return this.verificationService.listQueue(status);
  }

  @Get('verification/:caseId')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Get Stepper verification case with expiring signed document links' })
  getStepperCase(@Req() req: RequestWithPrincipal, @Param('caseId') caseId: string) {
    return this.verificationService.getCaseWithSignedDocumentLinks(
      caseId,
      req.principal!.userId,
      req.principal!.roles.join(','),
    );
  }

  @Post('verification/:caseId/approve')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Approve Stepper verification case' })
  approveStepper(
    @Req() req: RequestWithPrincipal,
    @Param('caseId') caseId: string,
    @Body() body: DecisionReasonDto,
  ) {
    return this.verificationService.decideCase(
      caseId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      'approved',
      body.reason,
    );
  }

  @Post('verification/:caseId/reject')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Reject Stepper verification case with reason' })
  rejectStepper(
    @Req() req: RequestWithPrincipal,
    @Param('caseId') caseId: string,
    @Body() body: DecisionReasonDto,
  ) {
    return this.verificationService.decideCase(
      caseId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      'rejected',
      body.reason,
    );
  }

  @Post('verification/:caseId/request-more-evidence')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Request more evidence for Stepper verification case' })
  requestMoreEvidence(
    @Req() req: RequestWithPrincipal,
    @Param('caseId') caseId: string,
    @Body() body: DecisionReasonDto,
  ) {
    return this.verificationService.decideCase(
      caseId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      'more_evidence_required',
      body.reason,
    );
  }

  @Get('vendors/queue')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'List vendor onboarding queue' })
  @ApiQuery({ name: 'status', required: false })
  listVendorQueue(@Query('status') status?: VendorStatus) {
    return this.vendorService.listQueue(status);
  }

  @Get('vendors/:vendorId')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Get vendor onboarding case with expiring signed document links' })
  getVendorCase(@Req() req: RequestWithPrincipal, @Param('vendorId') vendorId: string) {
    return this.vendorService.getVendorWithSignedDocumentLinks(
      vendorId,
      req.principal!.userId,
      req.principal!.roles.join(','),
    );
  }

  @Post('vendors/:vendorId/approve')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Approve vendor' })
  approveVendor(
    @Req() req: RequestWithPrincipal,
    @Param('vendorId') vendorId: string,
    @Body() body: DecisionReasonDto,
  ) {
    return this.vendorService.decideVendor(
      vendorId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      'approved',
      body.reason,
    );
  }

  @Post('vendors/:vendorId/reject')
  @Roles('verification_reviewer', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'Reject vendor with reason' })
  rejectVendor(
    @Req() req: RequestWithPrincipal,
    @Param('vendorId') vendorId: string,
    @Body() body: DecisionReasonDto,
  ) {
    return this.vendorService.decideVendor(
      vendorId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      'rejected',
      body.reason,
    );
  }

  @Get('audit-logs')
  @Roles('support', 'verification_reviewer', 'finance', 'operations_manager', 'super_admin')
  @ApiOperation({ summary: 'List immutable audit logs' })
  listAuditLogs(
    @Query('targetType') targetType?: string,
    @Query('targetId') targetId?: string,
  ) {
    return this.auditLogService.list({ targetType, targetId });
  }
}
