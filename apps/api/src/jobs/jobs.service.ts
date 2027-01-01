import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { normalizeGhanaPhone } from '../auth/auth.service';
import { CampusService } from '../campus/campus.service';
import { DatabaseService } from '../database/database.service';
import { SmsService } from '../notifications/sms.service';
import { PricingService, type PricingSnapshot, type SizeBand } from '../pricing/pricing.service';
import { VendorService, type VendorCategory } from '../vendors/vendor.service';
import { assertValidJobTransition, type JobStatus } from './job-state-machine';

export type ValueBandGhs = '0_50' | '51_100' | '101_200' | '201_300';

const VALUE_BAND_MAX_PESEWAS: Record<ValueBandGhs, number> = {
  '0_50': 5000,
  '51_100': 10000,
  '101_200': 20000,
  '201_300': 30000,
};

export interface JobStatusEventRecord {
  id: string;
  jobId: string;
  fromStatus: JobStatus | null;
  toStatus: JobStatus;
  actorId: string;
  actorRole: string;
  reason: string;
  createdAtUtc: string;
}

export interface JobRecord {
  id: string;
  publicCode: string;
  idempotencyKey: string;
  campusId: string;
  vendorId: string;
  vendorName: string;
  createdByUserId: string;
  recipientFirstName: string;
  recipientPhoneE164: string;
  /** Stored privately for ops/no-show only; NEVER exposed on recipient link or Stepper offers. */
  recipientRoomPrivate: string | null;
  pickupPlaceId: string;
  pickupPlaceName: string;
  dropoffPlaceId: string;
  dropoffPlaceName: string;
  dropoffMeetingPoint: string;
  category: VendorCategory;
  itemDescription: string;
  sizeBand: SizeBand;
  valueBandGhs: ValueBandGhs;
  declaredValueMaxPesewas: number;
  containsMedicine: boolean;
  medicineClass: 'none' | 'sealed_otc';
  readyInMinutes: 0 | 10 | 20 | 30;
  status: JobStatus;
  pricingSnapshot: PricingSnapshot;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  stepperEarningPesewas: number;
  doorstepDeliverySharePesewas: number;
  doorstepGrossPesewas: number;
  recipientTotalPesewas: number;
  paymentExpiresAtUtc: string;
  paymentExtendedOnce: boolean;
  assignedStepperId: string | null;
  locationSharingActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

interface RecipientLinkRecord {
  jobId: string;
  publicCode: string;
  tokenHash: string;
  expiresAtMs: number;
  revokedAtMs: number | null;
  lastOpenedAtUtc: string | null;
}

export interface CreateVendorJobInput {
  idempotencyKey: string;
  recipientFirstName: string;
  recipientPhone: string;
  recipientRoomPrivate?: string;
  dropoffPlaceId: string;
  category: VendorCategory;
  itemDescription: string;
  sizeBand: SizeBand;
  valueBandGhs: ValueBandGhs;
  readyInMinutes: 0 | 10 | 20 | 30;
  fragile?: boolean;
  rainMode?: boolean;
  lateNight?: boolean;
  medicineClass?: 'none' | 'sealed_otc';
  recipientOrderedConfirmed: boolean;
  productPaidDirectConfirmed: boolean;
  packageSealedConfirmed: boolean;
  notProhibitedConfirmed: boolean;
}

export interface RecipientTrackingView {
  publicCode: string;
  vendorName: string;
  categoryLabel: string;
  pickupCluster: string;
  dropoffPlaceName: string;
  publicMeetingPoint: string;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  recipientTotalPesewas: number;
  status: JobStatus;
  paymentExpiresAtUtc: string;
  productPaymentDisclaimer: string;
  helpContact: string;
  timeline: Array<{
    status: JobStatus;
    reason: string;
    timestampUtc: string;
  }>;
}

@Injectable()
export class JobsService implements OnModuleInit {
  private readonly jobsById = new Map<string, JobRecord>();
  private readonly jobIdByPublicCode = new Map<string, string>();
  private readonly jobIdByIdempotencyKey = new Map<string, string>();
  private readonly eventsByJobId = new Map<string, JobStatusEventRecord[]>();
  private readonly recipientLinkByJobId = new Map<string, RecipientLinkRecord>();
  private readonly rawRecipientTokenByJobId = new Map<string, string>();
  private readonly tokenSalt: string;

