import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { DeliveryService } from '../src/delivery/delivery.service';
import { JobsService } from '../src/jobs/jobs.service';
import { MatchingService } from '../src/matching/matching.service';
import { LedgerService } from '../src/payments/ledger.service';
import { PaystackPaymentProvider } from '../src/payments/payment-provider';
import { PaymentsService } from '../src/payments/payments.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { VendorService } from '../src/vendors/vendor.service';
import { VerificationService } from '../src/verification/verification.service';

async function createPhase4Context() {
  const auditLogService = new AuditLogService();
  const authService = new AuthService();
  const campusService = new CampusService();
  campusService.seedUgLegonPilot();
  const storageService = new StorageService();
  const verificationService = new VerificationService(authService, storageService, auditLogService);
  const vendorService = new VendorService(authService, storageService, auditLogService);
  const pricingService = new PricingService(campusService);
  const jobsService = new JobsService(vendorService, campusService, pricingService, auditLogService);
  const ledgerService = new LedgerService();
  const paystackProvider = new PaystackPaymentProvider();
  const paymentsService = new PaymentsService(
    jobsService,
    ledgerService,
    paystackProvider,
    auditLogService,
  );
  const matchingService = new MatchingService(authService, verificationService, jobsService);
  const deliveryService = new DeliveryService(
    jobsService,
    matchingService,
    storageService,
    auditLogService,
  );

  // Approved Freshspoon vendor
  const vOtp = authService.requestOtp('0541585700');
  const owner = authService.verifyOtp('0541585700', vOtp.devPreviewOtp!, 'Freshspoon Owner');
  const vendor = vendorService.onboardVendor(owner.user.id, {
    campusId: 'ug-legon',
    name: 'Freshspoon Ghana',
    category: 'food',
    pickupPlaceId: 'ug-pent-block-b',
    pickupLandmark: 'Pent Block B',
    orderPhone: '0541585700',
    productMomoPhone: '0541585700',
    productMomoName: 'Freshspoon Ghana',
    openingHours: '08:00-22:00',
    sealedPackagingAgreed: true,
  });
  vendorService.decideVendor(vendor.id, 'rev-1', 'verification_reviewer', 'approved', 'Anchor vendor');

  // Helper to create & approve a Stepper
  const makeApprovedStepper = (phone: string, name: string, studentId: string) => {
    const otp = authService.requestOtp(phone);
    const s = authService.verifyOtp(phone, otp.devPreviewOtp!, name);
    const vCase = verificationService.submitStepperVerification(s.user.id, {
      legalName: name,
      dateOfBirth: '2003-04-12',
      campusId: 'ug-legon',
      hallOrHostel: 'Pent',
      block: 'B',
      programme: 'BSc CS',
      level: '300',
      studentIdNumber: studentId,
      transportMode: 'walking',
      payoutMomoPhone: phone,
      payoutMomoName: name,
      codeOfConductAccepted: true,
    });
    verificationService.decideCase(vCase.id, 'rev-1', 'verification_reviewer', 'approved', 'Verified');
    return s.user;
  };

  const stepper1 = makeApprovedStepper('0241000001', 'Kwame Stepper', '10110001');
  const stepper2 = makeApprovedStepper('0241000002', 'Yaw Stepper', '10110002');

  // Helper to create a paid job (SEARCHING_STEPPER)
  const createPaidJob = async (
    key: string,
    valueBandGhs: '0_50' | '51_100' | '101_200' | '201_300' = '0_50',
  ) => {
    const created = jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: key,
      recipientFirstName: 'Ama',
      recipientPhone: '0247778899',
      recipientRoomPrivate: 'Room C-204',
      dropoffPlaceId: 'ug-bani',
      category: 'food',
      itemDescription: '1 sealed jollof pack',
      sizeBand: 'small',
      valueBandGhs,
      readyInMinutes: 0,
      recipientOrderedConfirmed: true,
      productPaidDirectConfirmed: true,
      packageSealedConfirmed: true,
      notProhibitedConfirmed: true,
    });
    const init = await paymentsService.initialisePayment({
      jobId: created.job.id,
      idempotencyKey: `pay-${key}`,
    });
    const payload = JSON.stringify({
      id: `evt-${key}`,
      event: 'charge.success',
      data: {
        id: 1001,
        reference: init.payment.providerReference,
        amount: created.job.recipientTotalPesewas,
        currency: 'GHS',
        status: 'success',
      },
    });
    paymentsService.processPaystackWebhook(payload, paystackProvider.signTestWebhookPayload(payload));
    return created.job;
  };

  return {
    auditLogService,
    verificationService,
    jobsService,
    matchingService,
    deliveryService,
    stepper1,
    stepper2,
    createPaidJob,
  };
}

