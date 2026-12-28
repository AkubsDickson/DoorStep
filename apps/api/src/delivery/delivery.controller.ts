import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Length, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { MatchingService } from '../matching/matching.service';
import { DeliveryService, type SafetyReportRecord } from './delivery.service';

class GoOnlineDto {
  @IsString()
  currentZoneId!: string;

  @IsIn(['walking', 'bicycle'])
  transportMode!: 'walking' | 'bicycle';

  @IsOptional()
  @IsNumber()
  maxWeightKg?: number;
}

class SetRouteDto {
  @IsString()
  fromPlaceId!: string;

  @IsString()
  toPlaceId!: string;

  @IsString()
  departureTime!: string;
}

class ConfirmPickupDto {
  @IsString()
  @Length(4, 4)
  pickupCode!: string;

  @IsString()
  @MinLength(8)
  photoBase64!: string;

  @IsOptional()
  @IsString()
  sealNumber?: string;
}

class LocationPingDto {
  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;
}

class ConfirmDeliveryDto {
  @IsString()
  @Length(4, 4)
  deliveryOtp!: string;
}

class UnreachableReturnDto {
  @IsBoolean()
  reminderSent!: boolean;

  @IsBoolean()
  maskedCallAttempted!: boolean;
}

class PostMessageDto {
  @IsString()
  @MinLength(1)
  body!: string;
}

class SafetyReportDto {
  @IsIn(['sos', 'harassment', 'room_entry_request', 'cash_demand', 'prohibited_item', 'accident', 'other'])
  reportType!: SafetyReportRecord['reportType'];

  @IsString()
  @MinLength(3)
  details!: string;
}

class AdminOverrideDto {
  @IsString()
  @MinLength(5)
  reason!: string;
}

@ApiTags('Stepper Matching & Live Delivery')
@Controller()
export class DeliveryController {
  constructor(
    private readonly matchingService: MatchingService,
    private readonly deliveryService: DeliveryService,
  ) {}

  @Post('stepper/online')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Go online as an approved Stepper (07:00–23:00 Africa/Accra)' })
  goOnline(@Req() req: RequestWithPrincipal, @Body() body: GoOnlineDto) {
    return this.matchingService.goOnline(req.principal!.userId, body);
  }

  @Post('stepper/offline')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Go offline and stop matching location sharing' })
  goOffline(@Req() req: RequestWithPrincipal) {
    return this.matchingService.goOffline(req.principal!.userId);
  }

  @Patch('stepper/route')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set Stepper route (e.g. Pent -> Evandy, leaving 5:30pm)' })
  setRoute(@Req() req: RequestWithPrincipal, @Body() body: SetRouteDto) {
    return this.matchingService.setRoute(req.principal!.userId, body);
  }

  @Get('stepper/offers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List pending job offers showing exact earnings (no recipient phone/room)' })
  listOffers(@Req() req: RequestWithPrincipal) {
    return this.matchingService.getPendingOffersForStepper(req.principal!.userId);
  }

  @Post('stepper/jobs/:jobId/accept')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Atomic first-accept-wins job acceptance' })
  acceptOffer(@Req() req: RequestWithPrincipal, @Param('jobId') jobId: string) {
    const res = this.deliveryService.acceptJobAndIssueCodes(req.principal!.userId, jobId);
    // Never return recipientDeliveryOtp to Stepper!
    return {
      job: res.job,
      offer: res.offer,
      message: 'Job accepted. Proceed to pickup point and ask vendor for the 4-digit pickup code.',
    };
  }

  @Post('stepper/jobs/:jobId/decline')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Decline job offer without penalty' })
  declineOffer(@Req() req: RequestWithPrincipal, @Param('jobId') jobId: string) {
    return this.matchingService.declineOffer(req.principal!.userId, jobId);
  }

  @Post('stepper/jobs/:jobId/arrive-pickup')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark arrival at vendor pickup point' })
  arrivePickup(@Req() req: RequestWithPrincipal, @Param('jobId') jobId: string) {
    return this.deliveryService.arriveAtPickup(req.principal!.userId, jobId);
  }

  @Post('stepper/jobs/:jobId/confirm-pickup')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm pickup with 4-digit vendor pickup code and sealed-package photo' })
  confirmPickup(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: ConfirmPickupDto,
  ) {
    return this.deliveryService.confirmPickup(req.principal!.userId, jobId, body);
  }

  @Post('stepper/jobs/:jobId/location')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send active-job location update (blocked automatically after delivery/cancel)' })
  recordLocation(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: LocationPingDto,
  ) {
    return this.deliveryService.recordActiveJobLocation(
      req.principal!.userId,
      jobId,
      body.lat,
      body.lng,
    );
  }

  @Post('stepper/jobs/:jobId/arrive-dropoff')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark arrival at public meeting point and start 5-min wait timer' })
  arriveDropoff(@Req() req: RequestWithPrincipal, @Param('jobId') jobId: string) {
    return this.deliveryService.arriveAtDropoff(req.principal!.userId, jobId);
  }

  @Post('stepper/jobs/:jobId/confirm-delivery')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Complete delivery with recipient 4-digit OTP and stop location sharing' })
  confirmDelivery(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: ConfirmDeliveryDto,
  ) {
    return this.deliveryService.confirmDeliveryWithOtp(
      req.principal!.userId,
      jobId,
      body.deliveryOtp,
    );
  }

  @Post('stepper/jobs/:jobId/unreachable-return')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return sealed item to vendor after 5-min no-show wait (FR-41)' })
  unreachableReturn(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: UnreachableReturnDto,
  ) {
    return this.deliveryService.markUnreachableReturnToVendor(req.principal!.userId, jobId, body);
  }

  @Post('jobs/:jobId/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send masked job-scoped chat message (no personal phone numbers)' })
  postMessage(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: PostMessageDto,
  ) {
    const role = req.principal!.roles.includes('stepper')
      ? 'stepper'
      : req.principal!.roles.includes('vendor_owner') || req.principal!.roles.includes('vendor_staff')
        ? 'vendor'
        : 'recipient';
    return this.deliveryService.postMaskedMessage({
      jobId,
      senderRole: role,
      senderDisplayName: role === 'stepper' ? 'Verified Stepper' : role === 'vendor' ? 'Vendor' : 'Recipient',
      body: body.body,
    });
  }

  @Get('jobs/:jobId/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List masked job-scoped messages' })
  listMessages(@Param('jobId') jobId: string) {
    return this.deliveryService.listMaskedMessages(jobId);
  }

  @Post('jobs/:jobId/safety-report')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Report safety incident, SOS, room-entry request, or cash demand' })
  safetyReport(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: SafetyReportDto,
  ) {
    return this.deliveryService.createSafetyReport({
      jobId,
      reporterUserId: req.principal!.userId,
      reporterRole: req.principal!.roles.join(','),
      reportType: body.reportType,
      details: body.details,
    });
  }

  @Post('admin/jobs/:jobId/override-delivery')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Audited Operations override for dead-phone/no-OTP delivery (FR-32)' })
  adminOverride(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: AdminOverrideDto,
  ) {
    return this.deliveryService.adminOverrideDelivery(
      req.principal!.userId,
      req.principal!.roles.join(','),
      jobId,
      body.reason,
    );
  }
}
