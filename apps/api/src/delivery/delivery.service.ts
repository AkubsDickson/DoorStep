import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { MatchingService } from '../matching/matching.service';
import { StorageService } from '../storage/storage.service';

export interface JobProofRecord {
  jobId: string;
  pickupCodeHash: string;
  pickupCodeAttemptsRemaining: number;
  pickupPhotoObjectKey: string | null;
  sealNumber: string | null;
  pickupConfirmedAtUtc: string | null;
  deliveryOtpHash: string;
  deliveryOtpAttemptsRemaining: number;
  dropoffArrivedAtMs: number | null;
  deliveryConfirmedAtUtc: string | null;
  overrideByAdminId: string | null;
  overrideReason: string | null;
}

export interface MaskedJobMessage {
  id: string;
  jobId: string;
  senderRole: 'recipient' | 'stepper' | 'vendor' | 'ops';
  senderDisplayName: string;
  body: string;
  createdAtUtc: string;
}

export interface SafetyReportRecord {
  id: string;
  jobId: string;
  reporterUserId: string;
  reportType: 'sos' | 'harassment' | 'room_entry_request' | 'cash_demand' | 'prohibited_item' | 'accident' | 'other';
  details: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAtUtc: string;
}

@Injectable()
export class DeliveryService implements OnModuleInit {
  private readonly proofsByJobId = new Map<string, JobProofRecord>();
  private readonly messagesByJobId = new Map<string, MaskedJobMessage[]>();
  private readonly locationPingsByJobId = new Map<
    string,
    Array<{ lat: number; lng: number; timestampUtc: string }>
  >();
  private readonly safetyReports: SafetyReportRecord[] = [];
  private readonly codeSalt: string;

  constructor(
    private readonly jobsService: JobsService,
    private readonly matchingService: MatchingService,
    private readonly storageService: StorageService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {
    this.codeSalt = process.env.JWT_REFRESH_SECRET || randomBytes(16).toString('hex');
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { key, payload } of await this.databaseService.loadStateNamespace<JobProofRecord>('job_proofs')) {
      this.proofsByJobId.set(key, payload);
    }
    for (const { key, payload } of await this.databaseService.loadStateNamespace<MaskedJobMessage[]>('job_messages')) {
      this.messagesByJobId.set(key, payload);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<SafetyReportRecord>('safety_reports')) {
      this.safetyReports.push(payload);
    }
  }

  private persistProof(proof: JobProofRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('job_proofs', proof.jobId, proof).catch(() => {});
  }

  private hashCode(jobId: string, code: string): string {
    return createHash('sha256').update(`${this.codeSalt}:${jobId}:${code}`).digest('hex');
  }

  private verifyCode(jobId: string, expectedHash: string, candidate: string): boolean {
    const a = Buffer.from(expectedHash, 'hex');
    const b = Buffer.from(this.hashCode(jobId, candidate), 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  /**
   * Generates distinct 4-digit vendor pickup code and 4-digit recipient delivery OTP on acceptance.
   * Delivery OTP is returned ONLY to recipient channels — never to the Stepper.
   */
  acceptJobAndIssueCodes(stepperUserId: string, jobId: string) {
    const { job, offer } = this.matchingService.acceptOffer(stepperUserId, jobId);

    const pickupCode = String(randomInt(1000, 10000));
    let deliveryOtp = String(randomInt(1000, 10000));
    if (deliveryOtp === pickupCode) {
      deliveryOtp = String(((Number(pickupCode) + 137) % 9000) + 1000);
    }

    const proof: JobProofRecord = {
      jobId: job.id,
      pickupCodeHash: this.hashCode(job.id, pickupCode),
      pickupCodeAttemptsRemaining: 5,
      pickupPhotoObjectKey: null,
      sealNumber: null,
      pickupConfirmedAtUtc: null,
      deliveryOtpHash: this.hashCode(job.id, deliveryOtp),
      deliveryOtpAttemptsRemaining: 5,
      dropoffArrivedAtMs: null,
      deliveryConfirmedAtUtc: null,
      overrideByAdminId: null,
      overrideReason: null,
    };
    this.proofsByJobId.set(job.id, proof);
    this.persistProof(proof);

    return {
      job,
      offer,
      /** For vendor pickup verification only */
      vendorPickupCode: pickupCode,
      /** For recipient SMS/tracking link only — never sent to Stepper */
      recipientDeliveryOtp: deliveryOtp,
    };
  }

  private assertAssignedStepper(stepperUserId: string, jobId: string) {
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (job.assignedStepperId !== stepperUserId) {
      throw new ForbiddenException('You are not the assigned Stepper for this job.');
    }
    return job;
  }

  arriveAtPickup(stepperUserId: string, jobId: string) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (job.status === 'STEPPER_ASSIGNED') {
      this.jobsService.transitionJobState({
        jobId,
        toStatus: 'STEPPER_EN_ROUTE_PICKUP',
        actorId: stepperUserId,
        actorRole: 'stepper',
        reason: 'Stepper travelling to vendor pickup point',
      });
    }
    return this.jobsService.transitionJobState({
      jobId,
      toStatus: 'AT_PICKUP',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Stepper arrived at vendor pickup point',
    });
  }

  /**
   * AC-05: Requires valid 4-digit vendor pickup code AND sealed-package photo.
   */
  confirmPickup(
    stepperUserId: string,
    jobId: string,
    input: { pickupCode: string; photoBase64: string; sealNumber?: string },
  ) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (job.status !== 'AT_PICKUP') {
      throw new BadRequestException('Stepper must be AT_PICKUP before confirming pickup.');
    }
    if (!input.photoBase64 || input.photoBase64.trim().length < 8) {
      throw new BadRequestException('A sealed-package photo is required before pickup (AC-05).');
    }

    const proof = this.proofsByJobId.get(jobId);
    if (!proof) throw new NotFoundException('Pickup proof record missing.');
    if (proof.pickupCodeAttemptsRemaining <= 0) {
      throw new ForbiddenException('Pickup code attempts exhausted; contact Operations.');
    }

    if (!this.verifyCode(jobId, proof.pickupCodeHash, input.pickupCode)) {
      proof.pickupCodeAttemptsRemaining -= 1;
      throw new BadRequestException(
        `Invalid pickup code. Attempts remaining: ${proof.pickupCodeAttemptsRemaining}`,
      );
    }

    const storedPhoto = this.storageService.putPrivateObject({
      folder: 'vendor-verification',
      ownerId: job.id,
      documentType: 'pickup_sealed_package',
      mimeType: 'image/jpeg',
      contentBase64: input.photoBase64,
    });

    proof.pickupPhotoObjectKey = storedPhoto.objectKey;
    proof.sealNumber = input.sealNumber?.trim() || null;
    proof.pickupConfirmedAtUtc = new Date().toISOString();
    this.persistProof(proof);

    this.jobsService.transitionJobState({
      jobId,
      toStatus: 'PICKED_UP',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Pickup code verified and sealed-package photo uploaded',
    });

    return this.jobsService.transitionJobState({
      jobId,
      toStatus: 'EN_ROUTE_DROPOFF',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Stepper en route to public meeting point',
    });
  }

