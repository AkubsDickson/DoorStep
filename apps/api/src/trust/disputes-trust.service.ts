import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { VerificationService } from '../verification/verification.service';

export type DisputeCategory =
  | 'damaged'
  | 'missing_item'
  | 'late'
  | 'no_show'
  | 'wrong_dropoff'
  | 'harassment_safety'
  | 'medicine_concern';

export interface DisputeRecord {
  id: string;
  jobId: string;
  openedByUserId: string;
  category: DisputeCategory;
  description: string;
  slaTargetMinutes: number;
  earningsHeldPesewas: number;
  status: 'open' | 'resolved' | 'appealed';
  resolutionOutcome:
    | 'release_to_stepper'
    | 'refund_recipient_no_stepper_pay'
    | 'guarantee_pool_compensation'
    | null;
  resolutionReason: string | null;
  guaranteePoolPayoutPesewas: number;
  resolvedByUserId: string | null;
  appealRoute: string;
  appealReason: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface StrikeRecord {
  id: string;
  stepperUserId: string;
  severity: 'minor' | 'serious';
  reason: string;
  issuedByUserId: string;
  appealStatus: 'none' | 'submitted' | 'upheld' | 'overturned';
  appealReason: string | null;
  createdAtUtc: string;
}

@Injectable()
export class DisputesTrustService implements OnModuleInit {
  private readonly disputesById = new Map<string, DisputeRecord>();
  private readonly strikesByStepperId = new Map<string, StrikeRecord[]>();

  constructor(
    private readonly jobsService: JobsService,
    private readonly payoutsService: PayoutsService,
    private readonly paymentsService: PaymentsService,
    private readonly verificationService: VerificationService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { payload } of await this.databaseService.loadStateNamespace<DisputeRecord>('disputes')) {
      this.disputesById.set(payload.id, payload);
    }
    for (const { key, payload } of await this.databaseService.loadStateNamespace<StrikeRecord[]>('strikes')) {
      this.strikesByStepperId.set(key, payload);
    }
  }

  private persistDispute(d: DisputeRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('disputes', d.id, d).catch(() => {});
  }

  private resolveSlaMinutes(category: DisputeCategory): number {
    if (category === 'harassment_safety') return 5; // SUP-02: 5 min safety SLA
    if (category === 'damaged' || category === 'missing_item' || category === 'medicine_concern') {
      return 30; // SUP-02: 30 min damaged/missing SLA
    }
    return 240; // 4 operating hours general SLA
  }

  openDispute(
    jobId: string,
    openedByUserId: string,
    input: { category: DisputeCategory; description: string },
  ): DisputeRecord {
    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');

    const heldPesewas = this.payoutsService.holdJobEarningsForDispute(job.id);
    if (
      job.status === 'DELIVERED' ||
      job.status === 'PICKED_UP' ||
      job.status === 'EN_ROUTE_DROPOFF' ||
      job.status === 'AT_DROPOFF'
    ) {
      this.jobsService.transitionJobState({
        jobId: job.id,
        toStatus: 'DISPUTED',
        actorId: openedByUserId,
        actorRole: 'recipient',
        reason: `Dispute opened (${input.category}): ${input.description}`,
      });
    }

    const now = new Date().toISOString();
    const record: DisputeRecord = {
      id: randomUUID(),
      jobId: job.id,
      openedByUserId,
      category: input.category,
      description: input.description.trim(),
      slaTargetMinutes: this.resolveSlaMinutes(input.category),
      earningsHeldPesewas: heldPesewas,
      status: 'open',
      resolutionOutcome: null,
      resolutionReason: null,
      guaranteePoolPayoutPesewas: 0,
      resolvedByUserId: null,
      appealRoute:
        'You may appeal this decision within 3 business days; a different reviewer will assess it (SUP-05).',
      appealReason: null,
      createdAtUtc: now,
      updatedAtUtc: now,
    };

    this.disputesById.set(record.id, record);
    this.persistDispute(record);
    this.auditLogService.record({
      actorId: openedByUserId,
      actorRole: 'user',
      action: 'dispute.opened',
      targetType: 'dispute',
      targetId: record.id,
      reason: `${input.category}: ${input.description}`,
      beforeJson: null,
      afterJson: { earningsHeldPesewas: heldPesewas, slaTargetMinutes: record.slaTargetMinutes },
    });

    return record;
  }