  constructor(
    private readonly vendorService: VendorService,
    private readonly campusService: CampusService,
    private readonly pricingService: PricingService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly smsService?: SmsService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {
    this.tokenSalt = process.env.RECIPIENT_LINK_SIGNING_SECRET || randomBytes(16).toString('hex');
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    const savedJobs = await this.databaseService.loadStateNamespace<JobRecord>('jobs');
    for (const { payload } of savedJobs) {
      this.jobsById.set(payload.id, payload);
      this.jobIdByPublicCode.set(payload.publicCode, payload.id);
      this.jobIdByIdempotencyKey.set(`${payload.vendorId}:${payload.idempotencyKey}`, payload.id);
    }
    const savedEvents = await this.databaseService.loadStateNamespace<JobStatusEventRecord[]>('job_events');
    for (const { key, payload } of savedEvents) {
      this.eventsByJobId.set(key, payload);
    }
    const savedLinks = await this.databaseService.loadStateNamespace<RecipientLinkRecord>('recipient_links');
    for (const { key, payload } of savedLinks) {
      this.recipientLinkByJobId.set(key, payload);
    }
  }

  private persistJob(job: JobRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('jobs', job.id, job).catch(() => {});
    const events = this.eventsByJobId.get(job.id) ?? [];
    void this.databaseService.upsertState('job_events', job.id, events).catch(() => {});
    const link = this.recipientLinkByJobId.get(job.id);
    if (link) {
      void this.databaseService.upsertState('recipient_links', job.id, link).catch(() => {});
    }
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(`${this.tokenSalt}:${rawToken}`).digest('hex');
  }

  private generatePublicCode(): string {
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `DS-${suffix}`;
  }

  private appendEvent(
    jobId: string,
    fromStatus: JobStatus | null,
    toStatus: JobStatus,
    actorId: string,
    actorRole: string,
    reason: string,
  ): void {
    const list = this.eventsByJobId.get(jobId) ?? [];
    list.push({
      id: randomUUID(),
      jobId,
      fromStatus,
      toStatus,
      actorId,
      actorRole,
      reason,
      createdAtUtc: new Date().toISOString(),
    });
    this.eventsByJobId.set(jobId, list);
  }

  private buildSmsPreview(job: JobRecord, trackingUrl: string): string {
    const categoryText = job.containsMedicine ? 'sealed pharmacy item' : job.category;
    const deliveryGhs = (job.deliveryFeePesewas / 100).toFixed(2);
    const totalGhs = (job.recipientTotalPesewas / 100).toFixed(2);
    return (
      `Doorstep (${job.publicCode}): ${job.vendorName} can send your ${categoryText} to ` +
      `${job.dropoffMeetingPoint}. Delivery GH₵${deliveryGhs} + service GH₵1.00 = GH₵${totalGhs}. ` +
      `Pay delivery only: ${trackingUrl}`
    );
  }

  createVendorJob(userId: string, input: CreateVendorJobInput) {
    const vendor = this.vendorService.assertCanPostJob(userId);
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required for job creation.');
    }

    // Idempotent duplicate protection: return existing job without creating a duplicate
    const existingId = this.jobIdByIdempotencyKey.get(`${vendor.id}:${idempotencyKey}`);
    if (existingId) {
      const existingJob = this.jobsById.get(existingId)!;
      const existingToken = this.rawRecipientTokenByJobId.get(existingId)!;
      const baseUrl = process.env.VENDOR_WEB_BASE_URL ?? 'http://localhost:3002';
      const trackingUrl = `${baseUrl}/track/${existingJob.publicCode}?token=${existingToken}`;
      return {
        job: this.toSafeVendorJob(existingJob),
        recipientLink: {
          publicCode: existingJob.publicCode,
          token: existingToken,
          trackingUrl,
          expiresAtUtc: existingJob.paymentExpiresAtUtc,
        },
        smsPreview: this.buildSmsPreview(existingJob, trackingUrl),
        idempotentReplay: true,
      };
    }

    if (
      !input.recipientOrderedConfirmed ||
      !input.productPaidDirectConfirmed ||
      !input.packageSealedConfirmed ||
      !input.notProhibitedConfirmed
    ) {
      throw new BadRequestException(
        'Vendor must confirm recipient order, direct product payment, sealed package, and no prohibited items.',
      );
    }

    const containsMedicine = input.category === 'pharmacy';
    if (containsMedicine) {
      if (!vendor.allowsMedicine) {
        throw new ForbiddenException('Only approved licensed pharmacy vendors may create pharmacy jobs.');
      }
      if (input.medicineClass !== 'sealed_otc') {
        throw new BadRequestException(
          'Only sealed over-the-counter (sealed_otc) pharmacy items are allowed in the pilot.',
        );
      }
    }

    const pickupPlaceId = vendor.pickupPlaceId ?? 'ug-pent-block-b';
    const pickupPlace = this.campusService.getPlaceById(pickupPlaceId);
    const dropoffPlace = this.campusService.getPlaceById(input.dropoffPlaceId);
    if (!pickupPlace || !dropoffPlace) {
      throw new BadRequestException('Invalid pickup or drop-off place.');
    }

    const recipientPhoneE164 = normalizeGhanaPhone(input.recipientPhone);
    const quote = this.pricingService.calculateQuote({
      campusId: vendor.campusId,
      pickupPlaceId,
      dropoffPlaceId: input.dropoffPlaceId,
      sizeBand: input.sizeBand,
      fragile: input.fragile,
      rainMode: input.rainMode,
      lateNight: input.lateNight,
    });

    const now = new Date();
    const paymentExpiresAtMs = now.getTime() + 10 * 60 * 1000; // FR-15: 10-minute payment window
    const id = randomUUID();
    const publicCode = this.generatePublicCode();

    const job: JobRecord = {
      id,
      publicCode,
      idempotencyKey,
      campusId: vendor.campusId,
      vendorId: vendor.id,
      vendorName: vendor.name,
      createdByUserId: userId,
      recipientFirstName: input.recipientFirstName.trim(),
      recipientPhoneE164,
      recipientRoomPrivate: input.recipientRoomPrivate?.trim() || null,
      pickupPlaceId,
      pickupPlaceName: pickupPlace.name,
      dropoffPlaceId: dropoffPlace.id,
      dropoffPlaceName: dropoffPlace.name,
      dropoffMeetingPoint: dropoffPlace.publicMeetingPoint,
      category: input.category,
      itemDescription: containsMedicine ? 'Sealed pharmacy item' : input.itemDescription.trim(),
      sizeBand: input.sizeBand,
      valueBandGhs: input.valueBandGhs,
      declaredValueMaxPesewas: VALUE_BAND_MAX_PESEWAS[input.valueBandGhs],
      containsMedicine,
      medicineClass: containsMedicine ? 'sealed_otc' : 'none',
      readyInMinutes: input.readyInMinutes,
      status: 'AWAITING_RECIPIENT_PAYMENT',
      pricingSnapshot: Object.freeze({ ...quote }),
      deliveryFeePesewas: quote.deliveryFeePesewas,
      serviceFeePesewas: quote.serviceFeePesewas,
      stepperEarningPesewas: quote.stepperEarningPesewas,
      doorstepDeliverySharePesewas: quote.doorstepDeliverySharePesewas,
      doorstepGrossPesewas: quote.doorstepGrossPesewas,
      recipientTotalPesewas: quote.recipientTotalPesewas,
      paymentExpiresAtUtc: new Date(paymentExpiresAtMs).toISOString(),
      paymentExtendedOnce: false,
      assignedStepperId: null,
      locationSharingActive: false,
      createdAtUtc: now.toISOString(),
      updatedAtUtc: now.toISOString(),
    };

    this.jobsById.set(job.id, job);
    this.jobIdByPublicCode.set(job.publicCode, job.id);
    this.jobIdByIdempotencyKey.set(`${vendor.id}:${idempotencyKey}`, job.id);

    this.appendEvent(job.id, null, 'DRAFT', userId, 'vendor', 'Vendor initiated delivery job');
    this.appendEvent(
      job.id,
      'DRAFT',
      'AWAITING_RECIPIENT_PAYMENT',
      userId,
      'vendor',
      'Job submitted with locked pricing snapshot; recipient payment link generated',
    );

    const rawToken = randomBytes(24).toString('base64url');
    this.recipientLinkByJobId.set(job.id, {
      jobId: job.id,
      publicCode: job.publicCode,
      tokenHash: this.hashToken(rawToken),
      expiresAtMs: now.getTime() + 24 * 60 * 60 * 1000, // 24h single-order tracking link
      revokedAtMs: null,
      lastOpenedAtUtc: null,
    });
    this.rawRecipientTokenByJobId.set(job.id, rawToken);

    const baseUrl = process.env.VENDOR_WEB_BASE_URL ?? 'http://localhost:3002';
    const trackingUrl = `${baseUrl}/track/${job.publicCode}?token=${rawToken}`;
    const smsPreview = this.buildSmsPreview(job, trackingUrl);

    if (this.smsService) {
      void this.smsService.sendSms(job.recipientPhoneE164, smsPreview);
    }
    this.persistJob(job);

    return {
      job: this.toSafeVendorJob(job),
      recipientLink: {
        publicCode: job.publicCode,
        token: rawToken,
        trackingUrl,
        expiresAtUtc: job.paymentExpiresAtUtc,
      },
      smsPreview,
      idempotentReplay: false,
    };
  }