describe('Phase 4 — Matching, Atomic Accept, Pickup Proof, Delivery OTP & Location Stop', () => {
  const daytime = new Date('2026-12-28T13:00:00Z'); // 13:00 Africa/Accra (within 07:00-23:00)
  const lateNight = new Date('2026-12-28T23:30:00Z'); // 23:30 Africa/Accra (outside pilot hours)

  it('enforces pilot hours, value caps (GH₵100 vs GH₵300), and hides recipient PII on offers', async () => {
    const { verificationService, matchingService, stepper1, stepper2, createPaidJob } =
      await createPhase4Context();

    // Outside 07:00-23:00 blocked
    expect(() =>
      matchingService.goOnline(stepper1.id, {
        currentZoneId: 'ug-north-pilot',
        transportMode: 'walking',
        nowDate: lateNight,
      }),
    ).toThrow(ForbiddenException);

    // Go online during pilot hours
    matchingService.goOnline(stepper1.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'walking',
      nowDate: daytime,
    });
    matchingService.goOnline(stepper2.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'bicycle',
      nowDate: daytime,
    });

    // Promote stepper2 to Trusted (GH₵300 cap); stepper1 remains Probationary (GH₵100 cap)
    verificationService.setTrustTier(stepper2.id, 'Trusted');

    // High-value GH₵201-300 job offered ONLY to Trusted stepper2 (AC-08)
    const highValueJob = await createPaidJob('hv-job-1', '201_300');
    const offers = matchingService.dispatchOfferWave(highValueJob.id, 1, daytime);
    expect(offers).toHaveLength(1);
    expect(offers[0].stepperUserId).toBe(stepper2.id);
    expect(offers[0].exactEarningDisplay).toBe('You earn GH₵5.70');

    // Offer hides recipient phone and room
    const offerJson = JSON.stringify(offers[0]);
    expect(offerJson).not.toContain('0247778899');
    expect(offerJson).not.toContain('C-204');
  });

  it('enforces atomic first-accept-wins, pickup proof, delivery OTP, and stops location sharing', async () => {
    const { jobsService, matchingService, deliveryService, stepper1, stepper2, createPaidJob } =
      await createPhase4Context();

    matchingService.goOnline(stepper1.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'walking',
      nowDate: daytime,
    });
    matchingService.goOnline(stepper2.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'walking',
      nowDate: daytime,
    });
    matchingService.setRoute(stepper1.id, {
      fromPlaceId: 'ug-pent-block-b',
      toPlaceId: 'ug-bani',
      departureTime: '13:15',
    });

    const job = await createPaidJob('normal-job-1', '0_50');
    const offers = matchingService.dispatchOfferWave(job.id, 1, daytime);
    expect(offers).toHaveLength(2);

    // Stepper 1 accepts first; Stepper 2 gets ConflictException ('Job already taken')
    const accepted = deliveryService.acceptJobAndIssueCodes(stepper1.id, job.id);
    expect(accepted.job.status).toBe('STEPPER_ASSIGNED');
    expect(() => deliveryService.acceptJobAndIssueCodes(stepper2.id, job.id)).toThrow(
      ConflictException,
    );

    // Arrive at pickup
    deliveryService.arriveAtPickup(stepper1.id, job.id);

    // Wrong pickup code rejected (AC-05)
    expect(() =>
      deliveryService.confirmPickup(stepper1.id, job.id, {
        pickupCode: '0000',
        photoBase64: Buffer.from('sealed-bag-photo').toString('base64'),
      }),
    ).toThrow(BadRequestException);

    // Valid pickup code + sealed photo succeeds
    const pickedUp = deliveryService.confirmPickup(stepper1.id, job.id, {
      pickupCode: accepted.vendorPickupCode,
      photoBase64: Buffer.from('sealed-bag-photo').toString('base64'),
      sealNumber: 'SEAL-104',
    });
    expect(pickedUp.status).toBe('EN_ROUTE_DROPOFF');

    // Location update allowed while active
    const ping = deliveryService.recordActiveJobLocation(stepper1.id, job.id, 5.6506, -0.1869);
    expect(ping.locationSharingActive).toBe(true);

    // Arrive at public meeting point
    deliveryService.arriveAtDropoff(stepper1.id, job.id);

    // Wrong delivery OTP rejected (AC-06)
    expect(() => deliveryService.confirmDeliveryWithOtp(stepper1.id, job.id, '9999')).toThrow(
      BadRequestException,
    );
    expect(jobsService.getJobEntityById(job.id)!.status).toBe('AT_DROPOFF');

    // Valid delivery OTP completes delivery and STOPS location sharing (SAF-07)
    const delivered = deliveryService.confirmDeliveryWithOtp(
      stepper1.id,
      job.id,
      accepted.recipientDeliveryOtp,
    );
    expect(delivered.job.status).toBe('DELIVERED');
    expect(delivered.locationSharingActive).toBe(false);
    expect(delivered.earningsReleasedPesewas).toBe(570);

    // Subsequent location ping after completion is rejected
    expect(() =>
      deliveryService.recordActiveJobLocation(stepper1.id, job.id, 5.651, -0.187),
    ).toThrow(ForbiddenException);
  });

  it('handles penalty-free decline, unreachable-recipient return after 5m wait, and safety report', async () => {
    const { auditLogService, matchingService, deliveryService, stepper1, stepper2, createPaidJob } =
      await createPhase4Context();

    matchingService.goOnline(stepper1.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'walking',
      nowDate: daytime,
    });
    matchingService.goOnline(stepper2.id, {
      currentZoneId: 'ug-north-pilot',
      transportMode: 'walking',
      nowDate: daytime,
    });

    const job = await createPaidJob('noshow-job-1', '0_50');
    matchingService.dispatchOfferWave(job.id, 1, daytime);

    // Stepper 1 declines without penalty; Stepper 2 accepts
    const declined = matchingService.declineOffer(stepper1.id, job.id, daytime);
    expect(declined.declined).toBe(true);
    expect(declined.penaltyApplied).toBe(false);

    const accepted = deliveryService.acceptJobAndIssueCodes(stepper2.id, job.id);
    deliveryService.arriveAtPickup(stepper2.id, job.id);
    deliveryService.confirmPickup(stepper2.id, job.id, {
      pickupCode: accepted.vendorPickupCode,
      photoBase64: Buffer.from('sealed-bag-photo').toString('base64'),
    });

    const arriveMs = Date.now();
    deliveryService.arriveAtDropoff(stepper2.id, job.id, arriveMs);

    // Too early (< 5 min) rejected
    expect(() =>
      deliveryService.markUnreachableReturnToVendor(stepper2.id, job.id, {
        reminderSent: true,
        maskedCallAttempted: true,
        nowMs: arriveMs + 2 * 60 * 1000,
      }),
    ).toThrow(BadRequestException);

    // After 5 minutes + reminder + masked call -> RETURNED_TO_VENDOR
    const returned = deliveryService.markUnreachableReturnToVendor(stepper2.id, job.id, {
      reminderSent: true,
      maskedCallAttempted: true,
      nowMs: arriveMs + 6 * 60 * 1000,
    });
    expect(returned.job.status).toBe('RETURNED_TO_VENDOR');
    expect(returned.locationSharingActive).toBe(false);
    expect(returned.stepperEarningEligiblePesewas).toBe(570);
    expect(returned.recipientDeliveryRefundEligible).toBe(false);

    // Masked message & SOS safety report
    const msg = deliveryService.postMaskedMessage({
      jobId: job.id,
      senderRole: 'stepper',
      senderDisplayName: 'Verified Stepper',
      body: 'I am at Bani main entrance.',
    });
    expect(msg.senderDisplayName).toBe('Verified Stepper');

    const report = deliveryService.createSafetyReport({
      jobId: job.id,
      reporterUserId: stepper2.id,
      reporterRole: 'stepper',
      reportType: 'room_entry_request',
      details: 'Recipient asked me to come upstairs to a room; I remained at the entrance.',
    });
    expect(report.status).toBe('open');
    expect(
      auditLogService.list({ targetType: 'job', targetId: job.id }).some((e) => e.action === 'safety_report.room_entry_request'),
    ).toBe(true);
  });
});
