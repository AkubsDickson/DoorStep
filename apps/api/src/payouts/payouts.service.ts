import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { formatPesewasToGhs } from '@doorstep/design-tokens';
import { randomBytes, randomUUID } from 'node:crypto';
import { AuditLogService } from '../audit/audit-log.service';
import { DatabaseService } from '../database/database.service';
import { JobsService } from '../jobs/jobs.service';
import { LedgerService } from '../payments/ledger.service';
import { VerificationService } from '../verification/verification.service';

export interface StepperJobEarningRecord {
  jobId: string;
  publicCode: string;
  stepperUserId: string;
  deliveryFeePesewas: number;
  earningPesewas: number;
  breakdownLabel: string;
  status: 'available' | 'held_dispute' | 'paid' | 'reversed';
  payoutId: string | null;
  completedAtUtc: string;
}

export interface PayoutRecord {
  id: string;
  batchId: string;
  stepperUserId: string;
  idempotencyKey: string;
  destinationMomoMasked: string;
  amountPesewas: number;
  jobIds: string[];
  status: 'QUEUED' | 'SENT' | 'CONFIRMED' | 'FAILED';
  providerReference: string;
  failureReason: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface PayoutBatchRecord {
  id: string;
  batchMode: 'manual' | 'daily_2000' | 'monday_sweep';
  totalAmountPesewas: number;
  payoutCount: number;
  status: 'queued' | 'sent' | 'reconciled' | 'partial_failure';
  initiatedBy: string;
  createdAtUtc: string;
}

const MANUAL_PAYOUT_MIN_PESEWAS = 1000; // PAY-05: GH₵10.00
const DAILY_AUTO_PAYOUT_MIN_PESEWAS = 2000; // PAY-05: GH₵20.00
const GUARANTEE_POOL_PER_JOB_PESEWAS = 10; // SUP-06: GH₵0.10 per completed job

@Injectable()
export class PayoutsService implements OnModuleInit {
  private readonly earningsByJobId = new Map<string, StepperJobEarningRecord>();
  private readonly payoutsById = new Map<string, PayoutRecord>();
  private readonly payoutIdByIdempotencyKey = new Map<string, string>();
  private readonly batches: PayoutBatchRecord[] = [];
  private guaranteePoolBalancePesewas = 0;
  private guaranteePoolDisbursedPesewas = 0;

  constructor(
    private readonly jobsService: JobsService,
    private readonly verificationService: VerificationService,
    private readonly ledgerService: LedgerService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly databaseService?: DatabaseService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    for (const { payload } of await this.databaseService.loadStateNamespace<StepperJobEarningRecord>('stepper_earnings')) {
      this.earningsByJobId.set(payload.jobId, payload);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<PayoutRecord>('payouts')) {
      this.payoutsById.set(payload.id, payload);
      this.payoutIdByIdempotencyKey.set(`${payload.stepperUserId}:${payload.idempotencyKey}`, payload.id);
    }
    for (const { payload } of await this.databaseService.loadStateNamespace<PayoutBatchRecord>('payout_batches')) {
      this.batches.push(payload);
    }
    const poolRows = await this.databaseService.loadStateNamespace<{
      balancePesewas: number;
      disbursedPesewas: number;
    }>('guarantee_pool_meta');
    if (poolRows[0]) {
      this.guaranteePoolBalancePesewas = poolRows[0].payload.balancePesewas;
      this.guaranteePoolDisbursedPesewas = poolRows[0].payload.disbursedPesewas;
    }
  }

  private persistEarning(rec: StepperJobEarningRecord): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService.upsertState('stepper_earnings', rec.jobId, rec).catch(() => {});
  }

  private persistPool(): void {
    if (!this.databaseService?.isConfigured()) return;
    void this.databaseService
      .upsertState('guarantee_pool_meta', 'singleton', {
        balancePesewas: this.guaranteePoolBalancePesewas,
        disbursedPesewas: this.guaranteePoolDisbursedPesewas,
      })
      .catch(() => {});
  }

