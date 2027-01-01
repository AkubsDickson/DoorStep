import { BadRequestException, Injectable, NotFoundException, OnModuleInit, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { DatabaseService } from '../database/database.service';
import { OpsService } from '../ops/ops.service';
import { PaymentsService } from '../payments/payments.service';

export interface VendorOnboardingChecklist {
  vendorId: string;
  agreementSigned: boolean;
  trainingCompleted: boolean;
  qrAndSealsIssued: boolean;
  testJobCompleted: boolean;
  licenceChecked: boolean;
  updatedAtUtc: string;
}

export interface StepperOnboardingChecklist {
  stepperUserId: string;
  codeOfConductAccepted: boolean;
  trainingQuizPassed: boolean;
  momoVerified: boolean;
  testJobCompleted: boolean;
  updatedAtUtc: string;
}

export interface PilotIncident {
  id: string;
  severity: 'sev1_critical' | 'sev2_high' | 'sev3_medium' | 'sev4_low';
  category: string;
  summary: string;
  owner: string;
  status: 'open' | 'mitigated' | 'closed';
  resolutionNotes: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface PilotFeedbackEntry {
  id: string;
  role: 'recipient' | 'vendor' | 'stepper';
  rating: number;
  comment: string;
  testimonialConsent: boolean;
  createdAtUtc: string;
}

@Injectable()
export class PilotService implements OnModuleInit {
  private readonly vendorChecklists = new Map<string, VendorOnboardingChecklist>();
  private readonly stepperChecklists = new Map<string, StepperOnboardingChecklist>();
  private readonly incidents = new Map<string, PilotIncident>();
  private readonly feedback: PilotFeedbackEntry[] = [];

  constructor(
    private readonly opsService: OpsService,
    private readonly paymentsService: PaymentsService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    try {
      const checks = await this.databaseService.query<{
        entity_type: 'vendor' | 'stepper';
        entity_id: string;
        checklist_json: VendorOnboardingChecklist | StepperOnboardingChecklist;
      }>('SELECT entity_type, entity_id, checklist_json FROM pilot_checklists');
      for (const r of checks.rows) {
        if (r.entity_type === 'vendor') {
          this.vendorChecklists.set(r.entity_id, r.checklist_json as VendorOnboardingChecklist);
        } else {
          this.stepperChecklists.set(r.entity_id, r.checklist_json as StepperOnboardingChecklist);
        }
      }
      const incs = await this.databaseService.query<{
        id: string;
        severity: PilotIncident['severity'];
        category: string;
        summary: string;
        owner: string;
        status: PilotIncident['status'];
        resolution_notes: string | null;
        created_at: Date;
        updated_at: Date;
      }>('SELECT * FROM pilot_incidents ORDER BY created_at ASC');
      for (const r of incs.rows) {
        this.incidents.set(r.id, {
          id: r.id,
          severity: r.severity,
          category: r.category,
          summary: r.summary,
          owner: r.owner,
          status: r.status,
          resolutionNotes: r.resolution_notes,
          createdAtUtc: new Date(r.created_at).toISOString(),
          updatedAtUtc: new Date(r.updated_at).toISOString(),
        });
      }
      const fbs = await this.databaseService.query<{
        id: string;
        role: PilotFeedbackEntry['role'];
        rating: number;
        comment: string;
        testimonial_consent: boolean;
        created_at: Date;
      }>('SELECT * FROM pilot_feedback ORDER BY created_at ASC');
      for (const r of fbs.rows) {
        this.feedback.push({
          id: r.id,
          role: r.role,
          rating: r.rating,
          comment: r.comment,
          testimonialConsent: r.testimonial_consent,
          createdAtUtc: new Date(r.created_at).toISOString(),
        });
      }
    } catch {
      // Tables may not exist yet
    }
  }

  getClosedPilotConfig() {
    return {
      campus: 'University of Ghana, Legon',
      activeZones: ['north_pilot (Pent, Evandy, Bani, TF)', 'market_pilot (Night Market, Bush Canteen)'],
      anchorVendor: 'Freshspoon Ghana, Pent Block B',
      operatingHours: '07:00–23:00 Africa/Accra',
      transportModes: ['walking', 'bicycle'],
      valueCapsGhs: { Probationary: 100, Verified: 200, Trusted: 300 },
      allowedCategories: [
        'food',
        'provisions',
        'toiletries',
        'stationery',
        'laundry',
        'sealed_otc_pharmacy_only',
      ],
      prohibitedItems: [
        'prescription_only_medicine',
        'unsealed_medicine',
        'alcohol',
        'cash_or_cod',
        'high_value_electronics_or_valuables',
        'illegal_items',
      ],
      publicSignupSurgeEnabled: false,
      flags: this.opsService.getFlags(),
    };
  }

  upsertVendorChecklist(
    vendorId: string,
    actorId: string,
    actorRole: string,
    patch: Partial<Omit<VendorOnboardingChecklist, 'vendorId' | 'updatedAtUtc'>>,
  ): VendorOnboardingChecklist {
    const existing = this.vendorChecklists.get(vendorId) ?? {
      vendorId,
      agreementSigned: false,
      trainingCompleted: false,
      qrAndSealsIssued: false,
      testJobCompleted: false,
      licenceChecked: false,
      updatedAtUtc: new Date().toISOString(),
    };
    const updated: VendorOnboardingChecklist = {
      ...existing,
      ...patch,
      updatedAtUtc: new Date().toISOString(),
    };
    this.vendorChecklists.set(vendorId, updated);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO pilot_checklists (entity_type, entity_id, checklist_json, updated_at)
           VALUES ('vendor', $1, $2::jsonb, NOW())
           ON CONFLICT (entity_type, entity_id) DO UPDATE SET checklist_json = EXCLUDED.checklist_json, updated_at = NOW()`,
          [vendorId, JSON.stringify(updated)],
        )
        .catch(() => {});
    }
    this.auditLogService.record({
      actorId,
      actorRole,
      action: 'pilot.vendor_checklist_updated',
      targetType: 'vendor',
      targetId: vendorId,
      reason: 'Updated closed-pilot vendor onboarding checklist',
      beforeJson: existing as unknown as Record<string, unknown>,
      afterJson: updated as unknown as Record<string, unknown>,
    });
    return updated;
  }

  getVendorChecklist(vendorId: string): VendorOnboardingChecklist {
    return (
      this.vendorChecklists.get(vendorId) ?? {
        vendorId,
        agreementSigned: false,
        trainingCompleted: false,
        qrAndSealsIssued: false,
        testJobCompleted: false,
        licenceChecked: false,
        updatedAtUtc: new Date().toISOString(),
      }
    );
  }

  upsertStepperChecklist(
    stepperUserId: string,
    actorId: string,
    actorRole: string,
    patch: Partial<Omit<StepperOnboardingChecklist, 'stepperUserId' | 'updatedAtUtc'>>,
  ): StepperOnboardingChecklist {
    const existing = this.stepperChecklists.get(stepperUserId) ?? {
      stepperUserId,
      codeOfConductAccepted: false,
      trainingQuizPassed: false,
      momoVerified: false,
      testJobCompleted: false,
      updatedAtUtc: new Date().toISOString(),
    };
    const updated: StepperOnboardingChecklist = {
      ...existing,
      ...patch,
      updatedAtUtc: new Date().toISOString(),
    };
    this.stepperChecklists.set(stepperUserId, updated);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO pilot_checklists (entity_type, entity_id, checklist_json, updated_at)
           VALUES ('stepper', $1, $2::jsonb, NOW())
           ON CONFLICT (entity_type, entity_id) DO UPDATE SET checklist_json = EXCLUDED.checklist_json, updated_at = NOW()`,
          [stepperUserId, JSON.stringify(updated)],
        )
        .catch(() => {});
    }
    this.auditLogService.record({
      actorId,
      actorRole,
      action: 'pilot.stepper_checklist_updated',
      targetType: 'user',
      targetId: stepperUserId,
      reason: 'Updated closed-pilot Stepper onboarding checklist',
      beforeJson: existing as unknown as Record<string, unknown>,
      afterJson: updated as unknown as Record<string, unknown>,
    });
    return updated;
  }

  getStepperChecklist(stepperUserId: string): StepperOnboardingChecklist {
    return (
      this.stepperChecklists.get(stepperUserId) ?? {
        stepperUserId,
        codeOfConductAccepted: false,
        trainingQuizPassed: false,
        momoVerified: false,
        testJobCompleted: false,
        updatedAtUtc: new Date().toISOString(),
      }
    );
  }

  createIncident(
    actorId: string,
    actorRole: string,
    input: {
      severity: PilotIncident['severity'];
      category: string;
      summary: string;
      owner: string;
    },
  ): PilotIncident {
    const now = new Date().toISOString();
    const inc: PilotIncident = {
      id: randomUUID(),
      severity: input.severity,
      category: input.category.trim(),
      summary: input.summary.trim(),
      owner: input.owner.trim(),
      status: 'open',
      resolutionNotes: null,
      createdAtUtc: now,
      updatedAtUtc: now,
    };
    this.incidents.set(inc.id, inc);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          `INSERT INTO pilot_incidents (id, severity, category, summary, owner, status, resolution_notes, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [inc.id, inc.severity, inc.category, inc.summary, inc.owner, inc.status, inc.resolutionNotes, inc.createdAtUtc, inc.updatedAtUtc],
        )
        .catch(() => {});
    }
    this.auditLogService.record({
      actorId,
      actorRole,
      action: `pilot.incident_opened.${inc.severity}`,
      targetType: 'incident',
      targetId: inc.id,
      reason: inc.summary,
      beforeJson: null,
      afterJson: { severity: inc.severity, owner: inc.owner },
    });
    return inc;
  }

  updateIncidentStatus(
    incidentId: string,
    actorId: string,
    actorRole: string,
    status: 'mitigated' | 'closed',
    resolutionNotes: string,
  ): PilotIncident {
    const inc = this.incidents.get(incidentId);
    if (!inc) throw new NotFoundException('Incident not found.');
    const prev = inc.status;
    inc.status = status;
    inc.resolutionNotes = resolutionNotes.trim();
    inc.updatedAtUtc = new Date().toISOString();
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          'UPDATE pilot_incidents SET status = $1, resolution_notes = $2, updated_at = $3 WHERE id = $4',
          [inc.status, inc.resolutionNotes, inc.updatedAtUtc, inc.id],
        )
        .catch(() => {});
    }

    this.auditLogService.record({
      actorId,
      actorRole,
      action: `pilot.incident_${status}`,
      targetType: 'incident',
      targetId: inc.id,
      reason: inc.resolutionNotes,
      beforeJson: { status: prev },
      afterJson: { status: inc.status },
    });
    return inc;
  }

  listIncidents(): PilotIncident[] {
    return Array.from(this.incidents.values());
  }

  submitFeedback(input: {
    role: 'recipient' | 'vendor' | 'stepper';
    rating: number;
    comment: string;
    testimonialConsent?: boolean;
  }): PilotFeedbackEntry {
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
      throw new BadRequestException('Rating must be between 1 and 5.');
    }
    const entry: PilotFeedbackEntry = {
      id: randomUUID(),
      role: input.role,
      rating: input.rating,
      comment: input.comment.trim(),
      testimonialConsent: Boolean(input.testimonialConsent),
      createdAtUtc: new Date().toISOString(),
    };
    this.feedback.push(entry);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService
        .query(
          'INSERT INTO pilot_feedback (id, role, rating, comment, testimonial_consent, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
          [entry.id, entry.role, entry.rating, entry.comment, entry.testimonialConsent, entry.createdAtUtc],
        )
        .catch(() => {});
    }
    return entry;
  }

  listFeedback(): PilotFeedbackEntry[] {
    return [...this.feedback];
  }

  /**
   * Daily pilot report — strictly computed from real records (empty/zero until real jobs happen).
   */
  getDailyReport() {
    const metrics = this.opsService.getPilotMetrics();
    const recon = this.paymentsService.getReconciliation();
    const openIncidents = this.listIncidents().filter((i) => i.status === 'open').length;

    return {
      reportDateUtc: new Date().toISOString().slice(0, 10),
      hasRealData: metrics.totalJobsCreated > 0,
      metrics,
      reconciliation: {
        ledgerBalanced: recon.ledger.balanced,
        confirmedPaymentsCount: recon.totals.confirmedPaymentsCount,
        totalCollectedPesewas: recon.totals.totalCollectedPesewas,
        totalRefundedPesewas: recon.totals.totalRefundedPesewas,
        openExceptionsCount: recon.totals.openExceptionsCount,
      },
      openIncidentsCount: openIncidents,
      feedbackCount: this.feedback.length,
    };
  }

  getDailyReportCsv(): string {
    const r = this.getDailyReport();
    const headers = [
      'report_date_utc',
      'total_jobs',
      'completed_jobs',
      'cancelled_jobs',
      'disputed_jobs',
      'completion_rate_pct',
      'dispute_rate_pct',
      'delivery_gmv_pesewas',
      'stepper_earnings_pesewas',
      'doorstep_gross_pesewas',
      'total_collected_pesewas',
      'total_refunded_pesewas',
      'guarantee_pool_pesewas',
      'ledger_balanced',
      'open_incidents',
    ];
    const values = [
      r.reportDateUtc,
      r.metrics.totalJobsCreated,
      r.metrics.completedJobsCount,
      r.metrics.cancelledJobsCount,
      r.metrics.disputedJobsCount,
      r.metrics.completionRatePercent,
      r.metrics.disputeRatePercent,
      r.metrics.completedDeliveryFeeGmvPesewas,
      r.metrics.completedStepperEarningsPesewas,
      r.metrics.completedDoorstepGrossPesewas,
      r.reconciliation.totalCollectedPesewas,
      r.reconciliation.totalRefundedPesewas,
      r.metrics.guaranteePoolReservePesewas,
      r.reconciliation.ledgerBalanced,
      r.openIncidentsCount,
    ];
    return `${headers.join(',')}\n${values.join(',')}\n`;
  }

  getWeeklyExpansionReview() {
    const daily = this.getDailyReport();
    return {
      hasEnoughDataForExpansion: false,
      targets: {
        completionRateMinPct: 92,
        disputeRateMaxPct: 3,
        consecutiveTeachingWeeksRequired: 4,
        positiveUnitContributionRequired: true,
      },
      observed: {
        totalJobsCreated: daily.metrics.totalJobsCreated,
        completionRatePercent: daily.metrics.completionRatePercent,
        disputeRatePercent: daily.metrics.disputeRatePercent,
        ledgerBalanced: daily.reconciliation.ledgerBalanced,
      },
      recommendation:
        daily.metrics.totalJobsCreated === 0
          ? 'HOLD — No completed pilot deliveries yet. Do not expand.'
          : 'REVIEW_WEEKLY — Evaluate against 4-week pilot exit thresholds.',
    };
  }
}
