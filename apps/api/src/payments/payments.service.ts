import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { normalizeGhanaPhone } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { LedgerService } from './ledger.service';
import { PaystackPaymentProvider } from './payment-provider';

export interface PaymentRecord {
  id: string;
  jobId: string;
  publicCode: string;
  payerPhoneE164: string;
  provider: 'paystack' | 'hubtel';
  providerReference: string;
  providerTransactionId: string | null;
  channel: 'mobile_money';
  amountPesewas: number;
  currency: 'GHS';
  status: 'initialized' | 'confirmed' | 'failed' | 'refunded';
  idempotencyKey: string;
  authorizationUrl: string;
  initiatedAtUtc: string;
  confirmedAtUtc: string | null;
}

export interface WebhookEventRecord {
  id: string;
  provider: 'paystack';
  providerEventId: string;
  providerReference: string;
  payloadSha256: string;
  signatureVerified: boolean;
  processingStatus: 'processed' | 'duplicate_ignored' | 'exception_flagged';
  receivedAtUtc: string;
}

export interface RefundRecord {
  id: string;
  jobId: string;
  paymentId: string;
  amountPesewas: number;
  reasonCode: string;
  reasonDetail: string;
  status: 'pending' | 'submitted' | 'confirmed' | 'failed';
  providerRefundReference: string;
  approvedByUserId: string;
  createdAtUtc: string;
}

export interface PaymentExceptionRecord {
  id: string;
  jobId: string | null;
  providerReference: string;
  exceptionType:
    | 'WRONG_AMOUNT'
    | 'WRONG_CURRENCY'
    | 'PAID_AFTER_CANCEL'
    | 'PAID_AFTER_EXPIRY'
    | 'UNKNOWN_REFERENCE';
  expectedAmountPesewas: number | null;
  receivedAmountPesewas: number | null;
  status: 'open' | 'resolved';
  details: string;
  createdAtUtc: string;
}

export interface PaystackWebhookPayload {
  id?: string;
  event: string;
  data: {
    id?: string | number;
    reference: string;
    amount: number; // pesewas
    currency: string;
    status: string;
    channel?: string;
  };
}

