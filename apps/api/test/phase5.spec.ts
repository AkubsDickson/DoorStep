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
import { PayoutsService } from '../src/payouts/payouts.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { DisputesTrustService } from '../src/trust/disputes-trust.service';
import { RatingsService } from '../src/trust/ratings.service';
import { VendorService } from '../src/vendors/vendor.service';
import { VerificationService } from '../src/verification/verification.service';

async function createPhase5Context() {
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
  const payoutsService = new PayoutsService(
    jobsService,
    verificationService,
    ledgerService,
    auditLogService,
  );
  const ratingsService = new RatingsService(
    jobsService,
    authService,
    verificationService,
    auditLogService,
  );
  const disputesTrustService = new DisputesTrustService(
    jobsService,
    payoutsService,
    paymentsService,
    verificationService,
    auditLogService,
  );

  // Approved vendor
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
  vendorService.decideVendor(vendor.id, 'rev-1', 'verification_reviewer', 'approved', 'Approved');

  // Approved Stepper
  const sOtp = authService.requestOtp('0245550001');
  const stepper = authService.verifyOtp('0245550001', sOtp.devPreviewOtp!, 'Kwame Mensah');
  const vCase = verificationService.submitStepperVerification(stepper.user.id, {
    legalName: 'Kwame Mensah',
    dateOfBirth: '2003-04-12',
    campusId: 'ug-legon',
    hallOrHostel: 'Pent',
    block: 'B',
    programme: 'BSc CS',
    level: '300',
    studentIdNumber: '10550001',
    transportMode: 'walking',
    payoutMomoPhone: '0245550001',
    payoutMomoName: 'Kwame Mensah',
    codeOfConductAccepted: true,
  });
  verificationService.decideCase(vCase.id, 'rev-1', 'verification_reviewer', 'approved', 'Verified');

  const daytime = new Date('2026-12-28T13:00:00Z');
  matchingService.goOnline(stepper.user.id, {
    currentZoneId: 'ug-north-pilot',
    transportMode: 'walking',
    nowDate: daytime,
  });

  // Helper to complete a GH₵6 delivery (Stepper earns GH₵5.70 = 570 pesewas)
  const completeDeliveryJob = async (key: string) => {
    const created = jobsService.createVendorJob(owner.user.id, {
      idempotencyKey: key,
      recipientFirstName: 'Ama',
      recipientPhone: '0247778899',
      dropoffPlaceId: 'ug-bani',
      category: 'food',
      itemDescription: '1 sealed jollof pack',
      sizeBand: 'small',
      valueBandGhs: '0_50',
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
        id: 2001,
        reference: init.payment.providerReference,
        amount: created.job.recipientTotalPesewas,
        currency: 'GHS',
        status: 'success',
      },
    });
    paymentsService.processPaystackWebhook(payload, paystackProvider.signTestWebhookPayload(payload));
    matchingService.dispatchOfferWave(created.job.id, 1, daytime);
    const acc = deliveryService.acceptJobAndIssueCodes(stepper.user.id, created.job.id);
    deliveryService.arriveAtPickup(stepper.user.id, created.job.id);
    deliveryService.confirmPickup(stepper.user.id, created.job.id, {
      pickupCode: acc.vendorPickupCode,
      photoBase64: Buffer.from('sealed-photo').toString('base64'),
    });
    deliveryService.arriveAtDropoff(stepper.user.id, created.job.id);
    deliveryService.confirmDeliveryWithOtp(stepper.user.id, created.job.id, acc.recipientDeliveryOtp);
    payoutsService.creditCompletedJobEarning(created.job.id);
    return created.job;
  };

  return {
    auditLogService,
    ledgerService,
    payoutsService,
    ratingsService,
    disputesTrustService,
    verificationService,
    stepper: stepper.user,
    completeDeliveryJob,
  };
}