  /**
   * Releases completed job earnings into Stepper available wallet ONCE and allocates
   * GH₵0.10 (10 pesewas) from Doorstep service fee to the operational guarantee pool (SUP-06).
   */
  creditCompletedJobEarning(jobId: string): StepperJobEarningRecord {
    const existing = this.earningsByJobId.get(jobId);
    if (existing) {
      return existing;
    }

    const job = this.jobsService.getJobEntityById(jobId);
    if (!job) throw new NotFoundException('Job not found.');
    if (!job.assignedStepperId) {
      throw new BadRequestException('Job has no assigned Stepper.');
    }
    if (job.status !== 'DELIVERED' && job.status !== 'COMPLETED' && job.status !== 'RETURNED_TO_VENDOR') {
      throw new BadRequestException(`Cannot release earnings for job in status ${job.status}.`);
    }

    const record: StepperJobEarningRecord = {
      jobId: job.id,
      publicCode: job.publicCode,
      stepperUserId: job.assignedStepperId,
      deliveryFeePesewas: job.deliveryFeePesewas,
      earningPesewas: job.stepperEarningPesewas,
      breakdownLabel: `Fee ${formatPesewasToGhs(job.deliveryFeePesewas)} — you earned ${formatPesewasToGhs(job.stepperEarningPesewas)}`,
      status: 'available',
      payoutId: null,
      completedAtUtc: new Date().toISOString(),
    };

    this.earningsByJobId.set(job.id, record);
    this.persistEarning(record);

    // SUP-06: Allocate GH₵0.10 from service_fee_revenue to guarantee_pool (balanced journal)
    this.ledgerService.recordJournal({
      jobId: job.id,
      paymentId: null,
      reference: `gpool_${job.publicCode}`,
      reason: 'Operational guarantee-pool allocation (GH₵0.10 per completed job, SUP-06)',
      lines: [
        {
          accountType: 'service_fee_revenue',
          direction: 'debit',
          amountPesewas: GUARANTEE_POOL_PER_JOB_PESEWAS,
          status: 'available',
        },
        {
          accountType: 'guarantee_pool',
          direction: 'credit',
          amountPesewas: GUARANTEE_POOL_PER_JOB_PESEWAS,
          status: 'available',
        },
      ],
    });
    this.guaranteePoolBalancePesewas += GUARANTEE_POOL_PER_JOB_PESEWAS;
    this.persistPool();
    return record;
  }

  holdJobEarningsForDispute(jobId: string): number {
    const rec = this.earningsByJobId.get(jobId);
    if (!rec || rec.status !== 'available') return 0;
    rec.status = 'held_dispute';
    return rec.earningPesewas;
  }

  releaseHeldJobEarnings(jobId: string): void {
    const rec = this.earningsByJobId.get(jobId);
    if (rec && rec.status === 'held_dispute') {
      rec.status = 'available';
    }
  }

  reverseHeldJobEarnings(jobId: string): void {
    const rec = this.earningsByJobId.get(jobId);
    if (rec && (rec.status === 'held_dispute' || rec.status === 'available')) {
      rec.status = 'reversed';
    }
  }

  disburseGuaranteePool(input: {
    jobId: string;
    amountPesewas: number;
    approverId: string;
    approverRole: string;
    reason: string;
  }) {
    if (input.amountPesewas <= 0) {
      throw new BadRequestException('Disbursement amount must be positive.');
    }
    if (input.amountPesewas > this.guaranteePoolBalancePesewas) {
      throw new BadRequestException(
        `Insufficient guarantee-pool balance (${this.guaranteePoolBalancePesewas} pesewas available).`,
      );
    }

    this.guaranteePoolBalancePesewas -= input.amountPesewas;
    this.guaranteePoolDisbursedPesewas += input.amountPesewas;

    this.ledgerService.recordJournal({
      jobId: input.jobId,
      paymentId: null,
      reference: `gpool_disb_${input.jobId.slice(0, 8)}`,
      reason: `Guarantee-pool operational reserve compensation: ${input.reason}`,
      lines: [
        {
          accountType: 'guarantee_pool',
          direction: 'debit',
          amountPesewas: input.amountPesewas,
          status: 'paid',
        },
        {
          accountType: 'refund_payable',
          direction: 'credit',
          amountPesewas: input.amountPesewas,
          status: 'pending',
        },
      ],
    });

    this.auditLogService.record({
      actorId: input.approverId,
      actorRole: input.approverRole,
      action: 'guarantee_pool.disbursed',
      targetType: 'job',
      targetId: input.jobId,
      reason: input.reason,
      beforeJson: null,
      afterJson: { amountPesewas: input.amountPesewas },
    });
  }