  /**
   * SAF-07: Live location accepted ONLY while job is active; rejected after DELIVERED/CANCELLED.
   */
  recordActiveJobLocation(stepperUserId: string, jobId: string, lat: number, lng: number) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (!job.locationSharingActive) {
      throw new ForbiddenException(
        'Location sharing is stopped because this job is no longer active (SAF-07).',
      );
    }
    const pings = this.locationPingsByJobId.get(jobId) ?? [];
    const ping = { lat, lng, timestampUtc: new Date().toISOString() };
    pings.push(ping);
    this.locationPingsByJobId.set(jobId, pings);
    return { recorded: true, locationSharingActive: true, ping };
  }

  arriveAtDropoff(stepperUserId: string, jobId: string, nowMs = Date.now()) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (job.status !== 'EN_ROUTE_DROPOFF') {
      throw new BadRequestException('Job must be EN_ROUTE_DROPOFF before arriving at drop-off.');
    }
    const proof = this.proofsByJobId.get(jobId);
    if (proof) {
      proof.dropoffArrivedAtMs = nowMs;
    }
    return this.jobsService.transitionJobState({
      jobId,
      toStatus: 'AT_DROPOFF',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: `Stepper arrived at public meeting point (${job.dropoffMeetingPoint}); 5-min wait timer started`,
    });
  }

  /**
   * AC-06: Completes delivery ONLY with valid recipient 4-digit OTP.
   * Stops location sharing immediately and releases active job slot.
   */
  confirmDeliveryWithOtp(stepperUserId: string, jobId: string, deliveryOtp: string) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (job.status !== 'AT_DROPOFF') {
      throw new BadRequestException('Stepper must be AT_DROPOFF to confirm delivery.');
    }

    const proof = this.proofsByJobId.get(jobId);
    if (!proof) throw new NotFoundException('Delivery OTP proof record missing.');
    if (proof.deliveryOtpAttemptsRemaining <= 0) {
      throw new ForbiddenException('Delivery OTP attempts exhausted; contact Operations.');
    }

    if (!this.verifyCode(jobId, proof.deliveryOtpHash, deliveryOtp)) {
      proof.deliveryOtpAttemptsRemaining -= 1;
      throw new BadRequestException(
        `Invalid recipient OTP. Attempts remaining: ${proof.deliveryOtpAttemptsRemaining}`,
      );
    }

    proof.deliveryConfirmedAtUtc = new Date().toISOString();
    this.persistProof(proof);
    const updated = this.jobsService.transitionJobState({
      jobId,
      toStatus: 'DELIVERED',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Recipient OTP verified; location sharing stopped and Stepper earnings released',
    });

    this.matchingService.releaseActiveJobForStepper(stepperUserId);

    return {
      job: updated,
      locationSharingActive: updated.locationSharingActive,
      earningsReleasedPesewas: updated.stepperEarningPesewas,
    };
  }

  /**
   * FR-32: Audited Operations override for dead-phone / no-OTP fallback.
   */
  adminOverrideDelivery(adminUserId: string, adminRole: string, jobId: string, reason: string) {
    if (!reason || reason.trim().length < 5) {
      throw new BadRequestException('Detailed audit reason is required for OTP override (FR-32).');
    }
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    const proof = this.proofsByJobId.get(jobId);
    if (proof) {
      proof.overrideByAdminId = adminUserId;
      proof.overrideReason = reason.trim();
      proof.deliveryConfirmedAtUtc = new Date().toISOString();
    this.persistProof(proof);
    }

    const updated = this.jobsService.transitionJobState({
      jobId,
      toStatus: 'DELIVERED',
      actorId: adminUserId,
      actorRole: adminRole,
      reason: `Audited Operations OTP override: ${reason.trim()}`,
    });

    if (job.assignedStepperId) {
      this.matchingService.releaseActiveJobForStepper(job.assignedStepperId);
    }

    this.auditLogService.record({
      actorId: adminUserId,
      actorRole: adminRole,
      action: 'delivery.otp_override',
      targetType: 'job',
      targetId: jobId,
      reason: reason.trim(),
      beforeJson: { status: 'AT_DROPOFF' },
      afterJson: { status: 'DELIVERED' },
    });

    return updated;
  }

  /**
   * FR-41 / AC-09: Recipient no-show after 5-minute wait -> RETURNED_TO_VENDOR.
   */
  markUnreachableReturnToVendor(
    stepperUserId: string,
    jobId: string,
    input: { reminderSent: boolean; maskedCallAttempted: boolean; nowMs?: number },
  ) {
    const job = this.assertAssignedStepper(stepperUserId, jobId);
    if (job.status !== 'AT_DROPOFF') {
      throw new BadRequestException('Job must be AT_DROPOFF for unreachable-recipient return.');
    }
    const proof = this.proofsByJobId.get(jobId);
    const nowMs = input.nowMs ?? Date.now();
    const waitedMs = proof?.dropoffArrivedAtMs ? nowMs - proof.dropoffArrivedAtMs : 0;
    if (waitedMs < 5 * 60 * 1000) {
      throw new BadRequestException('Must wait at least 5 minutes at drop-off before return (FR-30).');
    }
    if (!input.reminderSent || !input.maskedCallAttempted) {
      throw new BadRequestException(
        'Must send reminder and attempt masked call before marking recipient unreachable (FR-41).',
      );
    }

    const updated = this.jobsService.transitionJobState({
      jobId,
      toStatus: 'RETURNED_TO_VENDOR',
      actorId: stepperUserId,
      actorRole: 'stepper',
      reason: 'Recipient no-show after 5-minute wait, reminder, and masked call; returned to vendor',
    });

    this.matchingService.releaseActiveJobForStepper(stepperUserId);

    return {
      job: updated,
      locationSharingActive: updated.locationSharingActive,
      stepperEarningEligiblePesewas: updated.stepperEarningPesewas,
      recipientDeliveryRefundEligible: false,
    };
  }

  postMaskedMessage(input: {
    jobId: string;
    senderRole: 'recipient' | 'stepper' | 'vendor' | 'ops';
    senderDisplayName: string;
    body: string;
  }): MaskedJobMessage {
    const job = this.jobsService.getJobEntityById(input.jobId);
    if (!job) throw new NotFoundException('Job not found.');
    const msg: MaskedJobMessage = {
      id: randomUUID(),
      jobId: job.id,
      senderRole: input.senderRole,
      senderDisplayName: input.senderDisplayName,
      body: input.body.trim(),
      createdAtUtc: new Date().toISOString(),
    };
    const list = this.messagesByJobId.get(job.id) ?? [];
    list.push(msg);
    this.messagesByJobId.set(job.id, list);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('job_messages', job.id, list).catch(() => {});
    }
    return msg;
  }

  listMaskedMessages(jobId: string): MaskedJobMessage[] {
    return this.messagesByJobId.get(jobId) ?? [];
  }

  createSafetyReport(input: {
    jobId: string;
    reporterUserId: string;
    reporterRole: string;
    reportType: SafetyReportRecord['reportType'];
    details: string;
  }): SafetyReportRecord {
    const report: SafetyReportRecord = {
      id: randomUUID(),
      jobId: input.jobId,
      reporterUserId: input.reporterUserId,
      reportType: input.reportType,
      details: input.details.trim(),
      status: 'open',
      createdAtUtc: new Date().toISOString(),
    };
    this.safetyReports.push(report);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('safety_reports', report.id, report).catch(() => {});
    }

    this.auditLogService.record({
      actorId: input.reporterUserId,
      actorRole: input.reporterRole,
      action: `safety_report.${input.reportType}`,
      targetType: 'job',
      targetId: input.jobId,
      reason: input.details.trim(),
      beforeJson: null,
      afterJson: { reportId: report.id, status: 'open' },
    });

    return report;
  }
}