@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly paymentsById = new Map<string, PaymentRecord>();
  private readonly paymentIdByReference = new Map<string, string>();
  private readonly paymentIdByIdempotencyKey = new Map<string, string>();
  private readonly webhookEventsByProviderEventId = new Map<string, WebhookEventRecord>();
  private readonly refundsByJobId = new Map<string, RefundRecord>();
  private readonly exceptions: PaymentExceptionRecord[] = [];

  constructor(
    private readonly jobsService: JobsService,
    private readonly ledgerService: LedgerService,
    private readonly paystackProvider: PaystackPaymentProvider,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { payload } of await this.databaseService.loadStateNamespace<PaymentRecord>('payments')) {
      this.paymentsById.set(payload.id, payload);
      this.paymentIdByReference.set(payload.providerReference, payload.id);
      this.paymentIdByIdempotencyKey.set(`${payload.jobId}:${payload.idempotencyKey}`, payload.id);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<WebhookEventRecord>('webhook_events')) {
      this.webhookEventsByProviderEventId.set(payload.providerEventId, payload);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<RefundRecord>('refunds')) {
      this.refundsByJobId.set(payload.jobId, payload);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<PaymentExceptionRecord>('payment_exceptions')) {
      this.exceptions.push(payload);
    }
  }

  private persistPayment(record: PaymentRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('payments', record.id, record).catch(() => {});
  }

  async initialisePayment(input: {
    jobId: string;
    idempotencyKey: string;
    payerPhone?: string;
  }) {
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required to initialise payment.');
    }

    const existingId = this.paymentIdByIdempotencyKey.get(`${input.jobId}:${idempotencyKey}`);
    if (existingId) {
      const existing = this.paymentsById.get(existingId)!;
      return {
        payment: existing,
        disclaimer: 'Delivery only — this does not pay for your food/items.',
        idempotentReplay: true,
      };
    }

    const job = this.jobsService.getJobEntityById(input.jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (job.status !== 'AWAITING_RECIPIENT_PAYMENT' && job.status !== 'PAYMENT_FAILED') {
      throw new BadRequestException(`Job in status ${job.status} cannot initialise payment.`);
    }

    const payerPhoneE164 = input.payerPhone
      ? normalizeGhanaPhone(input.payerPhone)
      : job.recipientPhoneE164;
    const reference = `ds_${job.publicCode.toLowerCase()}_${randomBytes(4).toString('hex')}`;

    const init = await this.paystackProvider.initialiseMoMoCollection({
      reference,
      amountPesewas: job.recipientTotalPesewas,
      currency: 'GHS',
      payerPhoneE164,
      callbackUrl: `${process.env.VENDOR_WEB_BASE_URL ?? 'http://localhost:3002'}/track/${job.publicCode}`,
    });

    const record: PaymentRecord = {
      id: randomUUID(),
      jobId: job.id,
      publicCode: job.publicCode,
      payerPhoneE164,
      provider: init.provider,
      providerReference: init.providerReference,
      providerTransactionId: null,
      channel: 'mobile_money',
      amountPesewas: job.recipientTotalPesewas,
      currency: 'GHS',
      status: 'initialized',
      idempotencyKey,
      authorizationUrl: init.authorizationUrl,
      initiatedAtUtc: new Date().toISOString(),
      confirmedAtUtc: null,
    };

    this.paymentsById.set(record.id, record);
    this.paymentIdByReference.set(record.providerReference, record.id);
    this.paymentIdByIdempotencyKey.set(`${job.id}:${idempotencyKey}`, record.id);
    this.persistPayment(record);

    return {
      payment: record,
      disclaimer: 'Delivery only — this does not pay for your food/items.',
      idempotentReplay: false,
    };
  }

  /**
   * Read-only polling endpoint. NEVER marks a job paid; only verified webhooks do.
   */
  getPaymentStatus(jobId: string) {
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    const payments = Array.from(this.paymentsById.values()).filter((p) => p.jobId === jobId);
    const latest = payments[payments.length - 1] ?? null;
    return {
      jobId: job.id,
      publicCode: job.publicCode,
      jobStatus: job.status,
      paymentStatus: latest?.status ?? 'not_initialised',
      providerReference: latest?.providerReference ?? null,
      amountPesewas: job.recipientTotalPesewas,
      disclaimer: 'Delivery only — this does not pay for your food/items.',
    };
  }

  processPaystackWebhook(rawBody: string, signatureHeader: string | undefined) {
    const verified = this.paystackProvider.verifyWebhookSignature(rawBody, signatureHeader);
    if (!verified) {
      throw new ForbiddenException('Invalid Paystack webhook signature.');
    }

    const payload = JSON.parse(rawBody) as PaystackWebhookPayload;
    const providerReference = payload.data?.reference ?? 'unknown';
    const payloadSha256 = createHash('sha256').update(rawBody).digest('hex');
    const providerEventId =
      payload.id ?? `${payload.event}:${providerReference}:${payload.data?.id ?? payloadSha256.slice(0, 12)}`;

    // Duplicate webhook event guard
    if (this.webhookEventsByProviderEventId.has(providerEventId)) {
      return {
        received: true,
        processingStatus: 'duplicate_ignored' as const,
        providerEventId,
      };
    }

    const paymentId = this.paymentIdByReference.get(providerReference);
    if (!paymentId) {
      this.flagException({
        jobId: null,
        providerReference,
        exceptionType: 'UNKNOWN_REFERENCE',
        expectedAmountPesewas: null,
        receivedAmountPesewas: payload.data?.amount ?? null,
        details: 'Webhook received for unknown provider reference',
      });
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'exception_flagged');
      return {
        received: true,
        processingStatus: 'exception_flagged' as const,
        providerEventId,
      };
    }

    const payment = this.paymentsById.get(paymentId)!;
    const job = this.jobsService.getJobEntityById(payment.jobId)!;

    // Duplicate confirmation guard (same reference confirmed twice under different event ID)
    if (payment.status === 'confirmed' || payment.status === 'refunded') {
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'duplicate_ignored');
      return {
        received: true,
        processingStatus: 'duplicate_ignored' as const,
        providerEventId,
      };
    }

    if (payload.event !== 'charge.success') {
      payment.status = 'failed';
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'processed');
      return {
        received: true,
        processingStatus: 'processed' as const,
        providerEventId,
      };
    }

    // Validate currency
    if (payload.data.currency !== 'GHS') {
      this.flagException({
        jobId: job.id,
        providerReference,
        exceptionType: 'WRONG_CURRENCY',
        expectedAmountPesewas: payment.amountPesewas,
        receivedAmountPesewas: payload.data.amount,
        details: `Expected GHS, received ${payload.data.currency}`,
      });
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'exception_flagged');
      return {
        received: true,
        processingStatus: 'exception_flagged' as const,
        providerEventId,
      };
    }

    // Validate exact amount in integer pesewas
    if (payload.data.amount !== payment.amountPesewas) {
      this.flagException({
        jobId: job.id,
        providerReference,
        exceptionType: 'WRONG_AMOUNT',
        expectedAmountPesewas: payment.amountPesewas,
        receivedAmountPesewas: payload.data.amount,
        details: `Expected ${payment.amountPesewas} pesewas, received ${payload.data.amount} pesewas`,
      });
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'exception_flagged');
      return {
        received: true,
        processingStatus: 'exception_flagged' as const,
        providerEventId,
      };
    }

    // Validate job not already cancelled
    if (job.status === 'CANCELLED') {
      this.flagException({
        jobId: job.id,
        providerReference,
        exceptionType: 'PAID_AFTER_CANCEL',
        expectedAmountPesewas: payment.amountPesewas,
        receivedAmountPesewas: payload.data.amount,
        details: 'Payment confirmed after job was already cancelled; requires auto-refund',
      });
      this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'exception_flagged');
      return {
        received: true,
        processingStatus: 'exception_flagged' as const,
        providerEventId,
      };
    }

    // Confirm payment, transition job to SEARCHING_STEPPER, and post balanced ledger entries
    payment.status = 'confirmed';
    payment.providerTransactionId = payload.data.id ? String(payload.data.id) : providerReference;
    payment.confirmedAtUtc = new Date().toISOString();
    this.persistPayment(payment);

    this.jobsService.markJobPaidByWebhook(job.id, providerReference);

    const providerFeePesewas = this.paystackProvider.estimateCollectionFeePesewas(
      payment.amountPesewas,
    );
    this.ledgerService.recordCollectionConfirmed({
      jobId: job.id,
      paymentId: payment.id,
      providerReference,
      recipientTotalPesewas: job.recipientTotalPesewas,
      stepperEarningPesewas: job.stepperEarningPesewas,
      doorstepDeliverySharePesewas: job.doorstepDeliverySharePesewas,
      serviceFeePesewas: job.serviceFeePesewas,
      providerFeePesewas,
    });

    this.recordWebhookEvent(providerEventId, providerReference, payloadSha256, 'processed');

    return {
      received: true,
      processingStatus: 'processed' as const,
      providerEventId,
      jobStatus: job.status,
    };
  }

  async refundPaidJob(input: {
    jobId: string;
    actorId: string;
    actorRole: string;
    reasonCode: string;
    reasonDetail: string;
  }): Promise<RefundRecord> {
    if (!input.reasonCode || !input.reasonDetail || input.reasonDetail.trim().length < 3) {
      throw new BadRequestException('Refund reasonCode and reasonDetail are required.');
    }

    const existingRefund = this.refundsByJobId.get(input.jobId);
    if (existingRefund) {
      throw new ConflictException('A refund has already been processed for this job.');
    }

    const job = this.jobsService.getJobEntityById(input.jobId);
    if (!job) throw new NotFoundException('Job not found.');

    const payment = Array.from(this.paymentsById.values()).find(
      (p) => p.jobId === input.jobId && p.status === 'confirmed',
    );
    if (!payment) {
      throw new BadRequestException('No confirmed payment found for this job.');
    }

    const providerRefund = await this.paystackProvider.initiateRefund(
      payment.providerReference,
      payment.amountPesewas,
    );

    const refund: RefundRecord = {
      id: randomUUID(),
      jobId: job.id,
      paymentId: payment.id,
      amountPesewas: payment.amountPesewas,
      reasonCode: input.reasonCode,
      reasonDetail: input.reasonDetail.trim(),
      status: providerRefund.status,
      providerRefundReference: providerRefund.providerRefundReference,
      approvedByUserId: input.actorId,
      createdAtUtc: new Date().toISOString(),
    };

    this.refundsByJobId.set(job.id, refund);
    payment.status = 'refunded';
    this.persistPayment(payment);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('refunds', refund.id, refund).catch(() => {});
    }

    this.ledgerService.recordFullRefundReversal({
      jobId: job.id,
      paymentId: payment.id,
      refundReference: refund.providerRefundReference,
      recipientTotalPesewas: job.recipientTotalPesewas,
      stepperEarningPesewas: job.stepperEarningPesewas,
      doorstepDeliverySharePesewas: job.doorstepDeliverySharePesewas,
      serviceFeePesewas: job.serviceFeePesewas,
      reason: `${input.reasonCode}: ${input.reasonDetail.trim()}`,
    });

    this.jobsService.markJobCancelledForRefund(
      job.id,
      input.actorId,
      input.actorRole,
      input.reasonDetail.trim(),
    );

    this.auditLogService.record({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: 'payment.refunded',
      targetType: 'job',
      targetId: job.id,
      reason: `${input.reasonCode}: ${input.reasonDetail.trim()}`,
      beforeJson: { paymentStatus: 'confirmed' },
      afterJson: {
        paymentStatus: 'refunded',
        refundId: refund.id,
        amountPesewas: refund.amountPesewas,
      },
    });

    return refund;
  }

  getReconciliation() {
    const payments = Array.from(this.paymentsById.values());
    const refunds = Array.from(this.refundsByJobId.values());
    const ledger = this.ledgerService.getBalanceSummary();

    return {
      ledger,
      totals: {
        confirmedPaymentsCount: payments.filter((p) => p.status === 'confirmed' || p.status === 'refunded').length,
        totalCollectedPesewas: payments
          .filter((p) => p.status === 'confirmed' || p.status === 'refunded')
          .reduce((sum, p) => sum + p.amountPesewas, 0),
        totalRefundedPesewas: refunds.reduce((sum, r) => sum + r.amountPesewas, 0),
        openExceptionsCount: this.exceptions.filter((e) => e.status === 'open').length,
      },
      payments,
      refunds,
      exceptions: [...this.exceptions],
      webhookEventsCount: this.webhookEventsByProviderEventId.size,
    };
  }

  private recordWebhookEvent(
    providerEventId: string,
    providerReference: string,
    payloadSha256: string,
    processingStatus: 'processed' | 'duplicate_ignored' | 'exception_flagged',
  ) {
    const ev: WebhookEventRecord = {
      id: randomUUID(),
      provider: 'paystack',
      providerEventId,
      providerReference,
      payloadSha256,
      signatureVerified: true,
      processingStatus,
      receivedAtUtc: new Date().toISOString(),
    };
    this.webhookEventsByProviderEventId.set(providerEventId, ev);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('webhook_events', ev.id, ev).catch(() => {});
    }
  }

  private flagException(input: Omit<PaymentExceptionRecord, 'id' | 'status' | 'createdAtUtc'>) {
    const ex: PaymentExceptionRecord = {
      id: randomUUID(),
      ...input,
      status: 'open',
      createdAtUtc: new Date().toISOString(),
    };
    this.exceptions.push(ex);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('payment_exceptions', ex.id, ex).catch(() => {});
    }
  }
}
