import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import type { SizeBand } from '../pricing/pricing.service';
import type { VendorCategory } from '../vendors/vendor.service';
import { JobsService, type ValueBandGhs } from './jobs.service';

class CreateVendorJobDto {
  @IsString()
  @MinLength(1)
  recipientFirstName!: string;

  @IsString()
  recipientPhone!: string;

  @IsOptional()
  @IsString()
  recipientRoomPrivate?: string;

  @IsString()
  dropoffPlaceId!: string;

  @IsIn(['food', 'provisions', 'pharmacy', 'printing', 'laundry', 'stationery', 'toiletries', 'other_approved'])
  category!: VendorCategory;

  @IsString()
  @MinLength(2)
  itemDescription!: string;

  @IsIn(['small', 'medium', 'large'])
  sizeBand!: SizeBand;

  @IsIn(['0_50', '51_100', '101_200', '201_300'])
  valueBandGhs!: ValueBandGhs;

  @IsIn([0, 10, 20, 30])
  readyInMinutes!: 0 | 10 | 20 | 30;

  @IsOptional()
  @IsBoolean()
  fragile?: boolean;

  @IsOptional()
  @IsBoolean()
  rainMode?: boolean;

  @IsOptional()
  @IsBoolean()
  lateNight?: boolean;

  @IsOptional()
  @IsIn(['none', 'sealed_otc'])
  medicineClass?: 'none' | 'sealed_otc';

  @IsBoolean()
  recipientOrderedConfirmed!: boolean;

  @IsBoolean()
  productPaidDirectConfirmed!: boolean;

  @IsBoolean()
  packageSealedConfirmed!: boolean;

  @IsBoolean()
  notProhibitedConfirmed!: boolean;
}

class CancelJobDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

@ApiTags('Jobs & Recipient Tracking')
@Controller()
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post('vendor/jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner', 'vendor_staff')
  @ApiBearerAuth()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Create delivery job with locked pricing snapshot and recipient link' })
  createJob(
    @Req() req: RequestWithPrincipal,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() body: CreateVendorJobDto,
  ) {
    return this.jobsService.createVendorJob(req.principal!.userId, {
      ...body,
      idempotencyKey,
    });
  }

  @Get('vendors/me/jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner', 'vendor_staff')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List jobs for the authenticated vendor' })
  listVendorJobs(@Req() req: RequestWithPrincipal) {
    return this.jobsService.listVendorJobs(req.principal!.userId);
  }

  @Post('vendor/jobs/:jobId/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner', 'vendor_staff')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel an unpaid job before payment (FR-37)' })
  cancelJob(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: CancelJobDto,
  ) {
    return this.jobsService.cancelBeforePayment(
      req.principal!.userId,
      jobId,
      body.reason ?? 'Vendor cancelled before payment',
    );
  }

  @Post('vendor/jobs/:jobId/extend-payment')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('vendor_owner', 'vendor_staff')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Extend recipient payment window once by 10 minutes (FR-15)' })
  extendPayment(@Req() req: RequestWithPrincipal, @Param('jobId') jobId: string) {
    return this.jobsService.extendPaymentWindow(req.principal!.userId, jobId);
  }

  @Get('recipient/jobs/:publicCode')
  @ApiOperation({ summary: 'No-download recipient tracking view via expiring signed link token' })
  getRecipientJob(
    @Param('publicCode') publicCode: string,
    @Headers('authorization') authHeader?: string,
    @Query('token') queryToken?: string,
  ) {
    let rawToken = queryToken;
    if (authHeader && authHeader.startsWith('RecipientLink ')) {
      rawToken = authHeader.slice('RecipientLink '.length).trim();
    }
    if (!rawToken) {
      throw new BadRequestException('RecipientLink authorization header or token is required.');
    }
    return this.jobsService.getRecipientTrackingView(publicCode, rawToken);
  }

  @Get('admin/jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'verification_reviewer', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all jobs for Operations Admin' })
  listAdminJobs() {
    return this.jobsService.listAllJobsForAdmin();
  }

  @Get('admin/jobs/:jobId/timeline')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'verification_reviewer', 'finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get job details and append-only status timeline for Admin' })
  getAdminTimeline(@Param('jobId') jobId: string) {
    return this.jobsService.getAdminJobTimeline(jobId);
  }
}
