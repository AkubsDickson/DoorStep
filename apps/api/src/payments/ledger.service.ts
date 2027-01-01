import { Injectable, InternalServerErrorException, OnModuleInit, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';

export type LedgerAccountType =
  | 'recipient_payment'
  | 'stepper_payable'
  | 'doorstep_revenue'
  | 'service_fee_revenue'
  | 'refund_payable'
  | 'provider_fee_expense'
  | 'provider_fee_payable'
  | 'guarantee_pool'
  | 'adjustment';

export type LedgerDirection = 'debit' | 'credit';

export interface LedgerEntryRecord {
  id: string;
  journalId: string;
  jobId: string;
  paymentId: string | null;
  accountType: LedgerAccountType;
  direction: LedgerDirection;
  amountPesewas: number;
  status: 'pending' | 'available' | 'paid' | 'reversed';
  reference: string;
  reason: string;
  createdAtUtc: string;
}

export interface JournalLineInput {
  accountType: LedgerAccountType;
  direction: LedgerDirection;
  amountPesewas: number;
  status: 'pending' | 'available' | 'paid' | 'reversed';
}

@Injectable()
export class LedgerService implements OnModuleInit {
  private readonly entries: LedgerEntryRecord[] = [];

  constructor(@Optional() private readonly databaseService?: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    const saved = await this.databaseService.loadStateNamespace<LedgerEntryRecord>('ledger_entries');
    for (const { payload } of saved) {
      this.entries.push(Object.freeze(payload));
    }
  }

  /**
   * Appends a balanced double-entry journal in integer pesewas.
   * Rejects any unbalanced journal or non-integer/non-positive amount.
   */
  recordJournal(input: {
    jobId: string;
    paymentId: string | null;
    reference: string;
    reason: string;
    lines: JournalLineInput[];
  }): LedgerEntryRecord[] {
    let totalDebits = 0;
    let totalCredits = 0;

    for (const line of input.lines) {
      if (!Number.isInteger(line.amountPesewas) || line.amountPesewas <= 0) {
        throw new InternalServerErrorException(
          `Ledger amount must be a positive integer in pesewas (got ${line.amountPesewas}).`,
        );
      }
      if (line.direction === 'debit') {
        totalDebits += line.amountPesewas;
      } else {
        totalCredits += line.amountPesewas;
      }
    }

    if (totalDebits !== totalCredits) {
      throw new InternalServerErrorException(
        `Unbalanced ledger journal: debits=${totalDebits} != credits=${totalCredits}`,
      );
    }

    const journalId = randomUUID();
    const now = new Date().toISOString();
    const created: LedgerEntryRecord[] = input.lines.map((line) =>
      Object.freeze({
        id: randomUUID(),
        journalId,
        jobId: input.jobId,
        paymentId: input.paymentId,
        accountType: line.accountType,
        direction: line.direction,
        amountPesewas: line.amountPesewas,
        status: line.status,
        reference: input.reference,
        reason: input.reason,
        createdAtUtc: now,
      }),
    );

    this.entries.push(...created);
    if (this.databaseService?.isConfigured()) {
      for (const entry of created) {
        void this.databaseService.upsertState('ledger_entries', entry.id, entry).catch(() => {});
      }
    }
    return created;
  }

  /**
   * Records recipient payment confirmation split + estimated Paystack 1.95% provider fee.
   */
  recordCollectionConfirmed(input: {
    jobId: string;
    paymentId: string;
    providerReference: string;
    recipientTotalPesewas: number;
    stepperEarningPesewas: number;
    doorstepDeliverySharePesewas: number;
    serviceFeePesewas: number;
    providerFeePesewas: number;
  }): LedgerEntryRecord[] {
    const collectionLines: JournalLineInput[] = [
      {
        accountType: 'recipient_payment',
        direction: 'debit',
        amountPesewas: input.recipientTotalPesewas,
        status: 'available',
      },
      {
        accountType: 'stepper_payable',
        direction: 'credit',
        amountPesewas: input.stepperEarningPesewas,
        status: 'pending',
      },
      {
        accountType: 'doorstep_revenue',
        direction: 'credit',
        amountPesewas: input.doorstepDeliverySharePesewas,
        status: 'available',
      },
      {
        accountType: 'service_fee_revenue',
        direction: 'credit',
        amountPesewas: input.serviceFeePesewas,
        status: 'available',
      },
    ];

    const created = this.recordJournal({
      jobId: input.jobId,
      paymentId: input.paymentId,
      reference: input.providerReference,
      reason: 'Verified MoMo webhook confirmed recipient delivery payment',
      lines: collectionLines,
    });

    if (input.providerFeePesewas > 0) {
      const feeEntries = this.recordJournal({
        jobId: input.jobId,
        paymentId: input.paymentId,
        reference: `${input.providerReference}:fee`,
        reason: 'Payment provider collection fee (1.95% Paystack Ghana MoMo)',
        lines: [
          {
            accountType: 'provider_fee_expense',
            direction: 'debit',
            amountPesewas: input.providerFeePesewas,
            status: 'available',
          },
          {
            accountType: 'provider_fee_payable',
            direction: 'credit',
            amountPesewas: input.providerFeePesewas,
            status: 'available',
          },
        ],
      });
      created.push(...feeEntries);
    }

    return created;
  }

  /**
   * Records exact reversing entries for a full pre-pickup refund.
   */
  recordFullRefundReversal(input: {
    jobId: string;
    paymentId: string;
    refundReference: string;
    recipientTotalPesewas: number;
    stepperEarningPesewas: number;
    doorstepDeliverySharePesewas: number;
    serviceFeePesewas: number;
    reason: string;
  }): LedgerEntryRecord[] {
    return this.recordJournal({
      jobId: input.jobId,
      paymentId: input.paymentId,
      reference: input.refundReference,
      reason: `Full refund reversal: ${input.reason}`,
      lines: [
        {
          accountType: 'stepper_payable',
          direction: 'debit',
          amountPesewas: input.stepperEarningPesewas,
          status: 'reversed',
        },
        {
          accountType: 'doorstep_revenue',
          direction: 'debit',
          amountPesewas: input.doorstepDeliverySharePesewas,
          status: 'reversed',
        },
        {
          accountType: 'service_fee_revenue',
          direction: 'debit',
          amountPesewas: input.serviceFeePesewas,
          status: 'reversed',
        },
        {
          accountType: 'refund_payable',
          direction: 'credit',
          amountPesewas: input.recipientTotalPesewas,
          status: 'pending',
        },
      ],
    });
  }

  listEntries(jobId?: string): LedgerEntryRecord[] {
    if (!jobId) return [...this.entries];
    return this.entries.filter((e) => e.jobId === jobId);
  }

  getBalanceSummary() {
    let totalDebitsPesewas = 0;
    let totalCreditsPesewas = 0;
    const netByAccount: Record<string, number> = {};

    for (const entry of this.entries) {
      if (entry.direction === 'debit') {
        totalDebitsPesewas += entry.amountPesewas;
        netByAccount[entry.accountType] = (netByAccount[entry.accountType] ?? 0) + entry.amountPesewas;
      } else {
        totalCreditsPesewas += entry.amountPesewas;
        netByAccount[entry.accountType] = (netByAccount[entry.accountType] ?? 0) - entry.amountPesewas;
      }
    }

    return {
      balanced: totalDebitsPesewas === totalCreditsPesewas,
      totalDebitsPesewas,
      totalCreditsPesewas,
      entryCount: this.entries.length,
      netByAccountPesewas: netByAccount,
    };
  }
}
