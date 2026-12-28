import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { JobsService } from '../src/jobs/jobs.service';
import { LedgerService } from '../src/payments/ledger.service';
import { PaystackPaymentProvider } from '../src/payments/payment-provider';
import { PaymentsService } from '../src/payments/payments.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { VendorService } from '../src/vendors/vendor.service';

function createPhase3Context() {
  const auditLogService = new AuditLogService();
  const authService = new AuthService();
  const campusService = new CampusService();
  campusService.seedUgLegonPilot();
  const storageService = new StorageService();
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

  // Approved Freshspoon vendor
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
  vendorService.decideVendor(vendor.id, 'rev-1', 'verification_reviewer', 'approved', 'Anchor vendor');

  // Create a standard GH₵6 + GH₵1 = GH₵7.00 job (Pent B -> Bani)
  const created = jobsService.createVendorJob(owner.user.id, {
    idempotencyKey: 'job-pay-001',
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

  return {
    auditLogService,
    jobsService,
    ledgerService,
    paystackProvider,
    paymentsService,
    owner,
    job: created.job,
  };
}

describe('Phase 3 — Paystack MoMo, Verified Webhooks, Immutable Ledger & Refunds', () => {
  it('moves job to SEARCHING_STEPPER only on verified webhook, ignores duplicates, and balances ledger', async () => {
    const { jobsService, ledgerService, paystackProvider, paymentsService, job } =
      createPhase3Context();

    // Initialise payment idempotently
    const init1 = await paymentsService.initialisePayment({
      jobId: job.id,
      idempotencyKey: 'pay-init-001',
    });
    const init2 = await paymentsService.initialisePayment({
      jobId: job.id,
      idempotencyKey: 'pay-init-001',
    });
    expect(init1.idempotentReplay).toBe(false);
    expect(init2.idempotentReplay).toBe(true);
    expect(init2.payment.providerReference).toBe(init1.payment.providerReference);
    expect(init1.disclaimer).toContain('Delivery only');

    // Status polling NEVER marks a job paid
    const polled = paymentsService.getPaymentStatus(job.id);
    expect(polled.jobStatus).toBe('AWAITING_RECIPIENT_PAYMENT');
    expect(polled.paymentStatus).toBe('initialized');

    // Invalid webhook signature is rejected
    const payload = JSON.stringify({
      id: 'evt_paystack_001',
      event: 'charge.success',
      data: {
        id: 9001,
        reference: init1.payment.providerReference,
        amount: 700, // GH₵7.00
        currency: 'GHS',
        status: 'success',
        channel: 'mobile_money',
      },
    });
    expect(() => paymentsService.processPaystackWebhook(payload, 'bad_signature')).toThrow(
      ForbiddenException,
    );
    expect(jobsService.getJobEntityById(job.id)!.status).toBe('AWAITING_RECIPIENT_PAYMENT');

    // Valid signed webhook confirms payment and dispatches job to SEARCHING_STEPPER
    const validSig = paystackProvider.signTestWebhookPayload(payload);
    const res1 = paymentsService.processPaystackWebhook(payload, validSig);
    expect(res1.processingStatus).toBe('processed');
    expect(jobsService.getJobEntityById(job.id)!.status).toBe('SEARCHING_STEPPER');

    const entryCountAfterFirst = ledgerService.listEntries(job.id).length;
    expect(entryCountAfterFirst).toBeGreaterThan(0);

    // Duplicate webhook changes nothing
    const resDup = paymentsService.processPaystackWebhook(payload, validSig);
    expect(resDup.processingStatus).toBe('duplicate_ignored');
    expect(ledgerService.listEntries(job.id).length).toBe(entryCountAfterFirst);

    // Ledger balances strictly (debits === credits)
    const balance = ledgerService.getBalanceSummary();
    expect(balance.balanced).toBe(true);
    expect(balance.totalDebitsPesewas).toBe(balance.totalCreditsPesewas);
    // Paystack 1.95% of 700 pesewas = 14 pesewas
    expect(paystackProvider.estimateCollectionFeePesewas(700)).toBe(14);
  });

  it('flags wrong-amount webhook as finance exception and does NOT dispatch job', async () => {
    const { jobsService, paystackProvider, paymentsService, job } = createPhase3Context();

    const init = await paymentsService.initialisePayment({
      jobId: job.id,
      idempotencyKey: 'pay-wrong-amt',
    });

    const wrongAmountPayload = JSON.stringify({
      id: 'evt_wrong_001',
      event: 'charge.success',
      data: {
        id: 9002,
        reference: init.payment.providerReference,
        amount: 400, // Expected 700, received 400
        currency: 'GHS',
        status: 'success',
      },
    });
    const sig = paystackProvider.signTestWebhookPayload(wrongAmountPayload);
    const res = paymentsService.processPaystackWebhook(wrongAmountPayload, sig);

    expect(res.processingStatus).toBe('exception_flagged');
    expect(jobsService.getJobEntityById(job.id)!.status).toBe('AWAITING_RECIPIENT_PAYMENT');

    const recon = paymentsService.getReconciliation();
    expect(recon.totals.openExceptionsCount).toBe(1);
    expect(recon.exceptions[0].exceptionType).toBe('WRONG_AMOUNT');
  });

  it('processes full refund with reversing ledger entries, audit trail, and double-refund protection', async () => {
    const { auditLogService, jobsService, ledgerService, paystackProvider, paymentsService, job } =
      createPhase3Context();

    const init = await paymentsService.initialisePayment({
      jobId: job.id,
      idempotencyKey: 'pay-refund-001',
    });

    const payload = JSON.stringify({
      id: 'evt_refund_001',
      event: 'charge.success',
      data: {
        id: 9003,
        reference: init.payment.providerReference,
        amount: 700,
        currency: 'GHS',
        status: 'success',
      },
    });
    const sig = paystackProvider.signTestWebhookPayload(payload);
    paymentsService.processPaystackWebhook(payload, sig);

    // Issue refund
    const refund = await paymentsService.refundPaidJob({
      jobId: job.id,
      actorId: 'fin-1',
      actorRole: 'finance',
      reasonCode: 'NO_STEPPER_AVAILABLE',
      reasonDetail: 'No Stepper accepted within 16 minutes',
    });

    expect(refund.amountPesewas).toBe(700);
    expect(refund.status).toBe('confirmed');
    expect(jobsService.getJobEntityById(job.id)!.status).toBe('CANCELLED');

    // Double-refund blocked
    await expect(
      paymentsService.refundPaidJob({
        jobId: job.id,
        actorId: 'fin-1',
        actorRole: 'finance',
        reasonCode: 'NO_STEPPER_AVAILABLE',
        reasonDetail: 'Duplicate refund attempt',
      }),
    ).rejects.toThrow(ConflictException);

    // Ledger balances after collection + reversal
    const balance = ledgerService.getBalanceSummary();
    expect(balance.balanced).toBe(true);
    expect(balance.netByAccountPesewas.stepper_payable).toBe(0);
    expect(balance.netByAccountPesewas.doorstep_revenue).toBe(0);
    expect(balance.netByAccountPesewas.service_fee_revenue).toBe(0);

    // Audit log recorded refund
    const logs = auditLogService.list({ targetType: 'job', targetId: job.id });
    expect(logs.some((l) => l.action === 'payment.refunded')).toBe(true);
  });
});