  getGuaranteePoolSummary() {
    return {
      availableReservePesewas: this.guaranteePoolBalancePesewas,
      totalDisbursedPesewas: this.guaranteePoolDisbursedPesewas,
      note: 'Operational reserve funded at GH₵0.10 per completed job (not insurance, SUP-06).',
    };
  }

  getStepperWallet(stepperUserId: string) {
    const vCase = this.verificationService.getStepperCaseByUserId(stepperUserId);
    const items = Array.from(this.earningsByJobId.values()).filter(
      (e) => e.stepperUserId === stepperUserId,
    );
    const availablePesewas = items
      .filter((e) => e.status === 'available')
      .reduce((s, e) => s + e.earningPesewas, 0);
    const heldForDisputePesewas = items
      .filter((e) => e.status === 'held_dispute')
      .reduce((s, e) => s + e.earningPesewas, 0);
    const paidTotalPesewas = items
      .filter((e) => e.status === 'paid')
      .reduce((s, e) => s + e.earningPesewas, 0);

    const maskedMomo = vCase
      ? `${vCase.payoutMomoE164.slice(0, 6)}****${vCase.payoutMomoE164.slice(-2)}`
      : 'Unverified';

    return {
      stepperUserId,
      availablePesewas,
      heldForDisputePesewas,
      paidTotalPesewas,
      todayPesewas: availablePesewas + paidTotalPesewas,
      weekPesewas: availablePesewas + paidTotalPesewas,
      maskedPayoutMomo: maskedMomo,
      manualPayoutMinPesewas: MANUAL_PAYOUT_MIN_PESEWAS,
      perJobBreakdown: items,
      payouts: Array.from(this.payoutsById.values()).filter(
        (p) => p.stepperUserId === stepperUserId,
      ),
    };
  }

  /**
   * AC-12 / PAY-05: Manual payout from GH₵10.00 available, idempotent against duplicate taps.
   */
  requestManualPayout(
    stepperUserId: string,
    idempotencyKey: string,
    simulateProviderFailure = false,
  ): { payout: PayoutRecord; idempotentReplay: boolean } {
    const key = idempotencyKey?.trim();
    if (!key) {
      throw new BadRequestException('Idempotency-Key is required for payout request.');
    }

    const existingId = this.payoutIdByIdempotencyKey.get(`${stepperUserId}:${key}`);
    if (existingId) {
      return { payout: this.payoutsById.get(existingId)!, idempotentReplay: true };
    }

    const vCase = this.verificationService.getStepperCaseByUserId(stepperUserId);
    if (!vCase || vCase.status !== 'approved') {
      throw new ForbiddenException('Verified Stepper MoMo account required for payout (PAY-06).');
    }

    const availableItems = Array.from(this.earningsByJobId.values()).filter(
      (e) => e.stepperUserId === stepperUserId && e.status === 'available' && e.payoutId === null,
    );
    const totalPesewas = availableItems.reduce((s, e) => s + e.earningPesewas, 0);
    if (totalPesewas < MANUAL_PAYOUT_MIN_PESEWAS) {
      throw new BadRequestException(
        `Minimum manual payout is GH₵10.00 (1000 pesewas). Available: ${formatPesewasToGhs(totalPesewas)}.`,
      );
    }

    const batchId = randomUUID();
    const payoutId = randomUUID();
    const providerRef = `pay_${randomBytes(5).toString('hex')}`;
    const now = new Date().toISOString();

    const payout: PayoutRecord = {
      id: payoutId,
      batchId,
      stepperUserId,
      idempotencyKey: key,
      destinationMomoMasked: `${vCase.payoutMomoE164.slice(0, 6)}****${vCase.payoutMomoE164.slice(-2)}`,
      amountPesewas: totalPesewas,
      jobIds: availableItems.map((e) => e.jobId),
      status: simulateProviderFailure ? 'FAILED' : 'CONFIRMED',
      providerReference: providerRef,
      failureReason: simulateProviderFailure ? 'Simulated MoMo network timeout' : null,
      createdAtUtc: now,
      updatedAtUtc: now,
    };

    if (!simulateProviderFailure) {
      for (const item of availableItems) {
        item.status = 'paid';
        item.payoutId = payoutId;
      }
    }
    // PAY-07: If FAILED, earnings remain 'available' in wallet for retry!

    this.payoutsById.set(payoutId, payout);
    this.payoutIdByIdempotencyKey.set(`${stepperUserId}:${key}`, payoutId);
    if (this.databaseService?.isConfigured()) {
      void this.databaseService.upsertState('payouts', payout.id, payout).catch(() => {});
      for (const item of availableItems) this.persistEarning(item);
    }
    this.batches.push({
      id: batchId,
      batchMode: 'manual',
      totalAmountPesewas: totalPesewas,
      payoutCount: 1,
      status: simulateProviderFailure ? 'partial_failure' : 'reconciled',
      initiatedBy: stepperUserId,
      createdAtUtc: now,
    });

    return { payout, idempotentReplay: false };
  }