  private toSafeVendorJob(job: JobRecord) {
    const maskedPhone = `${job.recipientPhoneE164.slice(0, 6)}****${job.recipientPhoneE164.slice(-2)}`;
    return {
      id: job.id,
      publicCode: job.publicCode,
      vendorId: job.vendorId,
      vendorName: job.vendorName,
      recipientFirstName: job.recipientFirstName,
      recipientPhoneMasked: maskedPhone,
      pickupPlaceName: job.pickupPlaceName,
      dropoffPlaceName: job.dropoffPlaceName,
      dropoffMeetingPoint: job.dropoffMeetingPoint,
      category: job.category,
      sizeBand: job.sizeBand,
      valueBandGhs: job.valueBandGhs,
      readyInMinutes: job.readyInMinutes,
      status: job.status,
      deliveryFeePesewas: job.deliveryFeePesewas,
      serviceFeePesewas: job.serviceFeePesewas,
      stepperEarningPesewas: job.stepperEarningPesewas,
      doorstepGrossPesewas: job.doorstepGrossPesewas,
      recipientTotalPesewas: job.recipientTotalPesewas,
      pricingSnapshot: job.pricingSnapshot,
      paymentExpiresAtUtc: job.paymentExpiresAtUtc,
      paymentExtendedOnce: job.paymentExtendedOnce,
      createdAtUtc: job.createdAtUtc,
    };
  }