describe('Phase 5 — Wallet, Aggregated Payouts, Ratings/Consent, Disputes & Trust', () => {
  it('credits earnings once, allocates GH₵0.10 guarantee pool, enforces payout threshold & idempotency', async () => {
    const { ledgerService, payoutsService, stepper, completeDeliveryJob } =
      await createPhase5Context();

    // Job 1: GH₵5.70 available (< GH₵10.00 manual minimum)
    const job1 = await completeDeliveryJob('p5-job-1');
    // Crediting twice does NOT double-credit
    payoutsService.creditCompletedJobEarning(job1.id);

    const wallet1 = payoutsService.getStepperWallet(stepper.id);
    expect(wallet1.availablePesewas).toBe(570);
    expect(wallet1.perJobBreakdown[0].breakdownLabel).toBe('Fee GH₵6.00 — you earned GH₵5.70');
    expect(() => payoutsService.requestManualPayout(stepper.id, 'payout-1')).toThrow(
      BadRequestException,
    );

    // Job 2: total GH₵11.40 available (>= GH₵10.00 manual minimum)
    await completeDeliveryJob('p5-job-2');
    expect(payoutsService.getGuaranteePoolSummary().availableReservePesewas).toBe(20); // 2 * GH₵0.10

    // Failed provider transfer returns balance to available (PAY-07)
    const failed = payoutsService.requestManualPayout(stepper.id, 'payout-fail', true);
    expect(failed.payout.status).toBe('FAILED');
    expect(payoutsService.getStepperWallet(stepper.id).availablePesewas).toBe(1140);

    // Successful manual payout + duplicate tap replay (AC-12)
    const ok1 = payoutsService.requestManualPayout(stepper.id, 'payout-ok');
    const ok2 = payoutsService.requestManualPayout(stepper.id, 'payout-ok');
    expect(ok1.idempotentReplay).toBe(false);
    expect(ok2.idempotentReplay).toBe(true);
    expect(ok2.payout.id).toBe(ok1.payout.id);
    expect(ok1.payout.amountPesewas).toBe(1140);
    expect(payoutsService.getStepperWallet(stepper.id).availablePesewas).toBe(0);
    expect(payoutsService.getStepperWallet(stepper.id).paidTotalPesewas).toBe(1140);

    // Ledger remains strictly balanced
    expect(ledgerService.getBalanceSummary().balanced).toBe(true);
  });

  it('freezes earnings on damaged-item dispute, resolves with refund, supports appeal, and enforces strikes', async () => {
    const {
      auditLogService,
      ledgerService,
      payoutsService,
      disputesTrustService,
      stepper,
      completeDeliveryJob,
    } = await createPhase5Context();

    const job = await completeDeliveryJob('p5-dispute-job');
    expect(payoutsService.getStepperWallet(stepper.id).availablePesewas).toBe(570);

    const dispute = disputesTrustService.openDispute(job.id, 'recipient-1', {
      category: 'damaged',
      description: 'Seal was broken and food spilled',
    });
    expect(dispute.slaTargetMinutes).toBe(30);
    expect(dispute.earningsHeldPesewas).toBe(570);
    expect(payoutsService.getStepperWallet(stepper.id).heldForDisputePesewas).toBe(570);
    expect(payoutsService.getStepperWallet(stepper.id).availablePesewas).toBe(0);

    // Resolve with recipient refund & no Stepper pay
    const resolved = await disputesTrustService.resolveDispute(
      dispute.id,
      'ops-1',
      'operations_manager',
      {
        outcome: 'refund_recipient_no_stepper_pay',
        reason: 'Pickup photo showed intact seal; arrived damaged under Stepper custody',
      },
    );
    expect(resolved.status).toBe('resolved');
    expect(payoutsService.getStepperWallet(stepper.id).availablePesewas).toBe(0);
    expect(ledgerService.getBalanceSummary().balanced).toBe(true);

    // Stepper appeals decision
    const appealed = disputesTrustService.appealDispute(
      dispute.id,
      stepper.id,
      'Packaging leaked from bottom; requesting independent review',
    );
    expect(appealed.status).toBe('appealed');

    // 3 minor strikes -> Restricted; 1 serious strike -> Suspended
    disputesTrustService.issueStrike(stepper.id, 'ops-1', 'operations_manager', 'minor', 'Late pickup 1');
    disputesTrustService.issueStrike(stepper.id, 'ops-1', 'operations_manager', 'minor', 'Late pickup 2');
    const third = disputesTrustService.issueStrike(
      stepper.id,
      'ops-1',
      'operations_manager',
      'minor',
      'Late pickup 3',
    );
    expect(third.resultingTier).toBe('Restricted');

    const serious = disputesTrustService.issueStrike(
      stepper.id,
      'ops-1',
      'operations_manager',
      'serious',
      'Cash demand allegation pending review',
    );
    expect(serious.resultingTier).toBe('Suspended');
    expect(auditLogService.list().some((e) => e.action === 'stepper.strike.serious')).toBe(true);
  });

  it('prevents duplicate ratings, enforces testimonial consent & withdrawal, and protects public profile PII', async () => {
    const { ratingsService, stepper, completeDeliveryJob } = await createPhase5Context();

    const job1 = await completeDeliveryJob('p5-rate-1');
    const job2 = await completeDeliveryJob('p5-rate-2');

    // Rating WITHOUT testimonial consent
    const r1 = ratingsService.submitRating(job1.id, 'recipient-1', {
      targetType: 'stepper',
      stars: 5,
      tags: ['fast', 'polite'],
      comment: 'Super fast delivery to Bani!',
      testimonialConsent: false,
    });

    // Duplicate rating rejected
    expect(() =>
      ratingsService.submitRating(job1.id, 'recipient-1', {
        targetType: 'stepper',
        stars: 4,
      }),
    ).toThrow(ConflictException);

    // Publishing unconsented testimonial is forbidden
    expect(() =>
      ratingsService.moderateTestimonial(r1.id, 'ops-1', 'operations_manager', 'approved', 'Looks good'),
    ).toThrow(ForbiddenException);

    // Rating WITH explicit consent -> approved -> visible -> withdrawn -> removed
    const r2 = ratingsService.submitRating(job2.id, 'recipient-2', {
      targetType: 'stepper',
      stars: 5,
      comment: 'Arrived right at the entrance with seal intact.',
      testimonialConsent: true,
    });
    ratingsService.moderateTestimonial(r2.id, 'ops-1', 'operations_manager', 'approved', 'Consented');

    const profileBefore = ratingsService.getPublicStepperProfile(stepper.id);
    expect(profileBefore.firstName).toBe('Kwame');
    expect(profileBefore.testimonials).toHaveLength(1);
    const profileJson = JSON.stringify(profileBefore);
    expect(profileJson).not.toContain('0245550001');
    expect(profileJson).not.toContain('10550001');

    ratingsService.withdrawTestimonialConsent(r2.id, 'recipient-2');
    const profileAfter = ratingsService.getPublicStepperProfile(stepper.id);
    expect(profileAfter.testimonials).toHaveLength(0);
  });
});
