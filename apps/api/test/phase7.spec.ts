import { describe, expect, it } from 'vitest';
import { AuditLogService } from '../src/audit/audit-log.service';
import { AuthService } from '../src/auth/auth.service';
import { CampusService } from '../src/campus/campus.service';
import { JobsService } from '../src/jobs/jobs.service';
import { OpsService } from '../src/ops/ops.service';
import { LedgerService } from '../src/payments/ledger.service';
import { PaystackPaymentProvider } from '../src/payments/payment-provider';
import { PaymentsService } from '../src/payments/payments.service';
import { PayoutsService } from '../src/payouts/payouts.service';
import { PilotService } from '../src/pilot/pilot.service';
import { PricingService } from '../src/pricing/pricing.service';
import { StorageService } from '../src/storage/storage.service';
import { DisputesTrustService } from '../src/trust/disputes-trust.service';
import { VendorService } from '../src/vendors/vendor.service';
import { VerificationService } from '../src/verification/verification.service';

function createPhase7Context() {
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
  const pilotService = new PilotService(opsService, paymentsService, auditLogService);

  return { auditLogService, pilotService };
}

describe('Phase 7 — Closed Pilot Config, Checklists, Incidents, Feedback & Empty-Safe Reports', () => {
  it('enforces closed-pilot limits and reports strictly zero/empty metrics before real jobs exist', () => {
    const { pilotService } = createPhase7Context();

    const config = pilotService.getClosedPilotConfig();
    expect(config.campus).toBe('University of Ghana, Legon');
    expect(config.publicSignupSurgeEnabled).toBe(false);
    expect(config.operatingHours).toBe('07:00–23:00 Africa/Accra');
    expect(config.valueCapsGhs).toEqual({ Probationary: 100, Verified: 200, Trusted: 300 });

    // Empty metrics must show as empty/zero (never invented!)
    const daily = pilotService.getDailyReport();
    expect(daily.hasRealData).toBe(false);
    expect(daily.metrics.totalJobsCreated).toBe(0);
    expect(daily.metrics.completedJobsCount).toBe(0);
    expect(daily.reconciliation.ledgerBalanced).toBe(true);

    const csv = pilotService.getDailyReportCsv();
    expect(csv).toContain('report_date_utc,total_jobs,completed_jobs');
    expect(csv).toContain(',0,0,0,0,0,0,0,0,0,0,0,0,true,0');

    const weekly = pilotService.getWeeklyExpansionReview();
    expect(weekly.hasEnoughDataForExpansion).toBe(false);
    expect(weekly.recommendation).toContain('HOLD');
  });

  it('tracks vendor/Stepper onboarding checklists, incidents, and feedback with audit logs', () => {
    const { auditLogService, pilotService } = createPhase7Context();

    const vCheck = pilotService.upsertVendorChecklist('vendor-freshspoon', 'ops-1', 'operations_manager', {
      agreementSigned: true,
      trainingCompleted: true,
      qrAndSealsIssued: true,
      testJobCompleted: true,
    });
    expect(vCheck.qrAndSealsIssued).toBe(true);

    const sCheck = pilotService.upsertStepperChecklist('stepper-1', 'ops-1', 'operations_manager', {
      codeOfConductAccepted: true,
      trainingQuizPassed: true,
      momoVerified: true,
      testJobCompleted: true,
    });
    expect(sCheck.trainingQuizPassed).toBe(true);

    const inc = pilotService.createIncident('ops-1', 'operations_manager', {
      severity: 'sev2_high',
      category: 'vendor_delay',
      summary: 'Night Market stall ran out of packaging seals at lunch peak',
      owner: 'Dickson',
    });
    expect(inc.status).toBe('open');

    const closed = pilotService.updateIncidentStatus(
      inc.id,
      'ops-1',
      'operations_manager',
      'closed',
      'Delivered 200 replacement tamper-evident seals to stall',
    );
    expect(closed.status).toBe('closed');

    const fb = pilotService.submitFeedback({
      role: 'recipient',
      rating: 5,
      comment: 'Fast handover right at Evandy entrance.',
      testimonialConsent: false,
    });
    expect(fb.testimonialConsent).toBe(false);

    const actions = auditLogService.list().map((e) => e.action);
    expect(actions).toContain('pilot.vendor_checklist_updated');
    expect(actions).toContain('pilot.stepper_checklist_updated');
    expect(actions).toContain('pilot.incident_opened.sev2_high');
    expect(actions).toContain('pilot.incident_closed');
  });
});
