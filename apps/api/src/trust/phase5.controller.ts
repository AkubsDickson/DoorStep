import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { PayoutsService } from '../payouts/payouts.service';
import { DisputesTrustService, type DisputeCategory } from './disputes-trust.service';
import { RatingsService } from './ratings.service';

class SubmitRatingDto {
  @IsIn(['stepper', 'vendor', 'recipient'])
  targetType!: 'stepper' | 'vendor' | 'recipient';

  @IsInt()
  @Min(1)
  @Max(5)
  stars!: number;

  @IsOptional()
  @IsArray()
  tags?: string[];

  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  @IsBoolean()
  testimonialConsent?: boolean;
}

class ModerateTestimonialDto {
  @IsIn(['approved', 'rejected'])
  decision!: 'approved' | 'rejected';

  @IsString()
  @MinLength(3)
  reason!: string;
}

class OpenDisputeDto {
  @IsIn(['damaged', 'missing_item', 'late', 'no_show', 'wrong_dropoff', 'harassment_safety', 'medicine_concern'])
  category!: DisputeCategory;

  @IsString()
  @MinLength(5)
  description!: string;
}

class ResolveDisputeDto {
  @IsIn(['release_to_stepper', 'refund_recipient_no_stepper_pay', 'guarantee_pool_compensation'])
  outcome!: 'release_to_stepper' | 'refund_recipient_no_stepper_pay' | 'guarantee_pool_compensation';

  @IsString()
  @MinLength(5)
  reason!: string;

  @IsOptional()
  @IsInt()
  guaranteePoolAmountPesewas?: number;
}

class AppealDto {
  @IsString()
  @MinLength(5)
  reason!: string;
}

class IssueStrikeDto {
  @IsIn(['minor', 'serious'])
  severity!: 'minor' | 'serious';

  @IsString()
  @MinLength(5)
  reason!: string;
}

class RunBatchDto {
  @IsIn(['daily_2000', 'monday_sweep'])
  mode!: 'daily_2000' | 'monday_sweep';
}

@ApiTags('Wallet, Payouts, Ratings, Disputes & Trust')
@Controller()
export class Phase5Controller {
  constructor(
    private readonly payoutsService: PayoutsService,
    private readonly ratingsService: RatingsService,
    private readonly disputesTrustService: DisputesTrustService,
  ) {}

  @Get('stepper/earnings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stepper earnings wallet view (available, held, paid, per-job breakdown)' })
  getStepperWallet(@Req() req: RequestWithPrincipal) {
    return this.payoutsService.getStepperWallet(req.principal!.userId);
  }

  @Post('stepper/payouts/request')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('stepper')
  @ApiBearerAuth()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Request manual MoMo payout (min GH₵10.00, idempotent)' })
  requestManualPayout(
    @Req() req: RequestWithPrincipal,
    @Headers('idempotency-key') idempotencyKey: string,
  ) {
    return this.payoutsService.requestManualPayout(req.principal!.userId, idempotencyKey);
  }

  @Post('admin/payouts/batch')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Run aggregated payout batch (daily_2000 >= GH₵20 or monday_sweep)' })
  runBatch(@Req() req: RequestWithPrincipal, @Body() body: RunBatchDto) {
    return this.payoutsService.runAggregatedBatch(body.mode, req.principal!.userId);
  }

  @Get('admin/finance/guarantee-pool')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Guarantee-pool operational reserve summary (GH₵0.10/job)' })
  getGuaranteePool() {
    return this.payoutsService.getGuaranteePoolSummary();
  }

  @Post('jobs/:jobId/ratings')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit rating with optional separate testimonial consent' })
  submitRating(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: SubmitRatingDto,
  ) {
    return this.ratingsService.submitRating(jobId, req.principal!.userId, body);
  }

  @Post('admin/testimonials/:ratingId/moderate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Moderate consented testimonial (blocked without explicit consent)' })
  moderateTestimonial(
    @Req() req: RequestWithPrincipal,
    @Param('ratingId') ratingId: string,
    @Body() body: ModerateTestimonialDto,
  ) {
    return this.ratingsService.moderateTestimonial(
      ratingId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body.decision,
      body.reason,
    );
  }

  @Post('ratings/:ratingId/withdraw-consent')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Withdraw testimonial consent at any time' })
  withdrawConsent(@Req() req: RequestWithPrincipal, @Param('ratingId') ratingId: string) {
    return this.ratingsService.withdrawTestimonialConsent(ratingId, req.principal!.userId);
  }

  @Get('steppers/:stepperUserId/public-profile')
  @ApiOperation({ summary: 'Privacy-safe public Stepper profile (no phone, room, ID, or earnings)' })
  getPublicProfile(@Param('stepperUserId') stepperUserId: string) {
    return this.ratingsService.getPublicStepperProfile(stepperUserId);
  }

  @Post('jobs/:jobId/disputes')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Open a dispute and freeze job earnings pending review' })
  openDispute(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: OpenDisputeDto,
  ) {
    return this.disputesTrustService.openDispute(jobId, req.principal!.userId, body);
  }

  @Get('admin/disputes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List disputes with SLA timers and earnings hold amounts' })
  listDisputes() {
    return this.disputesTrustService.listDisputes();
  }

  @Post('admin/disputes/:disputeId/resolve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('support', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resolve dispute (release, refund, or guarantee-pool compensation)' })
  resolveDispute(
    @Req() req: RequestWithPrincipal,
    @Param('disputeId') disputeId: string,
    @Body() body: ResolveDisputeDto,
  ) {
    return this.disputesTrustService.resolveDispute(
      disputeId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body,
    );
  }

  @Post('disputes/:disputeId/appeal')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Appeal a resolved dispute (3-business-day independent review)' })
  appealDispute(
    @Req() req: RequestWithPrincipal,
    @Param('disputeId') disputeId: string,
    @Body() body: AppealDto,
  ) {
    return this.disputesTrustService.appealDispute(disputeId, req.principal!.userId, body.reason);
  }

  @Post('admin/steppers/:stepperUserId/strikes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Issue minor or serious strike with automatic tier enforcement' })
  issueStrike(
    @Req() req: RequestWithPrincipal,
    @Param('stepperUserId') stepperUserId: string,
    @Body() body: IssueStrikeDto,
  ) {
    return this.disputesTrustService.issueStrike(
      stepperUserId,
      req.principal!.userId,
      req.principal!.roles.join(','),
      body.severity,
      body.reason,
    );
  }
}