  listVendorJobs(userId: string) {
    const vendor = this.vendorService.getVendorForUser(userId);
    return Array.from(this.jobsById.values())
      .filter((j) => j.vendorId === vendor.id)
      .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
      .map((j) => this.toSafeVendorJob(j));
  }

  extendPaymentWindow(userId: string, jobId: string) {
    const vendor = this.vendorService.getVendorForUser(userId);
    const job = this.jobsById.get(jobId);
    if (!job || job.vendorId !== vendor.id) {
      throw new NotFoundException('Job not found for vendor.');
    }
    if (job.status !== 'AWAITING_RECIPIENT_PAYMENT' && job.status !== 'PAYMENT_FAILED') {
      throw new BadRequestException('Only unpaid jobs can extend the payment window.');
    }
    if (job.paymentExtendedOnce) {
      throw new BadRequestException('Payment window may only be extended once by 10 minutes (FR-15).');
    }

    const newExpiry = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    job.paymentExpiresAtUtc = newExpiry;
    job.paymentExtendedOnce = true;
    job.updatedAtUtc = new Date().toISOString();

    this.appendEvent(
      job.id,
      job.status,
      job.status,
      userId,
      'vendor',
      'Vendor extended recipient payment window by 10 minutes',
    );
    return this.toSafeVendorJob(job);
  }

