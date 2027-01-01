import { BadRequestException, Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { AuditLogService } from '../audit/audit-log.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { DisputesTrustService } from '../trust/disputes-trust.service';

export interface OpsFeatureFlags {
  paymentsEnabled: boolean;
  rainModeActive: boolean;
  rainModeExpiresAtUtc: string | null;
  pharmacyCategoryEnabled: boolean;
  sameDirectionBatchingEnabled: boolean;
  zoneNorthPilotEnabled: boolean;
  zoneMarketPilotEnabled: boolean;
  serviceNoticeBanner: string | null;
}

export interface OpsAlert {
  code: 'PAYMENT_OUTAGE' | 'PAYMENT_EXCEPTIONS_OPEN' | 'MATCHING_STARVATION' | 'OPEN_DISPUTES';
  severity: 'critical' | 'warning';
  message: string;
  runbookRef: string;
  detectedAtUtc: string;
}

@Injectable()
export class OpsService implements OnModuleInit {
  private flags: OpsFeatureFlags = {
    paymentsEnabled: true,
    rainModeActive: false,
    rainModeExpiresAtUtc: null,
    pharmacyCategoryEnabled: true,
    sameDirectionBatchingEnabled: false,
    zoneNorthPilotEnabled: true,
    zoneMarketPilotEnabled: true,
    serviceNoticeBanner: null,
  };

  private simulatedMatchingStarvation = false;
  private readonly deletionRequests: Array<{
    userId: string;
    reason: string;
    requestedAtUtc: string;
    status: 'received_pending_retention_check';
  }> = [];

  constructor(
    private readonly jobsService: JobsService,
    private readonly paymentsService: PaymentsService,
    private readonly payoutsService: PayoutsService,
    private readonly disputesTrustService: DisputesTrustService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    try {
      const res = await this.databaseService.query<{
        payments_enabled: boolean;
        rain_mode_active: boolean;
        rain_mode_expires_at: Date | null;
        pharmacy_category_enabled: boolean;
        same_direction_batching_enabled: boolean;
        zone_north_pilot_enabled: boolean;
        zone_market_pilot_enabled: boolean;
        service_notice_banner: string | null;
      }>('SELECT * FROM ops_flags WHERE campus_code = $1', ['UG_LEGON']);
      if (res.rows[0]) {
        const r = res.rows[0];
        this.flags = {
          paymentsEnabled: r.payments_enabled,
          rainModeActive: r.rain_mode_active,
          rainModeExpiresAtUtc: r.rain_mode_expires_at
            ? new Date(r.rain_mode_expires_at).toISOString()
            : null,
          pharmacyCategoryEnabled: r.pharmacy_category_enabled,
          sameDirectionBatchingEnabled: r.same_direction_batching_enabled,
          zoneNorthPilotEnabled: r.zone_north_pilot_enabled,
          zoneMarketPilotEnabled: r.zone_market_pilot_enabled,
          serviceNoticeBanner: r.service_notice_banner,
        };
      }
    } catch {
      // Table may not exist before migration
    }
  }

  getFlags(nowMs = Date.now()): OpsFeatureFlags {
    // PR-07: Rain mode auto-expires after 60 minutes unless renewed
    if (
      this.flags.rainModeActive &&
      this.flags.rainModeExpiresAtUtc &&
      nowMs > new Date(this.flags.rainModeExpiresAtUtc).getTime()
    ) {
      this.flags.rainModeActive = false;
      this.flags.rainModeExpiresAtUtc = null;
    }
    return { ...this.flags };
  }

  updateFlags(
    actorId: string,
    actorRole: string,
    patch: Partial<Omit<OpsFeatureFlags, 'rainModeExpiresAtUtc'>>,
    reason: string,
    nowMs = Date.now(),
  ): OpsFeatureFlags {
    if (!reason || reason.trim().length < 3) {
      throw new BadRequestException('A reason is required to change operational flags.');
    }
    const before = { ...this.flags };

    if (patch.paymentsEnabled !== undefined) {
      this.flags.paymentsEnabled = patch.paymentsEnabled;
      if (!patch.paymentsEnabled && !patch.serviceNoticeBanner) {
        this.flags.serviceNoticeBanner =
          'Mobile Money payments are temporarily paused. Paid deliveries continue normally.';
      }
    }
    if (patch.rainModeActive !== undefined) {
      this.flags.rainModeActive = patch.rainModeActive;
      this.flags.rainModeExpiresAtUtc = patch.rainModeActive
        ? new Date(nowMs + 60 * 60 * 1000).toISOString()
        : null;
    }
    if (patch.pharmacyCategoryEnabled !== undefined) {
      this.flags.pharmacyCategoryEnabled = patch.pharmacyCategoryEnabled;
    }
    if (patch.sameDirectionBatchingEnabled !== undefined) {
      this.flags.sameDirectionBatchingEnabled = patch.sameDirectionBatchingEnabled;
    }
    if (patch.zoneNorthPilotEnabled !== undefined) {
      this.flags.zoneNorthPilotEnabled = patch.zoneNorthPilotEnabled;
    }
    if (patch.zoneMarketPilotEnabled !== undefined) {
      this.flags.zoneMarketPilotEnabled = patch.zoneMarketPilotEnabled;
    }
    if (patch.serviceNoticeBanner !== undefined) {
      this.flags.serviceNoticeBanner = patch.serviceNoticeBanner;
    }

    this.auditLogService.record({
      actorId,
      actorRole,
      action: 'ops.flags_updated',
      targetType: 'ops_config',
      targetId: 'ug-legon',
      reason: reason.trim(),
      beforeJson: before as unknown as Record<string, unknown>,
      afterJson: { ...this.flags } as unknown as Record<string, unknown>,
    });

    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO ops_flags (
             campus_code, payments_enabled, rain_mode_active, rain_mode_expires_at,
             pharmacy_category_enabled, same_direction_batching_enabled,
             zone_north_pilot_enabled, zone_market_pilot_enabled, service_notice_banner, updated_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
           ON CONFLICT (campus_code) DO UPDATE SET
             payments_enabled = EXCLUDED.payments_enabled,
             rain_mode_active = EXCLUDED.rain_mode_active,
             rain_mode_expires_at = EXCLUDED.rain_mode_expires_at,
             pharmacy_category_enabled = EXCLUDED.pharmacy_category_enabled,
             same_direction_batching_enabled = EXCLUDED.same_direction_batching_enabled,
             zone_north_pilot_enabled = EXCLUDED.zone_north_pilot_enabled,
             zone_market_pilot_enabled = EXCLUDED.zone_market_pilot_enabled,
             service_notice_banner = EXCLUDED.service_notice_banner,
             updated_at = NOW()`,
          [
            'UG_LEGON',
            this.flags.paymentsEnabled,
            this.flags.rainModeActive,
            this.flags.rainModeExpiresAtUtc,
            this.flags.pharmacyCategoryEnabled,
            this.flags.sameDirectionBatchingEnabled,
            this.flags.zoneNorthPilotEnabled,
            this.flags.zoneMarketPilotEnabled,
            this.flags.serviceNoticeBanner,
          ],
        )
        .catch(() => {});
    }

    return this.getFlags(nowMs);
  }

  triggerDrill(
    actorId: string,
    actorRole: string,
    drill: 'payment_outage' | 'matching_starvation' | 'clear_all',
  ) {
    if (drill === 'payment_outage') {
      this.updateFlags(
        actorId,
        actorRole,
        {
          paymentsEnabled: false,
          serviceNoticeBanner:
            '[DRILL] Payment provider outage simulated — new payment links paused.',
        },
        'Simulated payment outage drill (Phase 6)',
      );
    } else if (drill === 'matching_starvation') {
      this.simulatedMatchingStarvation = true;
      this.auditLogService.record({
        actorId,
        actorRole,
        action: 'ops.drill.matching_starvation',
        targetType: 'ops_config',
        targetId: 'ug-legon',
        reason: 'Simulated matching starvation drill (Phase 6)',
        beforeJson: null,
        afterJson: { simulatedMatchingStarvation: true },
      });
    } else {
      this.simulatedMatchingStarvation = false;
      this.updateFlags(
        actorId,
        actorRole,
        { paymentsEnabled: true, serviceNoticeBanner: null },
        'Cleared simulated Phase 6 drills',
      );
    }
    return { drill, activeAlerts: this.getActiveAlerts() };
  }

  getActiveAlerts(nowMs = Date.now()): OpsAlert[] {
    const alerts: OpsAlert[] = [];
    const flags = this.getFlags(nowMs);
    const nowUtc = new Date(nowMs).toISOString();

    if (!flags.paymentsEnabled) {
      alerts.push({
        code: 'PAYMENT_OUTAGE',
        severity: 'critical',
        message: 'Payments are paused (payment outage kill-switch active). Do not ask recipients to pay personal numbers.',
        runbookRef: 'docs/runbooks/PILOT_RUNBOOKS.md#1-payment-provider-outage',
        detectedAtUtc: nowUtc,
      });
    }

    const recon = this.paymentsService.getReconciliation();
    if (recon.totals.openExceptionsCount > 0) {
      alerts.push({
        code: 'PAYMENT_EXCEPTIONS_OPEN',
        severity: 'warning',
        message: `${recon.totals.openExceptionsCount} open payment exception(s) require finance review.`,
        runbookRef: 'docs/runbooks/PILOT_RUNBOOKS.md#1-payment-provider-outage',
        detectedAtUtc: nowUtc,
      });
    }

    const allJobs = this.jobsService.listAllJobsForAdmin();
    const stuckSearching = allJobs.filter(
      (j) =>
        j.status === 'SEARCHING_STEPPER' &&
        nowMs - new Date(j.createdAtUtc).getTime() > 5 * 60 * 1000,
    );
    if (stuckSearching.length > 0 || this.simulatedMatchingStarvation) {
      alerts.push({
        code: 'MATCHING_STARVATION',
        severity: 'critical',
        message: this.simulatedMatchingStarvation
          ? 'Simulated matching starvation alert: paid job waiting >5 minutes with no Stepper.'
          : `${stuckSearching.length} paid job(s) unassigned for >5 minutes.`,
        runbookRef: 'docs/runbooks/PILOT_RUNBOOKS.md#2-no-steppers-online--matching-starvation',
        detectedAtUtc: nowUtc,
      });
    }

    const openDisputes = this.disputesTrustService.listDisputes().filter((d) => d.status === 'open');
    if (openDisputes.length > 0) {
      alerts.push({
        code: 'OPEN_DISPUTES',
        severity: 'warning',
        message: `${openDisputes.length} open dispute(s) awaiting support resolution within SLA.`,
        runbookRef: 'docs/runbooks/PILOT_RUNBOOKS.md#5-suspected-theft-or-fraud',
        detectedAtUtc: nowUtc,
      });
    }

    return alerts;
  }

  /**
   * Aggregate Pilot KPIs & unit economics (ANA-01/ANA-02).
   * Strictly aggregate — zero PII, room numbers, or medicine names.
   */
  getPilotMetrics() {
    const jobs = this.jobsService.listAllJobsForAdmin();
    const totalJobs = jobs.length;
    const completedJobs = jobs.filter((j) => j.status === 'DELIVERED' || j.status === 'COMPLETED');
    const cancelledJobs = jobs.filter((j) => j.status === 'CANCELLED');
    const disputedJobs = jobs.filter((j) => j.status === 'DISPUTED');
    const recon = this.paymentsService.getReconciliation();
    const guaranteePool = this.payoutsService.getGuaranteePoolSummary();

    const completedDeliveryFeeGmvPesewas = completedJobs.reduce(
      (s, j) => s + j.deliveryFeePesewas,
      0,
    );
    const completedDoorstepGrossPesewas = completedJobs.reduce(
      (s, j) => s + j.doorstepGrossPesewas,
      0,
    );
    const completedStepperEarningsPesewas = completedJobs.reduce(
      (s, j) => s + j.stepperEarningPesewas,
      0,
    );

    const completionRatePercent =
      totalJobs > 0 ? Number(((completedJobs.length / totalJobs) * 100).toFixed(1)) : 0;
    const disputeRatePercent =
      totalJobs > 0 ? Number(((disputedJobs.length / totalJobs) * 100).toFixed(1)) : 0;

    return {
      totalJobsCreated: totalJobs,
      completedJobsCount: completedJobs.length,
      cancelledJobsCount: cancelledJobs.length,
      disputedJobsCount: disputedJobs.length,
      completionRatePercent,
      disputeRatePercent,
      completedDeliveryFeeGmvPesewas,
      completedStepperEarningsPesewas,
      completedDoorstepGrossPesewas,
      totalCollectedPesewas: recon.totals.totalCollectedPesewas,
      totalRefundedPesewas: recon.totals.totalRefundedPesewas,
      ledgerBalanced: recon.ledger.balanced,
      guaranteePoolReservePesewas: guaranteePool.availableReservePesewas,
      activeAlertsCount: this.getActiveAlerts().length,
    };
  }

  requestAccountDeletion(userId: string, reason: string) {
    const record = {
      userId,
      reason: reason.trim(),
      requestedAtUtc: new Date().toISOString(),
      status: 'received_pending_retention_check' as const,
    };
    this.deletionRequests.push(record);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          'INSERT INTO account_deletion_requests (user_id, reason, status, requested_at) VALUES ($1, $2, $3, $4)',
          [record.userId, record.reason, record.status, record.requestedAtUtc],
        )
        .catch(() => {});
    }
    this.auditLogService.record({
      actorId: userId,
      actorRole: 'user',
      action: 'privacy.account_deletion_requested',
      targetType: 'user',
      targetId: userId,
      reason: record.reason,
      beforeJson: null,
      afterJson: { status: record.status },
    });
    return {
      ...record,
      note: 'Your deletion request is logged under Ghana Data Protection Act (Act 843), subject to active dispute, payment, and tax retention requirements.',
    };
  }
}
