import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { assertValidJobTransition } from '../src/jobs/job-state-machine';
import { JobsService } from '../src/jobs/jobs.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { VendorService } from '../src/vendors/vendor.service';

function createPhase2Context() {
  const auditLogService = new AuditLogService();
  const authService = new AuthService();
  const campusService = new CampusService();
  campusService.seedUgLegonPilot();
  const storageService = new StorageService();
  const vendorService = new VendorService(authService, storageService, auditLogService);
  const pricingService = new PricingService(campusService);
  const jobsService = new JobsService(vendorService, campusService, pricingService, auditLogService);

  // Onboard and approve Freshspoon anchor vendor
  const otp = authService.requestOtp('0541585700');
  const owner = authService.verifyOtp('0541585700', otp.devPreviewOtp!, 'Freshspoon Owner');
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
  vendorService.decideVendor(vendor.id, 'reviewer-1', 'verification_reviewer', 'approved', 'Anchor vendor');

  return {
    auditLogService,
    authService,
    campusService,
    vendorService,
    pricingService,
    jobsService,
    owner,
    vendor,
  };
}

describe('Phase 2 — Pricing Engine, Job Posting, State Machine & Recipient Link', () => {
  it('reconciles locked pricing examples in integer pesewas (intra-block, average GH₵6, rain GH₵9.50)', () => {
    const { pricingService } = createPhase2Context();

    // Example 1: Intra-block GH₵3 + GH₵1 = GH₵4.00; Stepper GH₵2.85; Doorstep GH₵1.15
    const intra = pricingService.calculateQuote({
      campusId: 'ug-legon',
      pickupPlaceId: 'ug-pent-block-b',
      dropoffPlaceId: 'ug-pent-block-b',
      sizeBand: 'small',
    });
    expect(intra.distanceBand).toBe('A');
    expect(intra.deliveryFeePesewas).toBe(300);
    expect(intra.serviceFeePesewas).toBe(100);
    expect(intra.recipientTotalPesewas).toBe(400);
    expect(intra.stepperEarningPesewas).toBe(285);
    expect(intra.doorstepDeliverySharePesewas).toBe(15);
    expect(intra.doorstepGrossPesewas).toBe(115);

    // Example 2: Average GH₵6 (Band D: Pent B -> Bani 950m) + GH₵1 = GH₵7.00; Stepper GH₵5.70; Doorstep GH₵1.30
    const avg = pricingService.calculateQuote({
      campusId: 'ug-legon',
      pickupPlaceId: 'ug-pent-block-b',
      dropoffPlaceId: 'ug-bani',
      sizeBand: 'small',
    });
    expect(avg.distanceBand).toBe('D');
    expect(avg.deliveryFeePesewas).toBe(600);
    expect(avg.serviceFeePesewas).toBe(100);
    expect(avg.recipientTotalPesewas).toBe(700);
    expect(avg.stepperEarningPesewas).toBe(570);
    expect(avg.doorstepDeliverySharePesewas).toBe(30);
    expect(avg.doorstepGrossPesewas).toBe(130);

    // Example 3 (Part 2 Section 5.4): Bush Canteen -> TF (1650m Band E GH₵8) + rain GH₵1.50 = GH₵9.50
    // Stepper: 95% * 950 = 902.5 -> half-pesewa UP = 903 (GH₵9.03); Doorstep share = 47 + 100 = 147 (GH₵1.47)
    const rain = pricingService.calculateQuote({
      campusId: 'ug-legon',
      pickupPlaceId: 'ug-bush-canteen',
      dropoffPlaceId: 'ug-tf',
      sizeBand: 'small',
      rainMode: true,
    });
    expect(rain.distanceBand).toBe('E');
    expect(rain.deliveryFeePesewas).toBe(950);
    expect(rain.recipientTotalPesewas).toBe(1050);
    expect(rain.stepperEarningPesewas).toBe(903);
    expect(rain.doorstepDeliverySharePesewas).toBe(47);
    expect(rain.doorstepGrossPesewas).toBe(147);

    // PR-08 cap on rain + late + fragile (150 + 100 + 100 = 350 -> capped at 300)
    const cappedAddons = pricingService.calculateQuote({
      campusId: 'ug-legon',
      pickupPlaceId: 'ug-pent-block-b',
      dropoffPlaceId: 'ug-bani',
      sizeBand: 'small',
      rainMode: true,
      lateNight: true,
      fragile: true,
    });
    expect(cappedAddons.specialAddonsUncappedPesewas).toBe(350);
    expect(cappedAddons.specialAddonsAppliedPesewas).toBe(300);
    expect(cappedAddons.deliveryFeePesewas).toBe(900);
  });

  it('creates job idempotently, preserves pricing snapshot, and serves privacy-safe recipient link', () => {
    const { jobsService, owner } = createPhase2Context();

    const first = jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: 'freshspoon-order-001',
      recipientFirstName: 'Ama',
      recipientPhone: '0247778899',
      recipientRoomPrivate: 'Room B-412',
      dropoffPlaceId: 'ug-pent-block-b',
      category: 'food',
      itemDescription: '1 sealed yoghurt parfait pack',
      sizeBand: 'small',
      valueBandGhs: '0_50',
      readyInMinutes: 0,
      recipientOrderedConfirmed: true,
      productPaidDirectConfirmed: true,
      packageSealedConfirmed: true,
      notProhibitedConfirmed: true,
    });

    expect(first.idempotentReplay).toBe(false);
    expect(first.job.deliveryFeePesewas).toBe(300);
    expect(first.job.serviceFeePesewas).toBe(100);
    expect(first.job.recipientTotalPesewas).toBe(400);
    expect(first.job.stepperEarningPesewas).toBe(285);
    expect(first.job.pricingSnapshot.deliveryFeePesewas).toBe(300);

    // Duplicate submit with same Idempotency-Key returns the same job without duplicating
    const replay = jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: 'freshspoon-order-001',
      recipientFirstName: 'Ama',
      recipientPhone: '0247778899',
      dropoffPlaceId: 'ug-pent-block-b',
      category: 'food',
      itemDescription: '1 sealed yoghurt parfait pack',
      sizeBand: 'small',
      valueBandGhs: '0_50',
      readyInMinutes: 0,
      recipientOrderedConfirmed: true,
      productPaidDirectConfirmed: true,
      packageSealedConfirmed: true,
      notProhibitedConfirmed: true,
    });
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.job.id).toBe(first.job.id);
    expect(jobsService.listVendorJobs(owner.user.id)).toHaveLength(1);

    // Recipient without app opens signed tracking link and sees exact same total, NO room number, NO full phone
    const tracking = jobsService.getRecipientTrackingView(
      first.recipientLink.publicCode,
      first.recipientLink.token,
    );
    expect(tracking.recipientTotalPesewas).toBe(400);
    expect(tracking.deliveryFeePesewas).toBe(300);
    expect(tracking.serviceFeePesewas).toBe(100);
    expect(tracking.publicMeetingPoint).toBe('Pent Block B entrance');
    const serialized = JSON.stringify(tracking);
    expect(serialized).not.toContain('B-412');
    expect(serialized).not.toContain('0247778899');
    expect(serialized).not.toContain('+233247778899');

    // Invalid or expired token rejected
    expect(() =>
      jobsService.getRecipientTrackingView(first.recipientLink.publicCode, 'bad-token'),
    ).toThrow(ForbiddenException);
    expect(() =>
      jobsService.getRecipientTrackingView(
        first.recipientLink.publicCode,
        first.recipientLink.token,
        Date.now() + 25 * 60 * 60 * 1000,
      ),
    ).toThrow(ForbiddenException);
  });

  it('enforces state machine transitions, pre-payment cancel, and admin timeline', () => {
    const { jobsService, owner } = createPhase2Context();

    // Invalid transition rejected (FR-05)
    expect(() => assertValidJobTransition('SEARCHING_STEPPER', 'DELIVERED')).toThrow(
      BadRequestException,
    );
    expect(() => assertValidJobTransition('AWAITING_RECIPIENT_PAYMENT', 'PICKED_UP')).toThrow(
      BadRequestException,
    );

    const created = jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: 'freshspoon-order-002',
      recipientFirstName: 'Kofi',
      recipientPhone: '0551112233',
      dropoffPlaceId: 'ug-bani',
      category: 'food',
      itemDescription: '1 jollof pack',
      sizeBand: 'small',
      valueBandGhs: '0_50',
      readyInMinutes: 10,
      recipientOrderedConfirmed: true,
      productPaidDirectConfirmed: true,
      packageSealedConfirmed: true,
      notProhibitedConfirmed: true,
    });

    // Extend once succeeds, second extend fails (FR-15)
    const extended = jobsService.extendPaymentWindow(owner.user.id, created.job.id);
    expect(extended.paymentExtendedOnce).toBe(true);
    expect(() => jobsService.extendPaymentWindow(owner.user.id, created.job.id)).toThrow(
      BadRequestException,
    );

    // Cancel before payment (FR-37)
    const cancelled = jobsService.cancelBeforePayment(
      owner.user.id,
      created.job.id,
      'Customer changed mind before paying',
    );
    expect(cancelled.status).toBe('CANCELLED');

    const timeline = jobsService.getAdminJobTimeline(created.job.id);
    expect(timeline.events.map((e) => e.toStatus)).toEqual([
      'DRAFT',
      'AWAITING_RECIPIENT_PAYMENT',
      'AWAITING_RECIPIENT_PAYMENT',
      'CANCELLED',
    ]);
  });
});