  cancelBeforePayment(userId: string, jobId: string, reason: string) {
    const vendor = this.vendorService.getVendorForUser(userId);
    const job = this.jobsById.get(jobId);
    if (!job || job.vendorId !== vendor.id) {
      throw new NotFoundException('Job not found for vendor.');
    }
    if (job.status !== 'AWAITING_RECIPIENT_PAYMENT' && job.status !== 'PAYMENT_FAILED') {
      throw new BadRequestException('Phase 2 vendor cancellation applies only before payment (FR-37).');
    }
    const prev = job.status;
    assertValidJobTransition(prev, 'CANCELLED');
    job.status = 'CANCELLED';
    job.updatedAtUtc = new Date().toISOString();

    this.appendEvent(job.id, prev, 'CANCELLED', userId, 'vendor', reason || 'Cancelled before payment');
    this.auditLogService.record({
      actorId: userId,
      actorRole: 'vendor',
      action: 'job.cancelled_before_payment',
      targetType: 'job',
      targetId: job.id,
      reason: reason || 'Cancelled before payment',
      beforeJson: { status: prev },
      afterJson: { status: 'CANCELLED' },
    });

    return this.toSafeVendorJob(job);
  }

  expireUnpaidJobIfPastWindow(jobId: string, nowMs = Date.now()): JobRecord {
    const job = this.jobsById.get(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (
      (job.status === 'AWAITING_RECIPIENT_PAYMENT' || job.status === 'PAYMENT_FAILED') &&
      nowMs > new Date(job.paymentExpiresAtUtc).getTime()
    ) {
      const prev = job.status;
      assertValidJobTransition(prev, 'CANCELLED');
      job.status = 'CANCELLED';
      job.updatedAtUtc = new Date(nowMs).toISOString();
      this.appendEvent(job.id, prev, 'CANCELLED', 'system', 'system', 'Payment window expired (FR-15)');
    }
    return job;
  }

  getRecipientTrackingView(
    publicCode: string,
    rawToken: string,
    nowMs = Date.now(),
  ): RecipientTrackingView {
    const jobId = this.jobIdByPublicCode.get(publicCode);
    if (!jobId) {
      throw new NotFoundException('Delivery job not found.');
    }
    const link = this.recipientLinkByJobId.get(jobId);
    if (!link || link.revokedAtMs !== null) {
      throw new ForbiddenException('Tracking link is invalid or revoked.');
    }
    if (nowMs > link.expiresAtMs) {
      throw new ForbiddenException('Tracking link has expired.');
    }
    if (this.hashToken(rawToken) !== link.tokenHash) {
      throw new ForbiddenException('Invalid recipient tracking token.');
    }

    link.lastOpenedAtUtc = new Date(nowMs).toISOString();
    const job = this.expireUnpaidJobIfPastWindow(jobId, nowMs);
    const events = this.eventsByJobId.get(job.id) ?? [];

    return {
      publicCode: job.publicCode,
      vendorName: job.vendorName,
      categoryLabel: job.containsMedicine ? 'Sealed pharmacy item' : job.category,
      pickupCluster: job.pickupPlaceName,
      dropoffPlaceName: job.dropoffPlaceName,
      publicMeetingPoint: job.dropoffMeetingPoint,
      deliveryFeePesewas: job.deliveryFeePesewas,
      serviceFeePesewas: job.serviceFeePesewas,
      recipientTotalPesewas: job.recipientTotalPesewas,
      status: job.status,
      paymentExpiresAtUtc: job.paymentExpiresAtUtc,
      productPaymentDisclaimer:
        'Delivery only — this does not pay for your food/items. Pay the vendor directly for products.',
      helpContact: 'Doorstep Pilot Support (07:00–23:00 Africa/Accra)',
      timeline: events.map((e) => ({
        status: e.toStatus,
        reason: e.reason,
        timestampUtc: e.createdAtUtc,
      })),
    };
  }

  listAllJobsForAdmin() {
    return Array.from(this.jobsById.values())
      .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
      .map((j) => this.toSafeVendorJob(j));
  }

  getAdminJobTimeline(jobId: string) {
    const job = this.jobsById.get(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    return {
      job: this.toSafeVendorJob(job),
      events: this.eventsByJobId.get(job.id) ?? [],
    };
  }

  getJobEntityById(jobId: string): JobRecord | undefined {
    return this.jobsById.get(jobId);
  }

  /**
   * Called ONLY by verified webhook processing (or authorised finance reconciliation).
   * Moves job from AWAITING_RECIPIENT_PAYMENT / PAYMENT_FAILED -> SEARCHING_STEPPER.
   */
  markJobPaidByWebhook(jobId: string, providerReference: string): JobRecord {
    const job = this.jobsById.get(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    const prev = job.status;
    assertValidJobTransition(prev, 'SEARCHING_STEPPER');
    job.status = 'SEARCHING_STEPPER';
    job.updatedAtUtc = new Date().toISOString();
    this.appendEvent(
      job.id,
      prev,
      'SEARCHING_STEPPER',
      'system:paystack-webhook',
      'system',
      `Verified MoMo payment confirmed (${providerReference}); ready for Stepper matching`,
    );
    this.persistJob(job);
    return job;
  }

  /**
   * Called during authorised refund of a paid pre-pickup job.
   */
  markJobCancelledForRefund(
    jobId: string,
    actorId: string,
    actorRole: string,
    reason: string,
  ): JobRecord {
    const job = this.jobsById.get(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (job.status === 'CANCELLED') {
      job.locationSharingActive = false;
      return job;
    }
    const prev = job.status;
    assertValidJobTransition(prev, 'CANCELLED');
    job.status = 'CANCELLED';
    job.locationSharingActive = false;
    job.updatedAtUtc = new Date().toISOString();
    this.appendEvent(job.id, prev, 'CANCELLED', actorId, actorRole, `Refunded & cancelled: ${reason}`);
    return job;
  }

  /**
   * Transitions a job through validated Phase 4 custody states.
   * Stops location sharing automatically on terminal states (DELIVERED, COMPLETED, CANCELLED, RETURNED_TO_VENDOR).
   */
  transitionJobState(input: {
    jobId: string;
    toStatus: JobStatus;
    actorId: string;
    actorRole: string;
    reason: string;
    assignedStepperId?: string | null;
  }): JobRecord {
    const job = this.jobsById.get(input.jobId);
    if (!job) throw new NotFoundException('Job not found.');
    const prev = job.status;
    assertValidJobTransition(prev, input.toStatus);
    job.status = input.toStatus;
    if (input.assignedStepperId !== undefined) {
      job.assignedStepperId = input.assignedStepperId;
    }

    const activeLocationStates: JobStatus[] = [
      'STEPPER_ASSIGNED',
      'STEPPER_EN_ROUTE_PICKUP',
      'AT_PICKUP',
      'PICKED_UP',
      'EN_ROUTE_DROPOFF',
      'AT_DROPOFF',
    ];
    job.locationSharingActive = activeLocationStates.includes(input.toStatus);
    job.updatedAtUtc = new Date().toISOString();

    this.appendEvent(job.id, prev, input.toStatus, input.actorId, input.actorRole, input.reason);
    this.persistJob(job);
    return job;
  }
}
