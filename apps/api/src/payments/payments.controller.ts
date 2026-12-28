import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';
import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type RequestWithPrincipal,
} from '../auth/auth.service';
import { PaymentsService } from './payments.service';

class InitialisePaymentDto {
  @IsOptional()
  @IsString()
  payerPhone?: string;
}

class RefundJobDto {
  @IsString()
  @MinLength(2)
  reasonCode!: string;

  @IsString()
  @MinLength(3)
  reasonDetail!: string;
}

@ApiTags('Payments, Webhooks & Finance')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('jobs/:jobId/payment/initialise')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Initialise Paystack Mobile Money collection for delivery + GH₵1 service fee' })
  initialisePayment(
    @Param('jobId') jobId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() body: InitialisePaymentDto,
  ) {
    return this.paymentsService.initialisePayment({
      jobId,
      idempotencyKey,
      payerPhone: body?.payerPhone,
    });
  }

  @Get('jobs/:jobId/payment/status')
  @ApiOperation({ summary: 'Read-only payment status polling (never marks a job paid)' })
  getPaymentStatus(@Param('jobId') jobId: string) {
    return this.paymentsService.getPaymentStatus(jobId);
  }

  @Post('webhooks/paystack')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verified Paystack webhook receiver (HMAC-SHA512 signature checked)' })
  handlePaystackWebhook(
    @Headers('x-paystack-signature') signature: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    const rawBody = JSON.stringify(body);
    return this.paymentsService.processPaystackWebhook(rawBody, signature);
  }

  @Post('admin/jobs/:jobId/refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Issue tracked refund and reversing ledger entries for a paid job' })
  refundJob(
    @Req() req: RequestWithPrincipal,
    @Param('jobId') jobId: string,
    @Body() body: RefundJobDto,
  ) {
    return this.paymentsService.refundPaidJob({
      jobId,
      actorId: req.principal!.userId,
      actorRole: req.principal!.roles.join(','),
      reasonCode: body.reasonCode,
      reasonDetail: body.reasonDetail,
    });
  }

  @Get('admin/finance/reconciliation')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('finance', 'operations_manager', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Finance reconciliation summary, ledger balance check & exception queue' })
  getReconciliation() {
    return this.paymentsService.getReconciliation();
  }
}