  async resolveDispute(
    disputeId: string,
    adminId: string,
    adminRole: string,
    input: {
      outcome:
        | 'release_to_stepper'
        | 'refund_recipient_no_stepper_pay'
        | 'guarantee_pool_compensation';
      reason: string;
      guaranteePoolAmountPesewas?: number;
    },
  ): Promise<DisputeRecord> {
    const dispute = this.disputesById.get(disputeId);
    if (!dispute) throw new NotFoundException('Dispute not found.');
    if (!input.reason || input.reason.trim().length < 5) {
      throw new BadRequestException('A clear factual resolution reason is required (SUP-05).');
    }

    if (input.outcome === 'release_to_stepper') {
      this.payoutsService.releaseHeldJobEarnings(dispute.jobId);
      this.jobsService.transitionJobState({
        jobId: dispute.jobId,
        toStatus: 'COMPLETED',
        actorId: adminId,
        actorRole: adminRole,
        reason: `Dispute resolved in Stepper favour: ${input.reason}`,
      });
    } else if (input.outcome === 'refund_recipient_no_stepper_pay') {
      this.payoutsService.reverseHeldJobEarnings(dispute.jobId);
      await this.paymentsService.refundPaidJob({
        jobId: dispute.jobId,
        actorId: adminId,
        actorRole: adminRole,
        reasonCode: `DISPUTE_${dispute.category.toUpperCase()}`,
        reasonDetail: input.reason,
      });
    } else if (input.outcome === 'guarantee_pool_compensation') {
      if (!adminRole.includes('operations_manager') && !adminRole.includes('super_admin')) {
        throw new ForbiddenException(
          'Guarantee-pool disbursement requires operations_manager or super_admin approval (SUP-06).',
        );
      }
      const amount = input.guaranteePoolAmountPesewas ?? 0;
      this.payoutsService.reverseHeldJobEarnings(dispute.jobId);
      this.payoutsService.disburseGuaranteePool({
        jobId: dispute.jobId,
        amountPesewas: amount,
        approverId: adminId,
        approverRole: adminRole,
        reason: input.reason,
      });
      dispute.guaranteePoolPayoutPesewas = amount;
      this.jobsService.transitionJobState({
        jobId: dispute.jobId,
        toStatus: 'COMPLETED',
        actorId: adminId,
        actorRole: adminRole,
        reason: `Dispute resolved with guarantee-pool compensation: ${input.reason}`,
      });
    }

    dispute.status = 'resolved';
    dispute.resolutionOutcome = input.outcome;
    dispute.resolutionReason = input.reason.trim();
    dispute.resolvedByUserId = adminId;
    dispute.updatedAtUtc = new Date().toISOString();
    this.persistDispute(dispute);

    this.auditLogService.record({
      actorId: adminId,
      actorRole: adminRole,
      action: `dispute.resolved.${input.outcome}`,
      targetType: 'dispute',
      targetId: dispute.id,
      reason: dispute.resolutionReason,
      beforeJson: { status: 'open' },
      afterJson: {
        status: 'resolved',
        outcome: input.outcome,
        guaranteePoolPayoutPesewas: dispute.guaranteePoolPayoutPesewas,
      },
    });

    return dispute;
  }

  appealDispute(disputeId: string, userId: string, reason: string): DisputeRecord {
    const dispute = this.disputesById.get(disputeId);
    if (!dispute) throw new NotFoundException('Dispute not found.');
    if (dispute.status !== 'resolved') {
      throw new BadRequestException('Only resolved disputes may be appealed.');
    }
    dispute.status = 'appealed';
    dispute.appealReason = reason.trim();
    dispute.updatedAtUtc = new Date().toISOString();

    this.auditLogService.record({
      actorId: userId,
      actorRole: 'user',
      action: 'dispute.appealed',
      targetType: 'dispute',
      targetId: dispute.id,
      reason: dispute.appealReason,
      beforeJson: { status: 'resolved' },
      afterJson: { status: 'appealed' },
    });

    return dispute;
  }

  listDisputes(): DisputeRecord[] {
    return Array.from(this.disputesById.values());
  }

  /**
   * TRU-03 / TRU-04:
   * - 3 minor strikes in 30 days -> Restricted (GH₵50 cap)
   * - 1 serious strike -> Suspended pending review
   */
  issueStrike(
    stepperUserId: string,
    adminId: string,
    adminRole: string,
    severity: 'minor' | 'serious',
    reason: string,
  ): { strike: StrikeRecord; resultingTier: string } {
    const list = this.strikesByStepperId.get(stepperUserId) ?? [];
    const strike: StrikeRecord = {
      id: randomUUID(),
      stepperUserId,
      severity,
      reason: reason.trim(),
      issuedByUserId: adminId,
      appealStatus: 'none',
      appealReason: null,
      createdAtUtc: new Date().toISOString(),
    };
    list.push(strike);
    this.strikesByStepperId.set(stepperUserId, list);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('strikes', stepperUserId, list).catch(() => {});
    }

    let resultingTier =
      this.verificationService.getStepperCaseByUserId(stepperUserId)?.trustTier ?? 'Probationary';

    if (severity === 'serious') {
      resultingTier = this.verificationService.setTrustTier(stepperUserId, 'Suspended').trustTier;
    } else {
      const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const recentMinors = list.filter(
        (s) => s.severity === 'minor' && new Date(s.createdAtUtc).getTime() >= thirtyDaysAgo,
      );
      if (recentMinors.length >= 3) {
        resultingTier = this.verificationService.setTrustTier(stepperUserId, 'Restricted').trustTier;
      }
    }

    this.auditLogService.record({
      actorId: adminId,
      actorRole: adminRole,
      action: `stepper.strike.${severity}`,
      targetType: 'user',
      targetId: stepperUserId,
      reason: strike.reason,
      beforeJson: null,
      afterJson: { strikeId: strike.id, resultingTier },
    });

    return { strike, resultingTier };
  }
}
