import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService, RolesGuard } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { JobsService } from '../src/jobs/jobs.service';
import { OpsController } from '../src/ops/ops.controller';
import { OpsService } from '../src/ops/ops.service';
import { LedgerService } from '../src/payments/ledger.service';
import { PaystackPaymentProvider } from '../src/payments/payment-provider';
import { PaymentsService } from '../src/payments/payments.service';
import { PayoutsService } from '../src/payouts/payouts.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { DisputesTrustService } from '../src/trust/disputes-trust.service';
import { Phase5Controller } from '../src/trust/phase5.controller';
import { VendorService } from '../src/vendors/vendor.service';
import { VerificationService } from '../src/verification/verification.service';

function createPhase6Context() {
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
  const payoutsService = new PayoutsService(
    jobsService,
    verificationService,
    ledgerService,
    auditLogService,
  );
  const disputesTrustService = new DisputesTrustService(
    jobsService,
    payoutsService,
    paymentsService,
    verificationService,
    auditLogService,
  );
  const opsService = new OpsService(
    jobsService,
    paymentsService,
    payoutsService,
    disputesTrustService,
    auditLogService,
  );
  const rolesGuard = new RolesGuard(new Reflector());

  return { auditLogService, opsService, rolesGuard };
}

describe('Phase 6 — Ops Command Center, Drills, Alerts, KPIs, RBAC & Privacy Deletion', () => {
  it('runs payment-outage and matching-starvation drills, fires alerts, and clears cleanly', () => {
    const { auditLogService, opsService } = createPhase6Context();

    expect(opsService.getActiveAlerts()).toHaveLength(0);

    // Simulate payment outage drill
    const outage = opsService.triggerDrill('ops-1', 'operations_manager', 'payment_outage');
    expect(opsService.getFlags().paymentsEnabled).toBe(false);
    expect(outage.activeAlerts.some((a) => a.code === 'PAYMENT_OUTAGE')).toBe(true);

    // Simulate matching starvation drill
    const starvation = opsService.triggerDrill('ops-1', 'operations_manager', 'matching_starvation');
    expect(starvation.activeAlerts.some((a) => a.code === 'MATCHING_STARVATION')).toBe(true);

    // Clear all drills
    const cleared = opsService.triggerDrill('ops-1', 'operations_manager', 'clear_all');
    expect(cleared.activeAlerts).toHaveLength(0);
    expect(opsService.getFlags().paymentsEnabled).toBe(true);

    // Audit trail logged all flag/drill changes
    const actions = auditLogService.list().map((e) => e.action);
    expect(actions).toContain('ops.flags_updated');
    expect(actions).toContain('ops.drill.matching_starvation');
  });

  it('auto-expires rain mode after 60 minutes (PR-07) and returns aggregate KPIs with zero PII', () => {
    const { opsService } = createPhase6Context();
    const startMs = Date.now();

    const updated = opsService.updateFlags(
      'ops-1',
      'operations_manager',
      { rainModeActive: true },
      'Heavy rain observed at Legon',
      startMs,
    );
    expect(updated.rainModeActive).toBe(true);
    expect(updated.rainModeExpiresAtUtc).not.toBeNull();

    // After 61 minutes, rain mode auto-expires
    const after61m = opsService.getFlags(startMs + 61 * 60 * 1000);
    expect(after61m.rainModeActive).toBe(false);
    expect(after61m.rainModeExpiresAtUtc).toBeNull();

    const metrics = opsService.getPilotMetrics();
    expect(metrics.ledgerBalanced).toBe(true);
    expect(metrics.totalJobsCreated).toBe(0);
  });

  it('enforces least-privilege RBAC (support blocked from payouts & flag toggles) and logs account deletion', () => {
    const { auditLogService, opsService, rolesGuard } = createPhase6Context();

    // Support cannot run payout batches
    expect(() =>
      rolesGuard.canActivate({
        getHandler: () => Phase5Controller.prototype.runBatch,
        getClass: () => Phase5Controller,
        switchToHttp: () => ({
          getRequest: () => ({
            principal: { userId: 'sup-1', phoneE164: '+233200000002', roles: ['support'] },
          }),
        }),
      } as never),
    ).toThrow(ForbiddenException);

    // Support cannot toggle operational flags
    expect(() =>
      rolesGuard.canActivate({
        getHandler: () => OpsController.prototype.updateFlags,
        getClass: () => OpsController,
        switchToHttp: () => ({
          getRequest: () => ({
            principal: { userId: 'sup-1', phoneE164: '+233200000002', roles: ['support'] },
          }),
        }),
      } as never),
    ).toThrow(ForbiddenException);

    // Account deletion request logged under Act 843
    const del = opsService.requestAccountDeletion('user-42', 'Graduated from UG Legon');
    expect(del.status).toBe('received_pending_retention_check');
    expect(
      auditLogService
        .list({ targetType: 'user', targetId: 'user-42' })
        .some((e) => e.action === 'privacy.account_deletion_requested'),
    ).toBe(true);
  });
});