  /**
   * Aggregated payout batch (PAY-05):
   * - daily_2000: Stepper available >= GH₵20.00
   * - monday_sweep: any positive Stepper available balance
   */
  runAggregatedBatch(mode: 'daily_2000' | 'monday_sweep', actorId: string): {
    batch: PayoutBatchRecord | null;
    payouts: PayoutRecord[];
  } {
    const threshold = mode === 'daily_2000' ? DAILY_AUTO_PAYOUT_MIN_PESEWAS : 1;
    const byStepper = new Map<string, StepperJobEarningRecord[]>();

    for (const item of this.earningsByJobId.values()) {
      if (item.status === 'available' && item.payoutId === null) {
        const list = byStepper.get(item.stepperUserId) ?? [];
        list.push(item);
        byStepper.set(item.stepperUserId, list);
      }
    }

    const batchId = randomUUID();
    const createdPayouts: PayoutRecord[] = [];
    const now = new Date().toISOString();

    for (const [stepperUserId, items] of byStepper.entries()) {
      const total = items.reduce((s, e) => s + e.earningPesewas, 0);
      if (total < threshold) continue;
      const vCase = this.verificationService.getStepperCaseByUserId(stepperUserId);
      if (!vCase || vCase.status !== 'approved') continue;

      const payoutId = randomUUID();
      const payout: PayoutRecord = {
        id: payoutId,
        batchId,
        stepperUserId,
        idempotencyKey: `batch:${batchId}:${stepperUserId}`,
        destinationMomoMasked: `${vCase.payoutMomoE164.slice(0, 6)}****${vCase.payoutMomoE164.slice(-2)}`,
        amountPesewas: total,
        jobIds: items.map((e) => e.jobId),
        status: 'CONFIRMED',
        providerReference: `bpay_${randomBytes(5).toString('hex')}`,
        failureReason: null,
        createdAtUtc: now,
        updatedAtUtc: now,
      };
      for (const item of items) {
        item.status = 'paid';
        item.payoutId = payoutId;
      }
      this.payoutsById.set(payoutId, payout);
      createdPayouts.push(payout);
    }

    if (createdPayouts.length === 0) {
      return { batch: null, payouts: [] };
    }

    const batch: PayoutBatchRecord = {
      id: batchId,
      batchMode: mode,
      totalAmountPesewas: createdPayouts.reduce((s, p) => s + p.amountPesewas, 0),
      payoutCount: createdPayouts.length,
      status: 'reconciled',
      initiatedBy: actorId,
      createdAtUtc: now,
    };
    this.batches.push(batch);
    return { batch, payouts: createdPayouts };
  }

  listBatches() {
    return [...this.batches];
  }
}
